<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&amp;color=0:10263F,55:173F5F,100:2563A8&amp;height=210&amp;section=header&amp;text=InnovateFund&amp;fontSize=48&amp;fontColor=FFFFFF&amp;fontAlignY=35&amp;desc=Blockchain%20Crowdfunding%20and%20Milestone%20Fund%20Management&amp;descSize=17&amp;descAlignY=56" alt="InnovateFund" />

  <h1>ระบบบริหารโครงการระดมทุนและจ่ายเงินตามความสำเร็จ</h1>
  <p><strong>CSI301 · โจทย์ที่ 5 · กลุ่มที่ 6</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Solidity-0.8.26-25344A?style=for-the-badge&amp;logo=solidity&amp;logoColor=white" alt="Solidity 0.8.26" />
    <img src="https://img.shields.io/badge/Ethereum-Sepolia-3E4E85?style=for-the-badge&amp;logo=ethereum&amp;logoColor=white" alt="Ethereum Sepolia" />
    <img src="https://img.shields.io/badge/JavaScript-173F5F?style=for-the-badge&amp;logo=javascript&amp;logoColor=F7DF1E" alt="JavaScript" />
    <img src="https://img.shields.io/badge/ethers.js-6.13.4-2563A8?style=for-the-badge" alt="ethers.js 6.13.4" />
    <img src="https://img.shields.io/badge/MetaMask-315681?style=for-the-badge&amp;logo=metamask&amp;logoColor=white" alt="MetaMask" />
  </p>

  <p>
    <a href="https://raccoonkannapit.github.io/CSI301-crowdfunding-dapp/"><strong>🌐 เปิดเว็บ</strong></a> ·
    <a href="#run-locally"><strong>🖥️ รันบนเครื่อง</strong></a> ·
    <a href="contracts/MilestoneCrowdfund.sol"><strong>📄 ซอร์สสัญญา</strong></a> ·
    <a href="https://sepolia.etherscan.io/address/0x30637640EC09356336d92f92b3B3B84CbD66ab57#code"><strong>✅ สัญญาที่ Verify แล้ว</strong></a>
  </p>

  <div align="center">
  <h2>👥 กลุ่มที่ 6 · sec L004</h2>

  <table>
    <tr><th>รหัสนักศึกษา</th><th>ชื่อ–นามสกุล</th></tr>
    <tr><td align="center"><code>66088346</code></td><td>นายฤทธิพร ผึ่งผาย</td></tr>
    <tr><td align="center"><code>66088226</code></td><td>นายกันณพิช เบ้าศรี</td></tr>
    <tr><td align="center"><code>66092559</code></td><td>นายจริยธรรม มาสงค์</td></tr>
    <tr><td align="center"><code>66038668</code></td><td>นายสรชา ชายไพฑูรย์</td></tr>
  </table>
  </div>
</div>

---

## 🎓 เกี่ยวกับโครงการ

**InnovateFund** ใช้ Smart Contract บน Ethereum Sepolia เก็บเงินระดมทุนไว้ และจ่ายให้เจ้าของโครงการทีละ Milestone เมื่อผู้สนับสนุนลงคะแนนอนุมัติ หากระดมทุนไม่ถึงเป้า ผู้สนับสนุนขอเงินคืนได้

หน้าเว็บใช้ **HTML, CSS และ JavaScript** เชื่อมต่อสัญญาด้วย **ethers.js 6.13.4** โดยอ่านข้อมูลผ่าน Sepolia RPC และใช้ MetaMask สำหรับธุรกรรมที่เปลี่ยนข้อมูล

> [!NOTE]
> โปรเจกต์การศึกษา CSI301 ใช้ Sepolia testnet เท่านั้น ไม่มีเงินจริง ไม่ขอ seed phrase หรือ private key

## 🔗 ลิงก์โครงการ

