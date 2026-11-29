// ทดสอบ MilestoneCrowdfund บน Remix VM (ethers v5 ใน Remix) ใช้เวลาประมาณ 2 นาที
(async () => {
  const result = await remix.call('solidity', 'getCompilationResult');
  const art = result.data.contracts['contracts/MilestoneCrowdfund.sol'].MilestoneCrowdfund;
  const provider = new ethers.providers.Web3Provider(web3Provider);
  const accounts = await provider.listAccounts();
  const [O, A, B, X] = [0, 1, 2, 3].map((i) => provider.getSigner(i));
  // ใช้ระยะโหวต 15 วินาที และระยะค้าง 30 วินาที เพื่อให้ทดสอบกรณีหมดเวลาได้
  const c = await (await new ethers.ContractFactory(art.abi, art.evm.bytecode.object, O).deploy(15, 30)).deployed();
  const as = (s) => c.connect(s);
  const wait = async (tx) => (await tx).wait();
  let pass = 0, fail = 0;
  const check = (name, ok) => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name); };
  const reverts = async (name, call) => { try { await call(); check(name, false); } catch (e) { check(name, true); } };
  const e = (v) => ethers.utils.parseEther(v);
  const sleep = async (s) => {
    console.log('waiting ' + s + 's...');
    await new Promise((r) => setTimeout(r, s * 1000));
    await wait(c.createCampaign('tick', 1, 60, ['t'], [1])); // ให้เกิดบล็อกใหม่
  };

  await reverts('milestones must sum to goal', () => c.callStatic.createCampaign('x', e('3'), 600, ['a', 'b'], [e('1'), e('1')]));
  await reverts('needs at least one milestone', () => c.callStatic.createCampaign('x', e('1'), 600, [], []));
  await wait(c.createCampaign('IoT', e('3'), 600, ['prototype', 'production'], [e('1'), e('2')]));
  await wait(c.createCampaign('AI', e('3'), 12, ['model'], [e('3')]));

  await reverts('owner cannot contribute', () => c.callStatic.contribute(1, { value: e('1') }));
  await wait(as(A).contribute(2, { value: e('1') }));
  await reverts('no refund while funding', () => as(A).callStatic.claimRefund(2));
  await wait(as(A).contribute(1, { value: e('2') }));
  await reverts('no release before goal reached', () => c.callStatic.requestRelease(1, 'x'));
  await reverts('cannot exceed goal', () => as(B).callStatic.contribute(1, { value: e('2') }));
  await wait(as(B).contribute(1, { value: e('1') }));
  check('goal reached becomes active', (await c.state(1)) === 2);

  await reverts('only owner requests', () => as(A).callStatic.requestRelease(1, 'x'));
  await reverts('evidence required', () => c.callStatic.requestRelease(1, ''));
  await reverts('no vote without request', () => as(A).callStatic.vote(1, true));
  await wait(c.requestRelease(1, 'demo video'));
  await reverts('cannot request twice during vote', () => c.callStatic.requestRelease(1, 'again'));
  await reverts('non contributor cannot vote', () => as(X).callStatic.vote(1, true));
  await reverts('owner cannot vote', () => c.callStatic.vote(1, true));

  // B มี 1 ใน 3 เสียง ยังไม่ผ่าน
  await wait(as(B).vote(1, true));
  check('minority yes does not release', (await c.getCampaign(1)).released.eq(0));
  await reverts('cannot vote twice', () => as(B).callStatic.vote(1, true));
  let before = await provider.getBalance(accounts[0]);
  await wait(as(A).vote(1, true));
  check('majority releases exactly milestone amount', (await provider.getBalance(accounts[0])).sub(before).eq(e('1')));
  check('released total updated', (await c.getCampaign(1)).released.eq(e('1')));

  await wait(c.requestRelease(1, 'factory photos'));
  await wait(as(A).vote(1, false));
  check('majority no rejects', (await c.getMilestones(1))[1].status === 3);
  await reverts('rejected request cannot be voted', () => as(B).callStatic.vote(1, true));
  await wait(c.requestRelease(1, 'better evidence'));
  await wait(as(B).vote(1, true));
  await sleep(17);
  await reverts('vote closes after voting period', () => as(A).callStatic.vote(1, true));
  await reverts('no refund while active', () => as(A).callStatic.claimRefund(1));
  await reverts('cannot cancel before stall period', () => as(B).callStatic.cancelStalled(1));

  // AI ไม่ถึงเป้า
  check('missed goal becomes failed', (await c.state(2)) === 1);
  await reverts('no contribution after deadline', () => as(B).callStatic.contribute(2, { value: e('1') }));
  await reverts('only contributors refund', () => as(B).callStatic.claimRefund(2));
  before = await provider.getBalance(accounts[1]);
  let receipt = await wait(as(A).claimRefund(2));
  let gas = receipt.gasUsed.mul(receipt.effectiveGasPrice);
  check('failed campaign refunds in full', (await provider.getBalance(accounts[1])).sub(before).add(gas).eq(e('1')));
  await reverts('cannot refund twice', () => as(A).callStatic.claimRefund(2));

  // โครงการค้าง
  await sleep(17);
  await reverts('only contributors cancel', () => as(X).callStatic.cancelStalled(1));
  await wait(as(B).cancelStalled(1));
  check('stalled campaign cancelled', (await c.state(1)) === 4);
  await wait(as(A).claimRefund(1));
  await wait(as(B).claimRefund(1));
  const done = await c.getCampaign(1);
  check('pro rata refund of unreleased funds only', done.refunded.lte(e('2')) && done.refunded.gte(e('2').sub(2)));
  check('contract never pays more than raised', done.released.add(done.refunded).lte(done.raised));

  // โครงการสำเร็จครบ
  await wait(c.createCampaign('Social', e('1'), 600, ['only'], [e('1')]));
  const id = (await c.getCampaigns()).length;
  await wait(as(A).contribute(id, { value: e('1') }));
  await wait(c.requestRelease(id, 'report'));
  await wait(as(A).vote(id, true));
  check('all milestones paid becomes completed', (await c.state(id)) === 3);
  await reverts('nothing left to request', () => c.callStatic.requestRelease(id, 'x'));
  check('history recorded', (await c.getHistory(id)).length === 5);
  console.log('TESTDONE pass=' + pass + ' fail=' + fail);
})().catch((e) => console.log('TESTERROR ' + e.message));
