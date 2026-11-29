const CAMPAIGN = "tuple(uint256 id, address owner, string title, uint256 goal, uint256 deadline, uint256 raised, uint256 released, uint256 refunded, uint256 lastProgress, uint256 current, uint256 requestCount, bool cancelled)";
const ABI = [
  "function createCampaign(string title, uint256 goal, uint256 duration, string[] details, uint256[] amounts)",
  "function contribute(uint256 id) payable",
  "function requestRelease(uint256 id, string evidence)",
  "function vote(uint256 id, bool approve)",
  "function cancelStalled(uint256 id)",
  "function claimRefund(uint256 id)",
  "function state(uint256 id) view returns (uint8)",
  "function stallPeriod() view returns (uint256)",
  "function contributions(uint256, address) view returns (uint256)",
  "function refundClaimed(uint256, address) view returns (bool)",
  "function hasVoted(uint256 id, address account) view returns (bool)",
  `function getCampaigns() view returns (${CAMPAIGN}[])`,
  `function getCampaign(uint256 id) view returns (${CAMPAIGN})`,
  "function getMilestones(uint256 id) view returns (tuple(string details, uint256 amount, string evidence, uint256 yesWeight, uint256 noWeight, uint256 voteEnd, uint256 requestId, uint8 status)[])",
  "function getHistory(uint256 id) view returns (tuple(uint8 action, address actor, uint256 amount, uint256 milestone, uint256 time, string note)[])"
];
const STATE = ["กำลังระดมทุน", "ระดมทุนไม่สำเร็จ", "กำลังดำเนินโครงการ", "สำเร็จครบทุก Milestone", "ยกเลิกแล้ว"];
const MSTATUS = ["รอขอเบิก", "กำลังลงคะแนน", "จ่ายเงินแล้ว", "ไม่อนุมัติ"];
const ACTIONS = ["สร้างโครงการ", "เงินเข้า: สนับสนุน", "ขอเบิกเงิน", "โหวตอนุมัติ", "โหวตไม่อนุมัติ", "เงินออก: จ่ายเจ้าของโครงการ", "คำขอไม่ผ่าน", "เงินออก: คืนผู้สนับสนุน", "ยกเลิกโครงการ"];

const $ = (id) => document.getElementById(id);
const chainHex = "0x" + CONFIG.chainId.toString(16);
let wallet, account, writeContract, reader_;
let openId; // โครงการที่กำลังแสดง

function readContract() {
  if (!reader_) {
    if (!ethers.isAddress(CONFIG.contractAddress)) throw new Error("ยังไม่ได้ตั้งค่า Contract Address ใน config.js");
    const provider = new ethers.JsonRpcProvider(CONFIG.rpcUrl, CONFIG.chainId, { staticNetwork: true });
    reader_ = new ethers.Contract(CONFIG.contractAddress, ABI, provider);
  }
  return reader_;
}