| รายการ | ลิงก์ |
| :--- | :--- |
| 🌐 เว็บไซต์ | [InnovateFund บน GitHub Pages](https://raccoonkannapit.github.io/CSI301-crowdfunding-dapp/) |
| 💻 ซอร์สหน้าเว็บ | [index.html](index.html) · [app.js](app.js) · [style.css](style.css) |
| 📄 ซอร์สสัญญา | [MilestoneCrowdfund.sol](contracts/MilestoneCrowdfund.sol) |
| ✅ Contract Address บน Sepolia · Verified | [`0x30637640EC09356336d92f92b3B3B84CbD66ab57`](https://sepolia.etherscan.io/address/0x30637640EC09356336d92f92b3B3B84CbD66ab57#code) |
| 🚀 ธุรกรรม Deploy | [ดูบน Sepolia Etherscan](https://sepolia.etherscan.io/tx/0x776cd3245c52315b59679868034023a29766b92d8b865412b99dd5e1ed1fd2f6) |
| ⚙️ ค่าการเชื่อมต่อ | [config.js](config.js) |
| 🧪 ชุดทดสอบ Remix VM | [remix-vm-test.js](test/remix-vm-test.js) |

## 🔄 ภาพรวมการทำงาน

```mermaid
flowchart TD
    A["เจ้าของโครงการสร้างโครงการและ Milestone"] --> B["ผู้สนับสนุนโอน ETH เข้า Smart Contract"]
    B -->|"หมดเวลาและไม่ถึงเป้า"| R["ผู้สนับสนุนขอคืนเงิน"]
    B -->|"ครบเป้าหมาย"| C["เจ้าของโครงการส่งหลักฐานและขอเบิก"]
    C --> D["ผู้สนับสนุนลงคะแนน"]
    D -->|"อนุมัติเกิน 50%"| E["จ่ายเงินของ Milestone ให้เจ้าของโครงการ"]
    D -->|"ไม่อนุมัติ หรือหมดเวลาโหวต"| C
    E -->|"ยังมี Milestone ถัดไป"| C
    E -->|"ครบทุก Milestone"| F["โครงการสำเร็จ"]
    C -.->|"ไม่มีการจ่ายเงินนาน 90 วัน"| R
```

## 🧭 ขั้นตอนใช้งาน

| บทบาท | ขั้นตอน |
| :--- | :--- |
| **เจ้าของโครงการ** | เชื่อมต่อ MetaMask บน Sepolia สร้างโครงการ ระบุระยะเวลาและ Milestone แล้วขอเบิกทีละระยะพร้อมหลักฐาน |
| **ผู้สนับสนุน** | เปิด Dashboard ของโครงการ โอน ETH สนับสนุน และลงคะแนนเมื่อมีคำขอเบิก |
| **ขอคืนเงิน** | เมื่อระดมทุนไม่สำเร็จหรือโครงการถูกยกเลิก ผู้สนับสนุนกด **ขอคืนเงิน** |
| **ผู้ตรวจสอบ** | ดูเงินเข้า เงินออก สถานะ Milestone และประวัติได้โดยไม่ต้องเชื่อม Wallet |

> [!IMPORTANT]
> - เจ้าของโครงการถอนเงินเองไม่ได้ เงินออกเมื่อคะแนนอนุมัติเกิน 50% ของเงินทุนทั้งหมดเท่านั้น
> - ผลรวม Milestone เท่ากับเป้าหมาย รับเงินไม่เกินเป้า และจ่ายแต่ละระยะไม่เกินยอดที่จัดสรร
> - คะแนนโหวตมีน้ำหนักตามเงินที่สนับสนุน เปิดโหวต 7 วันต่อคำขอ
> - เจ้าของโครงการสนับสนุนโครงการตัวเองด้วย Wallet เดียวกันไม่ได้
> - ครบเป้าแล้วแต่ไม่มีการจ่ายเงินนาน 90 วัน ผู้สนับสนุนยกเลิกได้ และรับคืนตามสัดส่วนเงินที่ยังไม่จ่าย

## ⚠️ ข้อจำกัด

- ระบบตรวจไม่ได้ว่าหลักฐานเป็นจริง ผู้สนับสนุนต้องพิจารณาเอง
- ผู้สนับสนุนรายใหญ่ที่ถือเงินเกินครึ่งตัดสินผลโหวตได้คนเดียว
- เจ้าของโครงการอาจใช้ Wallet อื่นมาสนับสนุนเพื่อเพิ่มคะแนนเสียงได้

<a name="run-locally"></a>

## 🛠️ รันบนเครื่อง

เปิด Terminal ในโฟลเดอร์ `crowdfunding-dapp` ที่มี `index.html` แล้วรันด้วย Python 3

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

เปิด `http://127.0.0.1:8000/` ตัวเว็บโหลดไลบรารีจาก CDN และอ่านข้อมูลจาก RPC ที่ระบุใน `config.js` การทำรายการต้องเชื่อม MetaMask บน Sepolia และใช้ Sepolia ETH

## 🧪 ทดสอบบน Remix VM

1. นำเข้า `contracts/MilestoneCrowdfund.sol` และ `test/remix-vm-test.js` ใน Remix โดยใช้เส้นทางเดิม แล้วคอมไพล์ `MilestoneCrowdfund`
2. ใน **Deploy & Run Transactions** เลือก **Remix VM** ใช้การตั้งค่าสคริปต์ที่เปิด **ethers v5** แล้วคลิกขวาที่ `test/remix-vm-test.js` เลือก **Run**
3. ดูผล `PASS` / `FAIL` และผลรวม `TESTDONE` ใน Remix Terminal สคริปต์ใช้ระยะเวลาสั้นและมีช่วงรอ

## 🚀 Deploy และ Verify บน Sepolia

| ค่า | การตั้งค่าของสัญญาที่เผยแพร่ |
| :--- | :--- |
| สัญญา | `contracts/MilestoneCrowdfund.sol:MilestoneCrowdfund` |
| Solidity | `0.8.26+commit.8a97fa7a` |
| Optimizer | ปิด |
| EVM Version | default |
| เครือข่าย | Ethereum Sepolia · Chain ID `11155111` |
| Constructor arguments | `votingPeriod = 604800` (7 วัน) · `stallPeriod = 7776000` (90 วัน) |

หากต้อง Deploy สัญญาใหม่ ให้คอมไพล์ด้วยค่าตามตารางใน Remix แล้วเลือก **Browser Extension → Sepolia Testnet - MetaMask** ในหน้า **Deploy & Run** เมื่อ Verify เสร็จ ให้เปลี่ยนค่า `contractAddress` ใน `config.js` เป็นที่อยู่สัญญาใหม่ [เปิด Remix IDE](https://remix.ethereum.org/) · [คู่มือ Verify ด้วย Remix](https://docs.etherscan.io/contract-verification/verify-with-remix)

<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&amp;color=0:10263F,55:173F5F,100:2563A8&amp;height=110&amp;section=footer" alt="" />
</div>
