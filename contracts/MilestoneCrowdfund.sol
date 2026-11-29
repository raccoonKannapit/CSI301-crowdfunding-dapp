// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// InnovateFund - ระดมทุนและจ่ายเงินตามความสำเร็จของแต่ละ Milestone
/// ข้อมูลทุกอย่างบนเชนเป็นสาธารณะ ห้ามใส่ข้อมูลส่วนบุคคลในชื่อโครงการ รายละเอียด หรือหลักฐาน
contract MilestoneCrowdfund {
    enum State { Funding, Failed, Active, Completed, Cancelled }
    enum MStatus { Waiting, Voting, Released, Rejected }
    enum Action { Created, Contributed, ReleaseRequested, VotedYes, VotedNo, Released, Rejected, Refunded, Cancelled }

    struct Campaign {
        uint256 id;
        address owner;
        string title;
        uint256 goal;
        uint256 deadline;
        uint256 raised;
        uint256 released;
        uint256 refunded;
        uint256 lastProgress; // เวลาที่ครบเป้าหรือจ่ายเงินครั้งล่าสุด
        uint256 current;      // ลำดับ Milestone ที่รอเบิก (เริ่ม 0)
        uint256 requestCount;
        bool cancelled;
    }

    struct Milestone {
        string details;
        uint256 amount;
        string evidence;
        uint256 yesWeight;
        uint256 noWeight;
        uint256 voteEnd;
        uint256 requestId;
        MStatus status;
    }

    struct Record {
        Action action;
        address actor;
        uint256 amount; // ยอดเงิน หรือน้ำหนักคะแนนโหวต
        uint256 milestone; // เริ่ม 1, 0 = ไม่เกี่ยว
        uint256 time;
        string note;
    }

    uint256 public immutable votingPeriod;
    uint256 public immutable stallPeriod;

    Campaign[] private _campaigns;
    mapping(uint256 => Milestone[]) private _milestones;
    mapping(uint256 => Record[]) private _history;
    mapping(uint256 => mapping(address => uint256)) public contributions;
    mapping(uint256 => mapping(address => bool)) public refundClaimed;
    mapping(uint256 => mapping(uint256 => mapping(address => bool))) private _voted;

    event HistoryRecorded(uint256 indexed campaignId, Action action, address indexed actor, uint256 amount);

    constructor(uint256 votingPeriod_, uint256 stallPeriod_) {
        require(votingPeriod_ > 0 && stallPeriod_ > 0, "Invalid period");
        votingPeriod = votingPeriod_;
        stallPeriod = stallPeriod_;
    }

    // 1. สร้างโครงการ: ผลรวมเงินของทุก Milestone ต้องเท่ากับเป้าหมาย
    function createCampaign(
        string calldata title,
        uint256 goal,
        uint256 duration,
        string[] calldata details,
        uint256[] calldata amounts
    ) external {
        require(bytes(title).length > 0, "Title required");
        require(duration > 0 && duration <= 180 days, "Invalid duration");
        require(details.length > 0 && details.length <= 10 && details.length == amounts.length, "Invalid milestones");

        uint256 id = _campaigns.length + 1;
        uint256 total;
        for (uint256 i = 0; i < details.length; i++) {
            require(bytes(details[i]).length > 0 && amounts[i] > 0, "Invalid milestones");
            total += amounts[i];
            _milestones[id].push(Milestone(details[i], amounts[i], "", 0, 0, 0, 0, MStatus.Waiting));
        }
        require(goal > 0 && total == goal, "Milestones must sum to goal");

        Campaign storage c = _campaigns.push();
        c.id = id;
        c.owner = msg.sender;
        c.title = title;
        c.goal = goal;
        c.deadline = block.timestamp + duration;
        _record(id, Action.Created, goal, 0, title);
    }

    // 2. สนับสนุนเงินทุน (รับไม่เกินเป้าหมาย)
    function contribute(uint256 id) external payable {
        Campaign storage c = _campaign(id);
        require(state(id) == State.Funding, "Not open for funding");
        require(msg.sender != c.owner, "Owner cannot contribute");
        require(msg.value > 0, "Amount required");
        require(c.raised + msg.value <= c.goal, "Exceeds goal");
        contributions[id][msg.sender] += msg.value;
        c.raised += msg.value;
        if (c.raised == c.goal) c.lastProgress = block.timestamp;
        _record(id, Action.Contributed, msg.value, 0, "");
    }

    // 4. ขอเบิกเงินของ Milestone ถัดไปพร้อมหลักฐาน
    function requestRelease(uint256 id, string calldata evidence) external {
        Campaign storage c = _campaign(id);
        require(msg.sender == c.owner, "Only campaign owner");
        require(state(id) == State.Active, "Campaign not active");
        require(bytes(evidence).length > 0, "Evidence required");
        Milestone storage m = _milestones[id][c.current];
        require(!_isVoting(m), "Vote in progress");
        m.evidence = evidence;
        m.yesWeight = 0;
        m.noWeight = 0;
        m.voteEnd = block.timestamp + votingPeriod;
        m.requestId = ++c.requestCount;
        m.status = MStatus.Voting;
        _record(id, Action.ReleaseRequested, m.amount, c.current + 1, evidence);
    }

    // 5. ผู้สนับสนุนลงคะแนน น้ำหนักตามเงินที่สนับสนุน
    //    เห็นชอบเกิน 50% ของเงินทุนทั้งหมด = จ่ายทันที, ไม่เห็นชอบตั้งแต่ 50% = ตกไป
    function vote(uint256 id, bool approve) external {
        Campaign storage c = _campaign(id);
        require(state(id) == State.Active, "Campaign not active");
        uint256 weight = contributions[id][msg.sender];
        require(weight > 0, "Only contributors");
        Milestone storage m = _milestones[id][c.current];
        require(_isVoting(m), "No active vote");
        require(!_voted[id][m.requestId][msg.sender], "Already voted");
        _voted[id][m.requestId][msg.sender] = true;

        uint256 number = c.current + 1;
        if (approve) m.yesWeight += weight;
        else m.noWeight += weight;
        _record(id, approve ? Action.VotedYes : Action.VotedNo, weight, number, "");

        if (m.yesWeight * 2 > c.raised) {
            uint256 amount = m.amount;
            m.status = MStatus.Released;
            c.released += amount;
            c.current += 1;
            c.lastProgress = block.timestamp;
            _record(id, Action.Released, amount, number, "");
            _send(c.owner, amount);
        } else if (m.noWeight * 2 >= c.raised) {
            m.status = MStatus.Rejected;
            _record(id, Action.Rejected, 0, number, "");
        }
    }

    // โครงการที่ครบเป้าแล้วแต่ไม่มีการจ่ายเงินนานเกิน stallPeriod ผู้สนับสนุนยกเลิกได้
    function cancelStalled(uint256 id) external {
        Campaign storage c = _campaign(id);
        require(state(id) == State.Active, "Campaign not active");
        require(contributions[id][msg.sender] > 0, "Only contributors");
        require(block.timestamp >= c.lastProgress + stallPeriod, "Not stalled yet");
        require(!_isVoting(_milestones[id][c.current]), "Vote in progress");
        c.cancelled = true;
        _record(id, Action.Cancelled, c.raised - c.released, 0, "");
    }

    // 6. ขอคืนเงิน: ไม่ถึงเป้าคืนเต็มจำนวน, ถูกยกเลิกคืนตามสัดส่วนเงินที่ยังไม่จ่าย
    function claimRefund(uint256 id) external {
        Campaign storage c = _campaign(id);
        State s = state(id);
        require(s == State.Failed || s == State.Cancelled, "Refund not available");
        require(!refundClaimed[id][msg.sender], "Already refunded");
        uint256 paid = contributions[id][msg.sender];
        require(paid > 0, "Only contributors");
        uint256 amount = paid * (c.raised - c.released) / c.raised;
        refundClaimed[id][msg.sender] = true;
        c.refunded += amount;
        _record(id, Action.Refunded, amount, 0, "");
        _send(msg.sender, amount);
    }

    // 3 และ 7. อ่านข้อมูลสำหรับ Dashboard
    function state(uint256 id) public view returns (State) {
        Campaign storage c = _campaign(id);
        if (c.cancelled) return State.Cancelled;
        if (c.raised < c.goal) return block.timestamp < c.deadline ? State.Funding : State.Failed;
        return c.current == _milestones[id].length ? State.Completed : State.Active;
    }

    function getCampaigns() external view returns (Campaign[] memory) {
        return _campaigns;
    }

    function getCampaign(uint256 id) external view returns (Campaign memory) {
        return _campaign(id);
    }

    function getMilestones(uint256 id) external view returns (Milestone[] memory) {
        return _milestones[id];
    }

    function getHistory(uint256 id) external view returns (Record[] memory) {
        return _history[id];
    }

    function hasVoted(uint256 id, address account) external view returns (bool) {
        Campaign storage c = _campaign(id);
        if (c.current >= _milestones[id].length) return false;
        return _voted[id][_milestones[id][c.current].requestId][account];
    }

    // ภายใน
    function _campaign(uint256 id) private view returns (Campaign storage) {
        require(id >= 1 && id <= _campaigns.length, "Campaign not found");
        return _campaigns[id - 1];
    }

    function _isVoting(Milestone storage m) private view returns (bool) {
        return m.status == MStatus.Voting && block.timestamp < m.voteEnd;
    }

    function _send(address to, uint256 amount) private {
        (bool ok, ) = to.call{value: amount}("");
        require(ok, "Transfer failed");
    }

    function _record(uint256 id, Action action, uint256 amount, uint256 milestone, string memory note) private {
        _history[id].push(Record(action, msg.sender, amount, milestone, block.timestamp, note));
        emit HistoryRecorded(id, action, msg.sender, amount);
    }
}