/* ---------- แสดงผล (ใช้ textContent เท่านั้น ป้องกันการแทรกโค้ด) ---------- */
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function showStatus(message, isError = false) {
  $("status").textContent = message;
  $("status").className = isError ? "error" : "";
}
const REASONS = {
  "Milestones must sum to goal": "ผลรวม Milestone ต้องเท่ากับเป้าหมาย",
  "Invalid duration": "ระยะเวลาต้องมากกว่า 0 และไม่เกิน 180 วัน",
  "Invalid milestones": "ต้องมี 1-10 Milestone และกรอกให้ครบ",
  "Not open for funding": "โครงการไม่เปิดรับเงินแล้ว",
  "Owner cannot contribute": "เจ้าของโครงการสนับสนุนโครงการตัวเองไม่ได้",
  "Exceeds goal": "จำนวนเกินยอดที่ยังขาด",
  "Only campaign owner": "เฉพาะเจ้าของโครงการ",
  "Vote in progress": "มีการลงคะแนนที่ยังไม่สิ้นสุด",
  "Only contributors": "เฉพาะผู้สนับสนุนโครงการนี้",
  "No active vote": "ไม่มีการลงคะแนนที่เปิดอยู่",
  "Already voted": "คุณลงคะแนนรอบนี้แล้ว",
  "Not stalled yet": "ยังไม่ครบระยะเวลาที่ยกเลิกได้",
  "Refund not available": "ยังขอคืนเงินไม่ได้",
  "Already refunded": "คุณรับเงินคืนแล้ว",
  "Campaign not found": "ไม่พบโครงการ"
};
function errorText(error) {
  if (error.code === "ACTION_REJECTED" || error.code === 4001) return "ยกเลิกรายการแล้ว";
  if (error.code === "INSUFFICIENT_FUNDS") return "ETH ในกระเป๋าไม่พอ";
  return REASONS[error.reason] || error.reason || error.shortMessage || error.message;
}
async function run(button, action) {
  if (button) button.disabled = true;
  try { await action(); }
  catch (error) { showStatus(errorText(error), true); }
  finally { if (button) button.disabled = false; }
}
const eth = (wei) => ethers.formatEther(wei) + " ETH";
const date = (seconds) => new Date(Number(seconds) * 1000).toLocaleString("th-TH");
const short = (address) => address.slice(0, 6) + "..." + address.slice(-4);
const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const nowSeconds = () => Math.floor(Date.now() / 1000);
function remaining(deadline) {
  const left = Number(deadline) - nowSeconds();
  if (left <= 0) return "หมดเวลาแล้ว";
  const total = Math.ceil(left / 60); // ปัดเป็นนาทีก่อน ไม่ให้แสดง 60 นาที
  const d = Math.floor(total / 1440), h = Math.floor((total % 1440) / 60), m = total % 60;
  return `เหลือ ${d ? d + " วัน " : ""}${h ? h + " ชม. " : ""}${m} นาที`;
}
function parseAmount(text) {
  let value;
  try { value = ethers.parseEther(text.trim()); }
  catch { throw new Error("กรุณากรอกจำนวน ETH เป็นตัวเลข"); }
  if (value <= 0n) throw new Error("จำนวนต้องมากกว่า 0");
  return value;
}
function progress(c) {
  const bar = el("progress");
  bar.max = 100;
  bar.value = Number((c.raised * 100n) / c.goal);
  return bar;
}

/* ---------- Wallet ---------- */
const announced = [];
window.addEventListener("eip6963:announceProvider", (e) => announced.push(e.detail));
window.dispatchEvent(new Event("eip6963:requestProvider"));
function findMetaMask() {
  const found = announced.find((d) => d.info.rdns === "io.metamask");
  if (found) return found.provider;
  return window.ethereum && window.ethereum.isMetaMask ? window.ethereum : null;
}
async function ensureSepolia() {
  if ((await wallet.request({ method: "eth_chainId" })) !== chainHex) {
    await wallet.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chainHex }] });
  }
}
async function connect() {
  if (!wallet) {
    const found = findMetaMask();
    if (!found) throw new Error("ไม่พบ MetaMask กรุณาติดตั้งและเปิดใช้งานก่อน");
    wallet = found;
    wallet.on("accountsChanged", () => window.location.reload());
    wallet.on("chainChanged", () => window.location.reload());
  }
  await wallet.request({ method: "eth_requestAccounts" });
  await ensureSepolia();
  const signer = await new ethers.BrowserProvider(wallet).getSigner();
  account = await signer.getAddress();
  writeContract = new ethers.Contract(readContract().target, ABI, signer);
  reader_ = writeContract; // อ่านผ่าน node เดียวกับที่ส่ง transaction ข้อมูลจึงไม่ล้าหลัง
  $("account").textContent = account;
  await refresh();
  showStatus("เชื่อมต่อ MetaMask และ Smart Contract แล้ว");
}

// ตรวจด้วย staticCall ก่อน เพื่อแจ้งข้อผิดพลาดโดยไม่เสีย gas
async function send(method, args, value = 0n) {
  if (!writeContract) await connect();
  await ensureSepolia();
  const overrides = value ? { value } : {};
  await writeContract[method].staticCall(...args, overrides);
  showStatus("รอยืนยันใน MetaMask...");
  const tx = await writeContract[method](...args, overrides);
  showStatus("กำลังรอ transaction เข้าบล็อก...");
  await tx.wait();
  await refresh();
  showStatus("ทำรายการสำเร็จ");
}
async function refresh() {
  await loadCampaigns();
  if (openId) await showCampaign(openId);
}

/* ---------- 3. รายการและความคืบหน้า ---------- */
async function loadCampaigns() {
  const campaigns = await readContract().getCampaigns();
  const items = await Promise.all([...campaigns].reverse().map(async (c) => {
    const state = Number(await readContract().state(c.id));
    const item = el("div", undefined, "item");
    const open = el("button", "เปิด Dashboard", "link");
    open.addEventListener("click", () => run(open, async () => {
      await showCampaign(c.id);
      $("detail").scrollIntoView({ behavior: "smooth" });
    }));
    item.append(
      el("strong", `#${c.id} ${c.title}`),
      el("span", STATE[state], "badge " + (state === 1 || state === 4 ? "bad" : "ok")),
      progress(c),
      el("p", `${eth(c.raised)} / ${eth(c.goal)}` + (state === 0 ? " · " + remaining(c.deadline) : "")),
      open
    );
    return item;
  }));
  $("campaignList").replaceChildren(...(items.length ? items : [el("p", "ยังไม่มีโครงการ")]));
}

/* ---------- 1. สร้างโครงการ ---------- */
function addMilestone() {
  const box = $("milestoneInputs");
  if (box.children.length >= 10) return;
  const row = el("div", undefined, "row");
  const details = el("input", undefined, "m-details");
  details.placeholder = `รายละเอียดงานระยะที่ ${box.children.length + 1}`;
  details.required = true;
  details.maxLength = 200;
  const amount = el("input", undefined, "m-amount");
  amount.placeholder = "ETH";
  amount.inputMode = "decimal";
  amount.required = true;
  amount.addEventListener("input", updateGoal);
  row.append(details, amount);
  box.append(row);
}
function milestoneAmounts() {
  return [...document.querySelectorAll(".m-amount")].map((i) => parseAmount(i.value));
}
function updateGoal() {
  let total = 0n;
  document.querySelectorAll(".m-amount").forEach((i) => {
    try { total += parseAmount(i.value); } catch { /* ยังกรอกไม่ครบ */ }
  });
  $("goal").textContent = eth(total);
}
async function createCampaign() {
  const details = [...document.querySelectorAll(".m-details")].map((i) => i.value.trim());
  const amounts = milestoneAmounts();
  const goal = amounts.reduce((sum, value) => sum + value, 0n);
  const duration = Number($("duration").value) * Number($("unit").value);
  await send("createCampaign", [$("title").value.trim(), goal, duration, details, amounts]);
  $("campaignForm").reset();
  $("milestoneInputs").replaceChildren();
  addMilestone();
  updateGoal();
  openTab("campaigns");
}

/* ---------- 7. Dashboard ของโครงการ ---------- */
function actionButton(label, action, className) {
  const button = el("button", label, className);
  button.type = "button";
  button.addEventListener("click", () => run(button, action));
  return button;
}
function field(label, placeholder, value = "") {
  const wrap = el("label", label);
  const input = el("input");
  input.placeholder = placeholder;
  input.value = value;
  input.maxLength = 200;
  wrap.append(input);
  return [wrap, input];
}

// ปุ่มที่แสดงขึ้นกับสถานะโครงการและบทบาทของ Wallet ที่เชื่อมต่อ
function actionsFor(c, state, milestones, me) {
  const box = el("div");
  if (!account) {
    box.append(el("p", "เชื่อมต่อ MetaMask เพื่อทำรายการ"));
    return box;
  }
  const id = c.id;
  const isOwner = same(c.owner, account);
  const m = milestones[Number(c.current)];
  const voting = m && Number(m.status) === 1 && nowSeconds() < Number(m.voteEnd);

  if (state === 0 && !isOwner) { // 2. สนับสนุน
    const left = c.goal - c.raised;
    const [label, amount] = field(`จำนวนที่สนับสนุน (ยังขาด ${eth(left)})`, "0.001");
    box.append(label, actionButton("สนับสนุนโครงการ", () => send("contribute", [id], parseAmount(amount.value))));
  }
  if (state === 2 && isOwner && !voting) { // 4. ขอเบิก
    const [label, evidence] = field(`หลักฐานความสำเร็จของ Milestone ${Number(c.current) + 1} (ลิงก์หรือคำอธิบาย)`, "https://...");
    box.append(label, actionButton(`ขอเบิก ${eth(m.amount)}`, () => send("requestRelease", [id, evidence.value.trim()])));
  }
  if (state === 2 && voting && me.paid > 0n) { // 5. ลงคะแนน
    if (me.voted) box.append(el("p", "คุณลงคะแนนรอบนี้แล้ว"));
    else box.append(
      actionButton("อนุมัติการจ่ายเงิน", () => send("vote", [id, true])),
      actionButton("ไม่อนุมัติ", () => send("vote", [id, false]), "danger")
    );
  }
  if (state === 2 && !voting && me.paid > 0n && nowSeconds() >= Number(c.lastProgress) + me.stall) {
    box.append(actionButton("ยกเลิกโครงการที่ค้างเพื่อคืนเงิน", () => send("cancelStalled", [id]), "danger"));
  }
  if ((state === 1 || state === 4) && me.paid > 0n) { // 6. คืนเงิน
    if (me.refunded) box.append(el("p", "คุณรับเงินคืนแล้ว"));
    else box.append(actionButton(`ขอคืนเงิน ${eth((me.paid * (c.raised - c.released)) / c.raised)}`, () => send("claimRefund", [id])));
  }
  return box;
}

async function showCampaign(id) {
  const contract = readContract();
  const [c, stateValue, milestones, history] = await Promise.all([
    contract.getCampaign(id), contract.state(id), contract.getMilestones(id), contract.getHistory(id)
  ]);
  const me = { paid: 0n, voted: false, refunded: false, stall: 0 };
  if (account) {
    const [paid, voted, refunded, stall] = await Promise.all([
      contract.contributions(id, account), contract.hasVoted(id, account), contract.refundClaimed(id, account), contract.stallPeriod()
    ]);
    Object.assign(me, { paid, voted, refunded, stall: Number(stall) });
  }
  openId = c.id;
  const state = Number(stateValue);
  const card = el("div", undefined, "card");
  card.append(el("h2", `#${c.id} ${c.title}`), el("span", STATE[state], "badge ok"), progress(c));

  const list = el("dl");
  const rows = [
    ["เจ้าของโครงการ", c.owner],
    ["เป้าหมาย", eth(c.goal)],
    ["เงินเข้า (ระดมได้)", eth(c.raised)],
    ["เงินออก (จ่ายตาม Milestone)", eth(c.released)],
    ["เงินออก (คืนผู้สนับสนุน)", eth(c.refunded)],
    ["คงเหลือใน Smart Contract", eth(c.raised - c.released - c.refunded)],
    ["ปิดรับเงิน", `${date(c.deadline)} (${remaining(c.deadline)})`]
  ];
  if (account) rows.push(["ยอดที่ฉันสนับสนุน", eth(me.paid)]);
  rows.forEach(([key, value]) => list.append(el("dt", key), el("dd", value)));

  const stages = el("div");
  milestones.forEach((m, i) => {
    const status = Number(m.status);
    const expired = status === 1 && nowSeconds() >= Number(m.voteEnd);
    const item = el("div", undefined, "item");
    item.append(
      el("strong", `Milestone ${i + 1} · ${eth(m.amount)}`),
      el("span", expired ? "หมดเวลาโหวต" : MSTATUS[status], "badge " + (status === 2 ? "ok" : status === 3 || expired ? "bad" : "")),
      el("p", m.details)
    );
    if (m.evidence) {
      item.append(
        el("p", "หลักฐาน: " + m.evidence),
        el("p", `อนุมัติ ${eth(m.yesWeight)} · ไม่อนุมัติ ${eth(m.noWeight)} (ต้องอนุมัติเกิน ${eth(c.raised / 2n)})`)
      );
      if (status === 1 && !expired) item.append(el("p", "ปิดโหวต " + date(m.voteEnd)));
    }
    stages.append(item);
  });

  const log = el("div");
  history.forEach((h) => {
    const action = Number(h.action);
    const parts = [ACTIONS[action]];
    if (h.milestone) parts.push("Milestone " + h.milestone);
    if (h.amount) parts.push((action === 0 ? "เป้าหมาย " : action === 3 || action === 4 ? "คะแนน " : "") + eth(h.amount));
    const item = el("div", undefined, "item");
    item.append(el("strong", parts.join(" · ")), el("p", `${date(h.time)} · ${short(h.actor)}${h.note ? " · " + h.note : ""}`));
    log.append(item);
  });

  card.append(list, actionsFor(c, state, milestones, me), el("h3", "Milestone"), stages, el("h3", "ประวัติเงินเข้า-ออกและการลงคะแนน"), log);
  $("detail").replaceChildren(card);
}

/* ---------- เริ่มต้น ---------- */
function openTab(name) {
  document.querySelectorAll("nav button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  document.querySelectorAll(".tab").forEach((s) => (s.hidden = s.id !== "tab-" + name));
}
document.querySelectorAll("nav button").forEach((b) => b.addEventListener("click", () => { openTab(b.dataset.tab); showStatus(""); }));
$("connect").addEventListener("click", (e) => run(e.target, connect));
$("addMilestone").addEventListener("click", addMilestone);
$("campaignForm").addEventListener("submit", (event) => {
  event.preventDefault();
  run(event.submitter, createCampaign);
});
addMilestone();

run(null, async () => {
  $("etherscan").href = "https://sepolia.etherscan.io/address/" + CONFIG.contractAddress;
  await loadCampaigns();
});
