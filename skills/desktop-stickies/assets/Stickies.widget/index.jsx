// Stickies — 卡片式桌面任务板（Übersicht widget）
// 数据：~/Documents/stickies-xiao/cards.json（在板卡）+ archive/YYYY-MM.md（月度归档），
// 由 stickies CLI 读写；widget 只通过 `stickies board` 读 JSON、通过 CLI 子命令改状态。
// 布局：横向 5 列 P0 红 / P1 橙 / P2 黄 / P3 粉 / P4 蓝（左→右优先级递减）；列内自上而下 = 重要/紧急排序。
// 一任务一卡；卡内可带描述、DDL（醒目徽标，可空）、状态（未开始/进行中/暂停/阻塞）、子任务（缩进 + 更小字号 + 各自描述/完成时间）、创建时间。
// 点卡片打开详情弹窗：改标题/状态/优先级/DDL/描述/子任务；保存走 `stickies patch`（写 history / 归档）。
// 卡片自带 timeline（评论 + 状态变更记录，由 CLI 维护）：只在详情弹窗里合并成一条时间线（新 → 旧）展示，卡面/列表不显示。
// 完成即归档并下板（完成时间写入归档，不再展示）；支持中英文切换（stickies lang）。
// 布局模式（stickies layout，只改呈现、不改卡片数据）：
//   swimlane 泳道（默认）= 横向 5 列磨砂托盘；clothesline 晾衣架 = 晾衣绳 + 图钉挂便签（形态沿用 v1.1）：
//   每个优先级一张便签、从左到右 P0 → P4、空组不挂；便签里的卡片与泳道完全相同（分组 / 排序 / 点击 / 拖拽一致）。
// 隐藏任务板：顶栏「隐藏任务板」后只留一个「显示任务板」按钮，让出桌面上的文件夹 / 文件；隐藏期间不轮询。
import { run } from "uebersicht";

const CLI = '"$HOME/.local/bin/stickies"';
const safeId = (id) => String(id || "").replace(/[^A-Za-z0-9_-]/g, "");
// render() 传入的 dispatch：供点击之后 run() 的异步回调把最新的 board 送回界面
let dispatchBoard = null;
const pushBoard = (output) => {
  if (parseBoard(output) && dispatchBoard) dispatchBoard({ type: "BOARD", output });
  return output;
};
// widget 内的每次操作 = 执行 CLI 子命令 + 紧接着重取 board。Übersicht 的 run() 只执行命令、不会触发刷新，
// 界面原本要等下一次轮询（最长 1 秒）才反映点击结果；现在命令一结束就更新（约 0.1 秒）。
// 子命令自己的输出丢弃，这样拿到的只会是 board 的 JSON；它写了 stderr 时仍然 reject。
const act = (cmd) => run("(" + cmd + ") > /dev/null; " + CLI + " board").then(pushBoard);
const sh = (args) => act(CLI + " " + args);

const toggleCard = (id) => sh(`toggle ${safeId(id)}`);

// 返回 promise：CLI 写了 stderr 时 reject（Übersicht /run/ 规则），调用方可据此提示失败
const sendJson = (subcmd, payload) => {
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  return act("printf '%s' '" + b64 + "' | base64 -D | " + CLI + " " + subcmd);
};

const saveTask = (ed) => {
  const subtasks = (ed.subs || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const i = line.search(/[|｜]/);
      if (i >= 0) return { title: line.slice(0, i).trim(), description: line.slice(i + 1).trim() };
      return { title: line, description: "" };
    })
    .filter((s) => s.title);
  sendJson("add-json", {
    priority: ed.slot,
    title: (ed.title || "").trim(),
    description: (ed.desc || "").trim(),
    ddl: (ed.ddl || "").trim(),
    subtasks,
  });
};

// 优先级五色（与 SKILL.md 调色板一致；卡片底色即优先级：红 > 橙 > 黄 > 粉 > 蓝）
const COLS = [
  { id: "P0", cls: "p0", chip: "#ffd9d3", ink: "#b42318" },
  { id: "P1", cls: "p1", chip: "#ffe3c4", ink: "#b54708" },
  { id: "P2", cls: "p2", chip: "#fff0b8", ink: "#8a6100" },
  { id: "P3", cls: "p3", chip: "#ffd9e8", ink: "#a61e4d" },
  { id: "P4", cls: "p4", chip: "#d6e9ff", ink: "#0b5cad" },
];

const STATUSES = ["todo", "doing", "paused", "blocked"];
const STATUS_ICON = { todo: "○", doing: "▶", paused: "⏸", blocked: "⏳" };
// 布局模式（与 CLI 的 layout 取值一致）；name 是 ZH / EN 词典里的键
const LAYOUTS = [
  { id: "swimlane", name: "layoutSwimlane" },
  { id: "clothesline", name: "layoutClothesline" },
];
// 晾衣架便签挂绳的倾斜角（度）：P0–P2 沿用 v1.1 的角度，P3 / P4 旧版没有，按同样方式交替取值
const NOTE_ROT = { P0: -1.6, P1: 1.2, P2: -0.8, P3: 1.1, P4: -1.2 };
// v1.1 的角度是按几行高的小便签定的；现在便签里是整张卡片，可能很高，照原角度倾斜会让底端横移几十像素、
// 和相邻便签叠在一起。所以便签挂上后量一下高度：矮便签用原角度，高便签收小角度，底端横移不超过 8px。
const hangNote = (baseDeg) => (el) => {
  if (!el) return;
  const h = el.offsetHeight || 1;
  const deg = Math.sign(baseDeg) * Math.min(Math.abs(baseDeg), (Math.atan(8 / h) * 180) / Math.PI);
  el.style.transform = "rotate(" + deg + "deg)";
};

// ---- i18n ----
const ZH = {
  cols: { P0: "紧急重要", P1: "次优先", P2: "本周重要", P3: "不急/以后", P4: "常规" },
  status: { todo: "未开始", doing: "进行中", paused: "暂停", blocked: "阻塞", done: "已完成", canceled: "已取消" },
  filterAll: "全部",
  doneToday: "今日完成",
  doneWeek: "本周完成",
  switchLang: "切换语言",
  langBtn: "EN",
  emptyCol: "暂无任务",
  emptyFilter: "无匹配任务",
  addTask: "＋ 新增任务",
  layoutSwimlane: "泳道",
  layoutClothesline: "晾衣架",
  layoutTip: "布局模式：只改变卡片的摆放方式，不改动任务数据",
  layoutCurrent: "当前布局：",
  layoutSwitchTo: "切换布局：",
  hideBoard: "隐藏任务板",
  hideTip: "临时收起任务板，让出桌面上的文件夹和文件；收起后按钮留在原位，点「显示任务板」恢复",
  showBoard: "显示任务板",
  showTip: "重新显示任务板",
  dragTip: "拖动到其它泳道可调整优先级（记录到 history）",
  dragTipRack: "拖动到其它便签可调整优先级（记录到 history）",
  clickTip: "点击查看/编辑详情",
  checkTip: "点击完成（记录完成时间、写入归档并下板）",
  moveUp: "上移（更重要/紧急）",
  moveDown: "下移",
  editTip: "编辑详情",
  removeTip: "删除卡片（备份到 .trash）",
  clickStatus: "点击修改状态",
  subProgress: "子任务进度",
  clickDesc: "点击编辑描述",
  subCheckTip: "点击切换子任务完成",
  doneAt: "完成",
  created: "创建",
  ddlPrefix: "DDL",
  ddlToday: "今天 DDL",
  ddlOver: "已逾期 DDL",
  newTask: "新增任务",
  titlePlaceholder: "任务标题",
  priority: "优先级",
  ddlPlaceholder: "DDL：YYYY-MM-DD 或 YYYY-MM-DD HH:MM（可空）",
  descPlaceholder: "任务描述（可空）",
  subsPlaceholder: "子任务，每行一条：标题 | 描述（描述可空）",
  cancel: "取消",
  submitAdd: "挂上去",
  detailTitle: "任务详情",
  mStatus: "状态",
  mPriority: "优先级",
  mDdl: "DDL",
  mDdlPlaceholder: "YYYY-MM-DD 或 YYYY-MM-DD HH:MM（可空）",
  mNotePlaceholder: "暂停原因 / 等谁等什么（可空）",
  mDesc: "描述",
  mDescPlaceholder: "添加描述…",
  mSubtasks: "子任务",
  mAddSub: "＋ 添加子任务",
  mSubTitle: "子任务标题",
  mSubDesc: "子任务描述（可空）",
  mSave: "保存修改",
  mComplete: "标记完成",
  mCancelTask: "取消任务…",
  mCancelConfirm: "确认取消任务",
  mCancelReason: "取消原因（可空）",
  mBack: "返回",
  mClose: "关闭",
  mDiscard: "放弃修改",
  mDirty: "有未保存修改",
  mWarnDirty: "有未保存修改：点「保存修改」保留，或点「放弃修改」关闭",
  mCreated: "创建",
  mStatusUpdated: "状态更新",
  mNoSub: "暂无子任务",
  mTitlePlaceholder: "任务标题",
  mTitleRequired: "标题不能为空",
  mDdlBad: "DDL 格式应为 YYYY-MM-DD 或 YYYY-MM-DD HH:MM",
  mRemoveSub: "删除子任务",
  mActivity: "评论与状态变更",
  mCommentPlaceholder: "添加评论…（⌘Enter 发表）",
  mPostComment: "发表评论",
  mComment: "评论",
  mStatusChange: "状态变更",
  mNoActivity: "暂无评论或状态变更",
  mCommentEmpty: "评论内容不能为空",
  mCommentFailed: "评论发表失败，内容已放回输入框，请重试",
  mWarnDraft: "评论尚未发表：点「发表评论」或「保存修改」提交，或点「放弃修改」丢弃",
};

const EN = {
  cols: { P0: "Urgent & important", P1: "Next priority", P2: "This week", P3: "Later / not urgent", P4: "Routine" },
  status: { todo: "Not started", doing: "In progress", paused: "Paused", blocked: "Blocked", done: "Done", canceled: "Canceled" },
  filterAll: "All",
  doneToday: "Done today",
  doneWeek: "This week",
  switchLang: "Switch language",
  langBtn: "中文",
  emptyCol: "No tasks",
  emptyFilter: "No matching tasks",
  addTask: "+ Add task",
  layoutSwimlane: "Swimlane",
  layoutClothesline: "Clothesline",
  layoutTip: "Layout mode: changes only how cards are arranged, never task data",
  layoutCurrent: "Current layout: ",
  layoutSwitchTo: "Switch layout: ",
  hideBoard: "Hide board",
  hideTip: "Collapse the board to clear the desktop; the button stays in place, click Show board to bring it back",
  showBoard: "Show board",
  showTip: "Bring the board back",
  dragTip: "Drag to another lane to change priority (logged to history)",
  dragTipRack: "Drag to another note to change priority (logged to history)",
  clickTip: "Click to view/edit details",
  checkTip: "Click to complete (records time, archives, removes from board)",
  moveUp: "Move up (more important/urgent)",
  moveDown: "Move down",
  editTip: "Edit details",
  removeTip: "Delete card (backed up to .trash)",
  clickStatus: "Click to change status",
  subProgress: "Subtask progress",
  clickDesc: "Click to edit description",
  subCheckTip: "Toggle subtask done",
  doneAt: "done",
  created: "Created",
  ddlPrefix: "DDL",
  ddlToday: "Due today",
  ddlOver: "Overdue",
  newTask: "New task",
  titlePlaceholder: "Task title",
  priority: "Priority",
  ddlPlaceholder: "DDL: YYYY-MM-DD or YYYY-MM-DD HH:MM (optional)",
  descPlaceholder: "Description (optional)",
  subsPlaceholder: "Subtasks, one per line: title | description (desc optional)",
  cancel: "Cancel",
  submitAdd: "Add",
  detailTitle: "Task details",
  mStatus: "Status",
  mPriority: "Priority",
  mDdl: "DDL",
  mDdlPlaceholder: "YYYY-MM-DD or YYYY-MM-DD HH:MM (optional)",
  mNotePlaceholder: "Pause reason / waiting on whom or what (optional)",
  mDesc: "Description",
  mDescPlaceholder: "Add a description…",
  mSubtasks: "Subtasks",
  mAddSub: "+ Add subtask",
  mSubTitle: "Subtask title",
  mSubDesc: "Subtask description (optional)",
  mSave: "Save",
  mComplete: "Mark done",
  mCancelTask: "Cancel task…",
  mCancelConfirm: "Confirm cancel",
  mCancelReason: "Cancel reason (optional)",
  mBack: "Back",
  mClose: "Close",
  mDiscard: "Discard",
  mDirty: "Unsaved changes",
  mWarnDirty: "Unsaved changes: click Save to keep, or Discard to close",
  mCreated: "Created",
  mStatusUpdated: "Status updated",
  mNoSub: "No subtasks",
  mTitlePlaceholder: "Task title",
  mTitleRequired: "Title must not be empty",
  mDdlBad: "DDL must be YYYY-MM-DD or YYYY-MM-DD HH:MM",
  mRemoveSub: "Remove subtask",
  mActivity: "Comments & status changes",
  mCommentPlaceholder: "Add a comment… (⌘Enter to post)",
  mPostComment: "Post comment",
  mComment: "Comment",
  mStatusChange: "Status change",
  mNoActivity: "No comments or status changes yet",
  mCommentEmpty: "Comment must not be empty",
  mCommentFailed: "Could not post the comment; text restored, please retry",
  mWarnDraft: "Comment not posted yet: click Post comment or Save to submit, or Discard to drop it",
};

const getL = (lang) => (lang === "en" ? EN : ZH);

// 隐藏任务板期间轮询暂停：直接返回空串、不起 shell，不再每秒起进程读 board。
// （command 写成函数时 Übersicht 不会替它执行命令，要自己调 run()。）
export const command = () => (boardHidden ? "" : run(CLI + " board"));

export const refreshFrequency = 1000;

const pad2 = (n) => (n < 10 ? "0" + n : String(n));
const parseDate = (s) => {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};
const fmtTs = (s, secs) => {
  const d = parseDate(s);
  if (!d) return s || "";
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ` + (secs ? `${hm}:${pad2(d.getSeconds())}` : hm);
};
const DDL_RE = /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/;
const ddlOk = (v) => {
  const s = String(v || "").trim();
  return !s || s.toLowerCase() === "none" || DDL_RE.test(s);
};

// DDL：今天/已逾期 → 红底白字醒目；未来 → 白底红框；无 DDL → 不显示
const ddlInfo = (ddl, now, L) => {
  if (!ddl) return null;
  const m = String(ddl).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!m) return { text: L.ddlPrefix + " " + ddl, cls: "" };
  const y = +m[1], mo = +m[2], d = +m[3];
  const hasTime = m[4] !== undefined;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueDay = new Date(y, mo - 1, d);
  let cls = "";
  if (dueDay < today) cls = "over";
  else if (dueDay.getTime() === today.getTime()) cls = "today";
  const dateTxt = hasTime ? `${pad2(mo)}-${pad2(d)} ${m[4]}:${m[5]}` : `${pad2(mo)}-${pad2(d)}`;
  const full = y === now.getFullYear() ? dateTxt : `${y}-${dateTxt}`;
  let text;
  if (cls === "over") text = `${L.ddlOver} ${L.ddlPrefix} ${full}`;
  else if (cls === "today") text = `${L.ddlToday} ${full}`;
  else text = `${L.ddlPrefix} ${full}`;
  return { text, cls };
};

// 拖动时抑制 click 打开详情
let dragging = false;
// 最近一次渲染时的详情状态：供 run() 的异步回调读取，避免拿到闭包里的旧值
let latestDetail = null;

// 详情时间线：卡片的评论 + 状态变更记录合并，按时间从新到旧（同一时间按写入先后，后写的在前）
const timeOf = (s) => {
  const d = parseDate(s);
  return d ? d.getTime() : 0;
};
const timelineOf = (card) => {
  const tl = card && Array.isArray(card.timeline) ? card.timeline : [];
  return tl
    .map((ev, i) => ({ ev, i }))
    .filter((x) => x.ev && (x.ev.type === "comment" || x.ev.type === "status"))
    .sort((a, b) => (timeOf(b.ev.at) - timeOf(a.ev.at)) || (b.i - a.i))
    .map((x) => x.ev);
};

// Übersicht 按帧延迟重渲染：React 16 会在输入事件结束后把受控输入框回填成上一帧的旧值，
// 连续击键落在同一帧时后一个字会顶掉前一个。事件处理完的微任务里把刚输入的值写回输入框，避免评论丢字。
const keepTyped = (e) => {
  const el = e.target;
  const v = el.value;
  Promise.resolve().then(() => { if (el.value !== v) el.value = v; });
  return v;
};

const makeDetail = (card, focus) => ({
  id: card.id,
  title: card.title || "",
  description: card.description || "",
  ddl: card.ddl || "",
  priority: card.priority,
  status: card.status || "todo",
  status_note: card.status_note || "",
  subtasks: (card.subtasks || []).map((s) => ({
    title: s.title || "",
    description: s.description || "",
    done: !!s.done,
    completed_at: s.completed_at || null,
  })),
  created_at: card.created_at || "",
  status_updated_at: card.status_updated_at || "",
  // 时间线不存快照：渲染时按 id 取 board 最新数据（卡片已下板时才退回打开时的快照）
  timeline: card.timeline || [],
  draft: "",
  commentErr: "",
  focus: focus || "title",
  dirty: false,
  warn: false,
  cancelMode: false,
  cancelReason: "",
  err: "",
});

// 是否处于「隐藏任务板」：轮询的 command() 要读它，所以单独记在模块级
let boardHidden = false;

export const initialState = { editor: null, detail: null, filter: "all", output: "", error: null, hidden: false };
export const updateState = (event, previousState) => {
  if (event.type === "EDITOR") return { ...previousState, editor: event.editor };
  if (event.type === "DETAIL") return { ...previousState, detail: event.detail };
  if (event.type === "FILTER") return { ...previousState, filter: event.filter };
  if (event.type === "HIDDEN") { boardHidden = event.hidden; return { ...previousState, hidden: event.hidden }; }
  if (event.type === "BOARD") return { ...previousState, output: event.output, error: null };
  if (event.type === "UB/COMMAND_RAN") {
    // 隐藏期间轮询返回空串：保留上一次的 board，恢复显示时会立刻重新读取
    if (boardHidden && !event.error && !event.output) return previousState;
    return { ...previousState, output: event.output, error: event.error };
  }
  return previousState;
};

function parseBoard(output) {
  if (!output) return null;
  try {
    return JSON.parse(output);
  } catch (e) {
    return null;
  }
}

export const render = ({ output, error, editor, detail, filter, hidden }, dispatch) => {
  latestDetail = detail;
  dispatchBoard = dispatch;
  const board = parseBoard(output);
  const setEditor = (ed) => dispatch({ type: "EDITOR", editor: ed });
  const setDetail = (d) => dispatch({ type: "DETAIL", detail: d });
  // 隐藏 / 显示任务板只改界面状态，不起进程，所以是即时的
  const setHidden = (h) => dispatch({ type: "HIDDEN", hidden: h });
  if (!board) return error ? <div className="err">{String(error)}</div> : null;

  const lang = board.lang === "en" ? "en" : "zh";
  const L = getL(lang);
  const filterKey = filter || "all";
  // 布局模式：board 没带 layout（旧版 CLI）或值不认识时，一律按泳道（默认）渲染
  const layout = board.layout === "clothesline" ? "clothesline" : "swimlane";
  const dragTip = layout === "clothesline" ? L.dragTipRack : L.dragTip;

  // 显示策略：external=有扩展屏时只挂扩展屏（主屏不渲染），both=都挂，main=只挂主屏，off=隐藏
  const mode = board.display || "external";
  const mainW = Number(board.mainw || 0);
  const screens = Number(board.screens || 1);
  const w = typeof window !== "undefined" ? window.innerWidth : 0;
  if (mode === "external" && screens >= 2 && w === mainW) return null;
  if (mode === "main" && screens >= 2 && w !== mainW) return null;
  const places = board.places || {};
  const place = places[String(w)] || places.default || [20, 30];
  const now = parseDate(board.now) || new Date();
  const stats = board.stats || {};
  // 完成即下板：已完成/已取消卡不展示（CLI 完成时也会从 cards.json 移除并写入归档）
  const cards = (board.cards || []).filter((c) => !c.completed_at && !c.canceled_at);
  const counts = { all: cards.length, todo: 0, doing: 0, paused: 0, blocked: 0 };
  cards.forEach((c) => {
    const st = c.status || "todo";
    if (counts[st] !== undefined) counts[st] += 1;
  });
  const visible = cards.filter((c) => filterKey === "all" || (c.status || "todo") === filterKey);

  const editorCard = editor ? (
    <div className="editor">
      <div className="ed-title">{L.newTask}</div>
      <input className="ed-input" placeholder={L.titlePlaceholder} autoFocus
        value={editor.title}
        onChange={(e) => setEditor({ ...editor, title: e.target.value })} />
      <div className="ed-row">
        <span className="ed-label">{L.priority}</span>
        {COLS.map((sl) => (
          <button key={sl.id} className={"ed-chip" + (editor.slot === sl.id ? " on" : "")}
            style={{ background: sl.chip, color: sl.ink }}
            onClick={() => setEditor({ ...editor, slot: sl.id })}>{sl.id} · {L.cols[sl.id]}</button>
        ))}
      </div>
      <input className="ed-input" placeholder={L.ddlPlaceholder}
        value={editor.ddl}
        onChange={(e) => setEditor({ ...editor, ddl: e.target.value })} />
      <textarea className="ed-subs" placeholder={L.descPlaceholder} rows={2}
        value={editor.desc}
        onChange={(e) => setEditor({ ...editor, desc: e.target.value })} />
      <textarea className="ed-subs" placeholder={L.subsPlaceholder} rows={3}
        value={editor.subs}
        onChange={(e) => setEditor({ ...editor, subs: e.target.value })} />
      <div className="ed-actions">
        <button className="ed-btn" onClick={() => setEditor(null)}>{L.cancel}</button>
        <button className="ed-btn primary" onClick={() => {
          if (editor.title.trim()) { saveTask(editor); setEditor(null); }
        }}>{L.submitAdd}</button>
      </div>
    </div>
  ) : null;

  const cardView = (card) => {
    const info = ddlInfo(card.ddl, now, L);
    const subs = card.subtasks || [];
    const doneN = subs.filter((s) => s.done).length;
    const st = card.status || "todo";
    const open = (focus) => (e) => {
      if (e) e.stopPropagation();
      if (dragging) return;
      setDetail(makeDetail(card, focus));
    };
    return (
      <div key={card.id} className={"card st-card-" + st} draggable="true"
        title={dragTip + " · " + L.clickTip}
        onClick={open("title")}
        onDragStart={(e) => {
          dragging = true;
          e.dataTransfer.setData("text/plain", card.id);
          e.dataTransfer.effectAllowed = "move";
          e.currentTarget.classList.add("dragging");
        }}
        onDragEnd={(e) => {
          e.currentTarget.classList.remove("dragging");
          setTimeout(() => { dragging = false; }, 80);
        }}>
        <div className="card-head">
          <span className="check" title={L.checkTip}
            onClick={(e) => { e.stopPropagation(); toggleCard(card.id); }} />
          <span className="card-title">{card.title}</span>
          <span className="card-actions">
            <span title={L.moveUp} onClick={(e) => { e.stopPropagation(); sh(`move ${safeId(card.id)} up`); }}>↑</span>
            <span title={L.moveDown} onClick={(e) => { e.stopPropagation(); sh(`move ${safeId(card.id)} down`); }}>↓</span>
            <span title={L.editTip} onClick={open("title")}>✎</span>
            <span title={L.removeTip} onClick={(e) => { e.stopPropagation(); sh(`remove ${safeId(card.id)}`); }}>×</span>
          </span>
        </div>
        <div className="badges">
          <span className={"status st-" + st} title={L.clickStatus} onClick={open("status")}>
            <span className="st-ico">{STATUS_ICON[st] || "○"}</span>{L.status[st] || st}
          </span>
          {info ? <span className={"ddl " + info.cls}>{info.text}</span> : null}
          {subs.length ? <span className="progress" title={L.subProgress}>✓ {doneN}/{subs.length}</span> : null}
        </div>
        {(st === "paused" || st === "blocked") && card.status_note ? (
          <div className="status-note">{card.status_note}</div>
        ) : null}
        {card.description ? (
          <div className="desc clickable" title={L.clickDesc} onClick={open("description")}>{card.description}</div>
        ) : null}
        {subs.length ? (
          <div className="subs">
            {subs.map((s, i) => (
              <div key={i} className={"sub" + (s.done ? " done" : "")}>
                <div className="sub-line">
                  <span className={"sub-check" + (s.done ? " on" : "")} title={L.subCheckTip}
                    onClick={(e) => { e.stopPropagation(); sh(`sub-toggle ${safeId(card.id)} ${i + 1}`); }} />
                  <span className="sub-title" onClick={open("sub-" + i)}>{s.title}</span>
                  {s.done && s.completed_at ? <span className="sub-time">{L.doneAt} {fmtTs(s.completed_at)}</span> : null}
                </div>
                {s.description ? <div className="sub-desc" onClick={open("sub-" + i)}>{s.description}</div> : null}
              </div>
            ))}
          </div>
        ) : null}
        <div className="meta">{L.created} {fmtTs(card.created_at)}</div>
      </div>
    );
  };

  // ---- 详情弹窗 ----
  const patchDetail = (fields) => setDetail({ ...detail, ...fields, dirty: true, warn: false, err: "" });
  const updateDetailSub = (i, fields) => {
    const subs = (detail.subtasks || []).map((s, idx) => (idx === i ? { ...s, ...fields } : s));
    setDetail({ ...detail, subtasks: subs, dirty: true, warn: false, err: "" });
  };
  const toggleDetailSub = (i) => {
    const subs = (detail.subtasks || []).map((s, idx) => {
      if (idx !== i) return s;
      const done = !s.done;
      return { ...s, done, completed_at: done ? s.completed_at : null };
    });
    setDetail({ ...detail, subtasks: subs, dirty: true, warn: false, err: "" });
  };
  const removeDetailSub = (i) => {
    const subs = (detail.subtasks || []).filter((_, idx) => idx !== i);
    setDetail({ ...detail, subtasks: subs, dirty: true, warn: false, err: "" });
  };
  const addDetailSub = () => {
    const subs = (detail.subtasks || []).concat([{ title: "", description: "", done: false, completed_at: null }]);
    setDetail({ ...detail, subtasks: subs, dirty: true, warn: false, err: "" });
  };
  const saveDetail = (extra) => {
    if (!detail) return;
    const t = (detail.title || "").trim();
    if (!t) { setDetail({ ...detail, err: L.mTitleRequired }); return; }
    if (!ddlOk(detail.ddl)) { setDetail({ ...detail, err: L.mDdlBad }); return; }
    const payload = {
      title: t,
      description: (detail.description || "").trim(),
      ddl: (detail.ddl || "").trim(),
      priority: detail.priority,
      status: detail.status,
      status_note: detail.status_note || "",
      subtasks: (detail.subtasks || [])
        .map((s) => ({
          title: (s.title || "").trim(),
          description: (s.description || "").trim(),
          done: !!s.done,
          completed_at: s.done ? s.completed_at || null : null,
        }))
        .filter((s) => s.title),
    };
    // 评论框里写了内容却没点「发表评论」：随保存一起提交，不让内容丢失
    if ((detail.draft || "").trim()) payload.comment = detail.draft.trim();
    if (extra) Object.assign(payload, extra);
    sendJson(`patch ${safeId(detail.id)}`, payload);
    setDetail(null);
  };
  // 未保存内容 = 字段修改 或 未发表的评论草稿
  const hasDraft = () => !!(detail && (detail.draft || "").trim());
  const tryClose = () => {
    if (!detail) return;
    if (detail.dirty || hasDraft()) { setDetail({ ...detail, warn: true }); return; }
    setDetail(null);
  };
  // 发表评论：立即写盘（不关闭弹窗、不算字段修改）；时间线随后从 board 数据刷新
  const postComment = () => {
    if (!detail) return;
    const body = (detail.draft || "").trim();
    if (!body) { setDetail({ ...detail, commentErr: L.mCommentEmpty }); return; }
    const id = detail.id;
    setDetail({ ...detail, draft: "", commentErr: "", warn: false });
    sendJson(`patch ${safeId(id)}`, { comment: body }).then(null, () => {
      // 发表失败：把草稿放回输入框并提示
      const cur = latestDetail;
      if (cur && cur.id === id) setDetail({ ...cur, draft: cur.draft || body, commentErr: L.mCommentFailed });
    });
  };
  // 时间线数据：按 id 取 board 最新卡片，保证只显示当前这张卡自己的记录
  const activity = detail ? timelineOf(cards.find((c) => c.id === detail.id) || detail) : [];
  const evView = (ev, i) => {
    const isComment = ev.type === "comment";
    return (
      <div key={i} className={"m-ev " + (isComment ? "m-ev-comment" : "m-ev-status")}>
        <div className="m-ev-head">
          <span className="m-ev-kind">{isComment ? L.mComment : L.mStatusChange}</span>
          <span className="m-ev-author">{ev.author || ""}</span>
          <span className="m-ev-time">{fmtTs(ev.at, true)}</span>
        </div>
        {isComment ? (
          <div className="m-ev-text">{ev.body || ""}</div>
        ) : (
          <div className="m-ev-text">
            {ev.from ? <span className="m-ev-from">{L.status[ev.from] || ev.from}</span> : null}
            {ev.from ? <span className="m-ev-arrow"> → </span> : null}
            <span className="m-ev-to">{L.status[ev.to] || ev.to || ""}</span>
            {ev.note ? <span className="m-ev-note"> · {ev.note}</span> : null}
          </div>
        )}
      </div>
    );
  };

  const detailModal = detail ? (
    <div className="modal-back" onClick={() => tryClose()}>
      <div className="modal" onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") { e.preventDefault(); tryClose(); }
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); saveDetail(); }
        }}>
        <div className="m-head">
          <div className="m-title-row">
            <input className="m-title" value={detail.title} placeholder={L.mTitlePlaceholder}
              autoFocus={detail.focus === "title"}
              onChange={(e) => patchDetail({ title: e.target.value })} />
            <button className="m-close" title={L.mClose} onClick={() => tryClose()}>×</button>
          </div>
          <div className="m-sub">{L.detailTitle} · {detail.id}</div>
        </div>
        {detail.err ? <div className="m-err">{detail.err}</div> : null}
        <div className="m-row">
          <span className="m-label">{L.mStatus}</span>
          <div className="m-chips">
            {STATUSES.map((s) => (
              <button key={s}
                className={"m-chip st-chip-" + s + (detail.status === s ? " on" : "")}
                onClick={() => patchDetail({
                  status: s,
                  ...(s === "todo" || s === "doing" ? { status_note: "" } : {}),
                })}>
                <span className="st-ico">{STATUS_ICON[s]}</span>{L.status[s]}
              </button>
            ))}
          </div>
        </div>
        {(detail.status === "paused" || detail.status === "blocked") ? (
          <input className="m-input" placeholder={L.mNotePlaceholder} value={detail.status_note || ""}
            onChange={(e) => patchDetail({ status_note: e.target.value })} />
        ) : null}
        <div className="m-row">
          <span className="m-label">{L.mPriority}</span>
          <div className="m-chips">
            {COLS.map((sl) => (
              <button key={sl.id} className={"ed-chip" + (detail.priority === sl.id ? " on" : "")}
                style={{ background: sl.chip, color: sl.ink }}
                onClick={() => patchDetail({ priority: sl.id })}>{sl.id}</button>
            ))}
          </div>
        </div>
        <div className="m-row">
          <span className="m-label">{L.mDdl}</span>
          <input className="m-input flex" placeholder={L.mDdlPlaceholder} value={detail.ddl || ""}
            onChange={(e) => patchDetail({ ddl: e.target.value })} />
        </div>
        <div className="m-section">
          <div className="m-label">{L.mDesc}</div>
          <textarea className="m-textarea" rows={3} placeholder={L.mDescPlaceholder}
            value={detail.description || ""}
            autoFocus={detail.focus === "description"}
            onChange={(e) => patchDetail({ description: e.target.value })} />
        </div>
        <div className="m-section">
          <div className="m-label">
            {L.mSubtasks}{(detail.subtasks || []).length ? ` ${(detail.subtasks || []).filter((s) => s.done).length}/${detail.subtasks.length}` : ""}
          </div>
          {(detail.subtasks || []).map((s, i) => (
            <div key={i} className="m-subrow">
              <span className={"sub-check" + (s.done ? " on" : "")} title={L.subCheckTip}
                onClick={() => toggleDetailSub(i)} />
              <div className="m-subfields">
                <input className="m-input" placeholder={L.mSubTitle} value={s.title || ""}
                  autoFocus={detail.focus === "sub-" + i}
                  onChange={(e) => updateDetailSub(i, { title: e.target.value })} />
                <input className="m-input m-smalldesc" placeholder={L.mSubDesc} value={s.description || ""}
                  onChange={(e) => updateDetailSub(i, { description: e.target.value })} />
              </div>
              <button className="m-subdel" title={L.mRemoveSub} onClick={() => removeDetailSub(i)}>×</button>
            </div>
          ))}
          {(!detail.subtasks || !detail.subtasks.length) ? <div className="m-nosub">{L.mNoSub}</div> : null}
          <button className="m-addsub" onClick={addDetailSub}>{L.mAddSub}</button>
        </div>
        <div className="m-section">
          <div className="m-label">{L.mActivity}{activity.length ? ` · ${activity.length}` : ""}</div>
          <textarea className="m-textarea" rows={2} placeholder={L.mCommentPlaceholder}
            value={detail.draft || ""}
            onChange={(e) => setDetail({ ...detail, draft: keepTyped(e), warn: false, commentErr: "" })}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); e.stopPropagation(); postComment(); }
            }} />
          <div className="m-compose-bar">
            {detail.commentErr ? <span className="m-comment-err">{detail.commentErr}</span> : null}
            <button className="ed-btn primary" onClick={postComment}>{L.mPostComment}</button>
          </div>
          {activity.length ? (
            <div className="m-timeline">{activity.map(evView)}</div>
          ) : <div className="m-nosub">{L.mNoActivity}</div>}
        </div>
        {detail.cancelMode ? (
          <div className="m-cancelbox">
            <input className="m-input" placeholder={L.mCancelReason} value={detail.cancelReason || ""}
              autoFocus onChange={(e) => setDetail({ ...detail, cancelReason: e.target.value, warn: false })} />
            <div className="m-actions">
              <button className="ed-btn" onClick={() => setDetail({ ...detail, cancelMode: false })}>{L.mBack}</button>
              <button className="ed-btn danger" onClick={() => saveDetail({ finalize: "cancel", cancel_reason: detail.cancelReason || "" })}>
                {L.mCancelConfirm}
              </button>
            </div>
          </div>
        ) : (
          <div className="m-foot">
            <div className="m-meta">
              {L.mCreated} {fmtTs(detail.created_at)}
              {detail.status_updated_at ? ` · ${L.mStatusUpdated} ${fmtTs(detail.status_updated_at)}` : ""}
            </div>
            {detail.warn ? <div className="m-warn">{detail.dirty ? L.mWarnDirty : L.mWarnDraft}</div> : null}
            <div className="m-actions">
              <button className="ed-btn danger-ghost" onClick={() => setDetail({ ...detail, cancelMode: true })}>{L.mCancelTask}</button>
              {detail.dirty || hasDraft() ? <button className="ed-btn" onClick={() => setDetail(null)}>{L.mDiscard}</button> : null}
              <button className="ed-btn" onClick={() => tryClose()}>{L.mClose}</button>
              <button className="ed-btn" onClick={() => saveDetail({ finalize: "done" })}>{L.mComplete}</button>
              <button className="ed-btn primary" onClick={() => saveDetail()}>{L.mSave}{detail.dirty || hasDraft() ? " •" : ""}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  ) : null;

  // 拖拽换组的放置目标（泳道的列 / 晾衣架的便签共用）：卡片拖到别的优先级上松手即 relocate
  const dropTarget = (target) => ({
    onDragOver: (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      e.currentTarget.classList.add("drag-over");
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove("drag-over");
    },
    onDrop: (e) => {
      e.preventDefault();
      e.currentTarget.classList.remove("drag-over");
      const id = e.dataTransfer.getData("text/plain");
      const dragged = cards.find((c) => c.id === id);
      if (id && (!dragged || dragged.priority !== target)) {
        sh(`relocate ${safeId(id)} ${target}`);
      }
    },
  });
  const openEditor = (slot) => setEditor({ slot, title: "", desc: "", ddl: "", subs: "" });
  // 窄屏（如 约 1500px 级窄屏）放不下原尺寸的一整排（泳道约 1516px、晾衣架约 1532px）时，把可用宽度交给 CSS：
  // 样式据此把每列 / 每张便签等比收窄，保证整排都落在屏幕内；宽屏不设置这个变量，保持原尺寸。
  // 任务板起点离左边缘太远（可用宽度不足 1000px）时不收窄，避免把列压扁。
  const fitW = w > 0 ? Math.round(w - place[0] - 16) : 0;
  const boardStyle = { left: place[0] + "px", top: place[1] + "px" };
  if (fitW >= 1000 && fitW < 1560) boardStyle["--fit-w"] = fitW + "px";
  // 隐藏任务板：卡片和磨砂层都不渲染，顶栏原地收成一颗「显示任务板」胶囊（沿用 .toolbar 的磨砂外观），
  // 位置与顶栏左侧的「隐藏任务板」按钮重合，点了隐藏之后鼠标不用移动就能点回来。
  // 隐藏期间没有轮询，恢复显示时立刻重取一次 board，不等下一次轮询。
  if (hidden) {
    return (
      <div className="board" style={boardStyle}>
        <button className="toolbar show-pill" title={L.showTip}
          onClick={() => { setHidden(false); run(CLI + " board").then(pushBoard); }}>{L.showBoard}</button>
      </div>
    );
  }
  // 顶栏两种布局共用：隐藏任务板 + 状态筛选 | 布局切换（标明当前模式）+ 今日/本周完成 + 语言切换
  const toolbar = (
    <div className="toolbar">
      <div className="top-left">
        <button className="lang-btn hide-btn" title={L.hideTip} onClick={() => setHidden(true)}>{L.hideBoard}</button>
        <div className="filters">
          {["all"].concat(STATUSES).map((k) => (
            <button key={k} className={"filter" + (filterKey === k ? " on" : "")}
              onClick={() => dispatch({ type: "FILTER", filter: k })}>
              {k === "all" ? L.filterAll : L.status[k]}
              <span className="f-count">{counts[k] || 0}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="top-right">
        <div className="layout-switch" title={L.layoutTip}>
          {LAYOUTS.map((lo) => (
            <button key={lo.id} className={"layout-btn" + (layout === lo.id ? " on" : "")}
              aria-pressed={layout === lo.id}
              title={(layout === lo.id ? L.layoutCurrent : L.layoutSwitchTo) + L[lo.name]}
              onClick={() => { if (layout !== lo.id) sh(`layout ${lo.id}`); }}>
              {L[lo.name]}
            </button>
          ))}
        </div>
        <span className="stat">{L.doneToday} <b>{stats.today_done || 0}</b></span>
        <span className="stat">{L.doneWeek} <b>{stats.week_done || 0}</b></span>
        <button className="lang-btn" title={L.switchLang}
          onClick={() => sh(`lang ${lang === "zh" ? "en" : "zh"}`)}>{L.langBtn}</button>
      </div>
    </div>
  );

  if (layout === "clothesline") {
    // 晾衣架：每个优先级一张便签挂在绳上，从左到右 P0 → P4，空组不挂（v1.1 规则）；
    // 一张便签都不挂时（空板，或筛选后无结果）挂一张空白便签，保住「＋ 新增任务」入口。
    const hung = COLS.map((col) => ({ col, cards: visible.filter((c) => c.priority === col.id) }))
      .filter((g) => g.cards.length > 0);
    return (
      <div className="board rack" style={boardStyle}>
        {toolbar}
        <div className="rack-row">
          <div className="rope" />
          {hung.map((g) => (
            <div key={g.col.id} className={"note " + g.col.cls} style={{ background: g.col.chip }} ref={hangNote(NOTE_ROT[g.col.id])} {...dropTarget(g.col.id)}>
              <div className="pin" />
              <div className="note-label">
                <b>{g.col.id}</b>
                <span>{L.cols[g.col.id]}</span>
                <span className="col-count">{g.cards.length}</span>
              </div>
              {g.cards.map((card) => cardView(card))}
              <div className="col-add" title={L.addTask} onClick={() => openEditor(g.col.id)}>{L.addTask}</div>
            </div>
          ))}
          {hung.length === 0 ? (
            <div className="note note-blank">
              <div className="pin" />
              <div className="col-empty">{filterKey === "all" ? L.emptyCol : L.emptyFilter}</div>
              <div className="col-add" title={L.addTask} onClick={() => openEditor("P2")}>{L.addTask}</div>
            </div>
          ) : null}
          {editor ? (
            <div className="note note-editor">
              <div className="pin" />
              {editorCard}
            </div>
          ) : null}
        </div>
        {detailModal}
        {error ? <div className="err">{String(error)}</div> : null}
      </div>
    );
  }

  return (
    <div className="board" style={boardStyle}>
      {toolbar}
      <div className="cols">
        {COLS.map((col) => {
          const colCards = visible.filter((c) => c.priority === col.id);
          return (
            <div key={col.id} className={"col " + col.cls} {...dropTarget(col.id)}>
              <div className="col-head">
                <span className="col-dot" />
                <span className="col-label">
                  <b>{col.id}</b>
                  <span>{L.cols[col.id]}</span>
                </span>
                <span className="col-count">{colCards.length}</span>
              </div>
              <div className="col-cards">
                {colCards.map((card) => cardView(card))}
                {colCards.length === 0 ? <div className="col-empty">{filterKey === "all" ? L.emptyCol : L.emptyFilter}</div> : null}
              </div>
              {editor && editor.slot === col.id ? editorCard : (
                <div className="col-add" title={L.addTask} onClick={() => openEditor(col.id)}>{L.addTask}</div>
              )}
            </div>
          );
        })}
      </div>
      {detailModal}
      {error ? <div className="err">{String(error)}</div> : null}
    </div>
  );
};

export const className = `
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", sans-serif;
  color: #1d1d1f;
  -webkit-font-smoothing: antialiased;

  .board {
    position: absolute;
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: flex-start;
  }
  .cols {
    display: flex;
    gap: 14px;
    align-items: flex-start;
  }

  /* ---- 顶栏：状态筛选 + 今日/本周完成 + 语言切换 ---- */
  .toolbar {
    pointer-events: auto;
    align-self: stretch;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 6px 10px;
    border-radius: 16px;
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.56) 0%, rgba(255, 255, 255, 0.36) 100%);
    -webkit-backdrop-filter: blur(26px) saturate(170%);
    backdrop-filter: blur(26px) saturate(170%);
    border: 1px solid rgba(255, 255, 255, 0.6);
    box-shadow: 0 8px 22px rgba(0, 0, 0, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.7);
  }
  .filters { display: flex; gap: 3px; flex-wrap: wrap; }
  .top-left { display: flex; align-items: center; gap: 10px; }
  .filter {
    border: none;
    background: transparent;
    font-family: inherit;
    font-size: 11.5px;
    font-weight: 600;
    color: rgba(60, 60, 67, 0.72);
    padding: 4px 9px;
    border-radius: 999px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    transition: background 0.12s ease, color 0.12s ease;
  }
  .filter:hover { background: rgba(255, 255, 255, 0.62); color: #1d1d1f; }
  .filter.on { background: rgba(255, 255, 255, 0.94); color: #1d1d1f; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.10); }
  .f-count { font-size: 10.5px; font-weight: 700; color: rgba(60, 60, 67, 0.5); }
  .top-right { display: flex; align-items: center; gap: 10px; font-size: 11.5px; color: rgba(60, 60, 67, 0.72); white-space: nowrap; }
  .stat b { font-weight: 800; color: #1d1d1f; margin-left: 2px; }
  .lang-btn {
    border: 1px solid rgba(255, 255, 255, 0.72);
    background: rgba(255, 255, 255, 0.66);
    border-radius: 999px;
    padding: 3px 10px;
    font-size: 11px;
    /* 中英文按钮并排：统一行高，中文（隐藏任务板 / 中文）和英文（EN / Hide board）一样高 */
    line-height: 15px;
    font-weight: 700;
    font-family: inherit;
    color: #1d1d1f;
    cursor: pointer;
    transition: background 0.12s ease;
  }
  .lang-btn:hover { background: #fff; }
  /* 隐藏任务板时顶栏收成的一颗「显示任务板」胶囊：外观沿用 .toolbar（磨砂 + 阴影），这里只补按钮需要的文字样式 */
  .show-pill {
    font-family: inherit;
    font-size: 11px;
    line-height: 15px;
    font-weight: 700;
    color: #1d1d1f;
    /* 内边距 = 顶栏的内边距 + 「隐藏任务板」按钮自己的内边距：胶囊正好把那个按钮原来的位置包在里面 */
    padding: 9px 20px;
    cursor: pointer;
    transition: background 0.12s ease;
  }
  .show-pill:hover {
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.82) 0%, rgba(255, 255, 255, 0.6) 100%);
  }
  /* 布局切换：分段按钮，当前模式高亮（.on） */
  .layout-switch {
    display: inline-flex;
    padding: 2px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.42);
    border: 1px solid rgba(255, 255, 255, 0.6);
  }
  .layout-btn {
    border: none;
    background: transparent;
    font-family: inherit;
    font-size: 11px;
    font-weight: 700;
    color: rgba(60, 60, 67, 0.62);
    padding: 3px 10px;
    border-radius: 999px;
    cursor: pointer;
    transition: background 0.12s ease, color 0.12s ease, box-shadow 0.12s ease;
  }
  .layout-btn:hover { color: #1d1d1f; background: rgba(255, 255, 255, 0.55); }
  .layout-btn.on { background: #fff; color: #1d1d1f; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12); }

  /* ---- 五级配色：每个分组容器（泳道的列 / 晾衣架的便签）上的 CSS 变量向卡片继承 ---- */
  .col.p0, .note.p0 { --accent: #e0342c; --accent-ink: #b42318; --accent-soft: rgba(224, 52, 44, 0.28); --card-bg: linear-gradient(155deg, #ffe4df 0%, #fff6f4 100%); }
  .col.p1, .note.p1 { --accent: #e8590c; --accent-ink: #b54708; --accent-soft: rgba(232, 89, 12, 0.28); --card-bg: linear-gradient(155deg, #ffe8d2 0%, #fff9f1 100%); }
  .col.p2, .note.p2 { --accent: #d19a00; --accent-ink: #8a6100; --accent-soft: rgba(209, 154, 0, 0.30); --card-bg: linear-gradient(155deg, #fff3c0 0%, #fffbee 100%); }
  .col.p3, .note.p3 { --accent: #d63384; --accent-ink: #a61e4d; --accent-soft: rgba(214, 51, 132, 0.26); --card-bg: linear-gradient(155deg, #ffe1ec 0%, #fff6fa 100%); }
  .col.p4, .note.p4 { --accent: #0a7aff; --accent-ink: #0b5cad; --accent-soft: rgba(10, 122, 255, 0.26); --card-bg: linear-gradient(155deg, #e0efff 0%, #f5faff 100%); }

  /* ---- 列：macOS 小组件式磨砂托盘（窄屏时按 --fit-w 收窄：可用宽度减去 4 个 14px 间距后平分给 5 列） ---- */
  .col {
    width: min(292px, calc((var(--fit-w, 9999px) - 56px) / 5));
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 10px 10px;
    border-radius: 22px;
    pointer-events: auto;
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.54) 0%, rgba(255, 255, 255, 0.32) 100%);
    -webkit-backdrop-filter: blur(30px) saturate(180%);
    backdrop-filter: blur(30px) saturate(180%);
    border: 1px solid rgba(255, 255, 255, 0.58);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.7);
    transition: box-shadow 0.14s ease, background 0.14s ease;
  }
  .col.drag-over {
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.55) 100%);
    box-shadow: 0 0 0 2.5px var(--accent), 0 18px 40px rgba(0, 0, 0, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  }
  .col-head {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 2px 4px 4px;
  }
  .col-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.55);
  }
  .col-label {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }
  .col-label b {
    font-size: 13.5px;
    font-weight: 800;
    letter-spacing: 0.02em;
    color: var(--accent);
  }
  .col-label span {
    font-size: 11.5px;
    font-weight: 600;
    color: rgba(60, 60, 67, 0.72);
    letter-spacing: 0.01em;
  }
  .col-count {
    margin-left: auto;
    min-width: 20px;
    height: 20px;
    line-height: 20px;
    text-align: center;
    padding: 0 6px;
    box-sizing: border-box;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    color: rgba(60, 60, 67, 0.72);
    background: rgba(255, 255, 255, 0.62);
    border: 1px solid rgba(255, 255, 255, 0.55);
  }
  .col-cards {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .col-empty {
    font-size: 12px;
    color: rgba(60, 60, 67, 0.45);
    border: 1.5px dashed rgba(60, 60, 67, 0.16);
    border-radius: 14px;
    padding: 14px 10px;
    text-align: center;
    background: rgba(255, 255, 255, 0.14);
  }

  /* ---- 卡片：半透磨砂便签 + 左侧优先级色条 ---- */
  .card {
    pointer-events: auto;
    cursor: grab;
    -webkit-user-drag: element;
    position: relative;
    border-radius: 16px;
    padding: 12px 13px 10px 19px;
    background: var(--card-bg);
    border: 1px solid rgba(255, 255, 255, 0.72);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.07), 0 7px 18px rgba(0, 0, 0, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.65);
    transition: transform 0.16s ease, box-shadow 0.16s ease, opacity 0.12s ease;
  }
  .card:active { cursor: grabbing; }
  .card.dragging { opacity: 0.42; }
  .card:hover {
    transform: translateY(-1px);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.08), 0 12px 26px rgba(0, 0, 0, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.7);
  }
  .card::before {
    content: "";
    position: absolute;
    left: 7px;
    top: 14px;
    bottom: 14px;
    width: 3.5px;
    border-radius: 4px;
    background: var(--accent);
    opacity: 0.85;
  }
  .card.st-card-paused .card-title, .card.st-card-blocked .card-title { opacity: 0.86; }
  .card-head {
    display: flex;
    align-items: flex-start;
    gap: 7px;
  }
  .check {
    flex: 0 0 auto;
    width: 18px;
    height: 18px;
    margin-top: 2px;
    border-radius: 50%;
    border: 1.7px solid var(--accent);
    opacity: 0.8;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 800;
    line-height: 1;
    color: var(--accent);
    transition: opacity 0.12s ease, background 0.12s ease, transform 0.12s ease;
  }
  .check::after { content: "✓"; opacity: 0; transform: scale(0.6); transition: opacity 0.12s ease, transform 0.12s ease; }
  .check:hover { opacity: 1; background: rgba(255, 255, 255, 0.8); }
  .check:hover::after { opacity: 1; transform: scale(1); }
  .card-title {
    flex: 1;
    font-size: 15.5px;
    font-weight: 700;
    line-height: 1.36;
    letter-spacing: -0.01em;
    color: #1d1d1f;
    word-break: break-word;
  }
  .card-actions {
    display: flex;
    gap: 2px;
    opacity: 0;
    transition: opacity 0.15s ease;
  }
  .card:hover .card-actions { opacity: 1; }
  .card-actions span {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font-size: 12px;
    line-height: 1;
    color: rgba(60, 60, 67, 0.72);
    background: rgba(255, 255, 255, 0.55);
    transition: background 0.12s ease, color 0.12s ease;
  }
  .card-actions span:hover { background: #fff; color: #1d1d1f; }
  .badges {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 7px 0 1px 25px;
    align-items: center;
  }
  .status {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11.5px;
    font-weight: 700;
    padding: 3px 9px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.72);
    border: 1px solid rgba(60, 60, 67, 0.14);
    color: rgba(60, 60, 67, 0.66);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
    cursor: pointer;
    letter-spacing: 0.01em;
    transition: background 0.12s ease;
  }
  .status:hover { background: rgba(255, 255, 255, 0.95); }
  .status .st-ico { font-size: 9px; line-height: 1; }
  .status.st-doing { color: #0b5cad; border-color: rgba(10, 122, 255, 0.34); background: rgba(240, 248, 255, 0.92); }
  .status.st-paused { color: #6b5b00; border-color: rgba(140, 120, 0, 0.28); background: rgba(255, 252, 235, 0.92); }
  .status.st-blocked { color: #b42318; border-color: rgba(180, 35, 24, 0.32); background: rgba(255, 244, 242, 0.94); }
  .status-note {
    font-size: 11.5px;
    line-height: 1.45;
    color: rgba(60, 60, 67, 0.72);
    margin: 5px 0 0 25px;
    word-break: break-word;
  }
  .progress {
    display: inline-block;
    font-size: 11.5px;
    font-weight: 700;
    padding: 3px 9px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.62);
    border: 1px solid rgba(60, 60, 67, 0.12);
    color: rgba(60, 60, 67, 0.66);
    letter-spacing: 0.01em;
  }
  .ddl {
    display: inline-block;
    font-size: 11.5px;
    font-weight: 700;
    padding: 3px 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.76);
    color: #c92a2a;
    border: 1px solid rgba(201, 42, 42, 0.30);
    letter-spacing: 0.01em;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
  }
  .ddl.today, .ddl.over {
    background: linear-gradient(180deg, #ff6257 0%, #e03127 100%);
    color: #fff;
    border-color: transparent;
    box-shadow: 0 4px 10px rgba(224, 49, 39, 0.32);
  }
  .desc {
    font-size: 12.5px;
    line-height: 1.5;
    color: rgba(60, 60, 67, 0.78);
    margin: 6px 0 0 25px;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .desc.clickable {
    cursor: pointer;
    border-radius: 8px;
    margin: 4px -4px 0 21px;
    padding: 2px 4px;
    transition: background 0.12s ease;
  }
  .desc.clickable:hover { background: rgba(255, 255, 255, 0.55); }
  .subs {
    margin: 9px 0 0 25px;
    padding-left: 10px;
    border-left: 2px solid var(--accent-soft);
  }
  .sub { padding: 3px 0; }
  .sub-line {
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }
  .sub-check {
    flex: 0 0 auto;
    width: 13px;
    height: 13px;
    margin-top: 3px;
    border-radius: 50%;
    border: 1.5px solid var(--accent);
    opacity: 0.7;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 8px;
    font-weight: 800;
    line-height: 1;
    color: #fff;
    transition: opacity 0.12s ease, background 0.12s ease;
  }
  .sub-check::after { content: "✓"; opacity: 0; }
  .sub-check:hover { opacity: 1; background: rgba(255, 255, 255, 0.8); }
  .sub-check:hover::after { opacity: 1; color: var(--accent); }
  .sub-check.on { background: var(--accent); border-color: transparent; opacity: 0.9; }
  .sub-check.on::after { opacity: 1; color: #fff; }
  .sub-check.on:hover { background: var(--accent); }
  .sub-check.on:hover::after { color: #fff; }
  .sub-title {
    font-size: 12.5px;
    font-weight: 500;
    line-height: 1.42;
    color: rgba(29, 29, 31, 0.86);
    word-break: break-word;
    cursor: pointer;
  }
  .sub.done .sub-title {
    text-decoration: line-through;
    opacity: 0.5;
  }
  .sub-time {
    font-size: 10.5px;
    color: #248a3d;
    margin-left: 4px;
    white-space: nowrap;
  }
  .sub-desc {
    font-size: 11.5px;
    line-height: 1.45;
    color: rgba(60, 60, 67, 0.62);
    padding-left: 19px;
    margin-top: 1px;
    white-space: pre-wrap;
    word-break: break-word;
    cursor: pointer;
  }
  .meta {
    font-size: 10.5px;
    color: rgba(60, 60, 67, 0.5);
    margin: 9px 0 0 25px;
    letter-spacing: 0.01em;
  }
  .col-add {
    pointer-events: auto;
    cursor: pointer;
    padding: 7px 8px;
    font-size: 12.5px;
    font-weight: 600;
    color: rgba(60, 60, 67, 0.72);
    border: 1px solid rgba(255, 255, 255, 0.6);
    border-radius: 12px;
    text-align: center;
    background: rgba(255, 255, 255, 0.42);
    transition: background 0.14s ease, color 0.14s ease;
  }
  .col-add:hover {
    background: rgba(255, 255, 255, 0.8);
    color: #1d1d1f;
  }

  /* ---- 晾衣架模式：晾衣绳 + 图钉 + 轻微倾斜的便签（尺寸沿用 v1.1 的 .rack/.line/.note/.pin，倾斜角见 NOTE_ROT） ----
     便签 = 一个优先级分组：纸面用该优先级调色板里的浅色（COLS.chip），里面的卡片与泳道模式是同一套 DOM */
  .rack-row {
    position: relative;
    display: flex;
    gap: 18px;
    align-items: flex-start;
    padding-top: 14px;
  }
  .rope {
    position: absolute;
    top: 6px;
    left: -14px;
    right: -14px;
    height: 2px;
    background: rgba(28, 36, 32, 0.45);
    border-radius: 2px;
  }
  .note {
    position: relative;
    pointer-events: auto;
    box-sizing: border-box;
    /* 窄屏时按 --fit-w 收窄：可用宽度减去 4 个 18px 间距和晾衣绳两端各 14px 的出头后平分给 5 张便签 */
    width: min(292px, calc((var(--fit-w, 9999px) - 100px) / 5));
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 24px 10px 10px;
    border-radius: 4px;
    box-shadow: 0 10px 24px rgba(0, 0, 0, 0.28);
    transform: rotate(var(--rot, 0deg));
    transform-origin: 50% 0;
    transition: box-shadow 0.14s ease;
  }
  .note.drag-over { box-shadow: 0 0 0 2.5px var(--accent), 0 10px 24px rgba(0, 0, 0, 0.3); }
  .pin {
    position: absolute;
    top: -8px;
    left: 50%;
    margin-left: -5px;
    width: 10px;
    height: 22px;
    border-radius: 3px;
    background: var(--accent, #0f766e);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
  }
  .note-label {
    display: flex;
    align-items: baseline;
    gap: 6px;
    padding: 0 4px 2px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
  }
  .note-label b { color: var(--accent-ink, rgba(28, 36, 32, 0.8)); }
  .note-label span { color: rgba(28, 36, 32, 0.62); }
  .note-label .col-count { margin-left: auto; }
  .rack .card { background: rgba(255, 255, 255, 0.8); }
  .note-blank {
    --accent: rgba(60, 60, 67, 0.45);
    --rot: -0.6deg;
    background: rgba(255, 255, 255, 0.6);
  }
  .note-editor {
    --accent: #0f766e;
    --rot: 0.8deg;
    padding: 0;
    background: transparent;
    box-shadow: none;
  }

  /* ---- 新增任务表单 ---- */
  .editor {
    pointer-events: auto;
    width: 100%;
    box-sizing: border-box;
    background: rgba(255, 253, 247, 0.96);
    -webkit-backdrop-filter: blur(20px);
    backdrop-filter: blur(20px);
    border-radius: 18px;
    border: 1px solid rgba(255, 255, 255, 0.75);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.8);
    padding: 14px;
  }
  .ed-title { font-size: 14.5px; font-weight: 800; margin-bottom: 10px; color: #1d1d1f; }
  .ed-input, .ed-subs {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid rgba(60, 60, 67, 0.16);
    border-radius: 10px;
    padding: 7px 10px;
    font-size: 13px;
    font-family: inherit;
    color: #1d1d1f;
    background: rgba(255, 255, 255, 0.85);
    outline: none;
    margin-bottom: 8px;
    transition: border-color 0.12s ease, box-shadow 0.12s ease;
  }
  .ed-input:focus, .ed-subs:focus {
    border-color: #0a7aff;
    box-shadow: 0 0 0 3px rgba(10, 122, 255, 0.16);
    background: #fff;
  }
  .ed-row { display: flex; align-items: center; gap: 5px; margin-bottom: 8px; flex-wrap: wrap; }
  .ed-label { font-size: 11.5px; font-weight: 600; color: rgba(60, 60, 67, 0.6); width: 42px; }
  .ed-chip {
    border: 1px solid transparent;
    border-radius: 999px;
    padding: 4px 9px;
    font-size: 11.5px;
    font-weight: 700;
    cursor: pointer;
    font-family: inherit;
    opacity: 0.72;
    transition: opacity 0.12s ease, box-shadow 0.12s ease;
  }
  .ed-chip.on {
    opacity: 1;
    border-color: rgba(0, 0, 0, 0.22);
    box-shadow: 0 0 0 2px rgba(10, 122, 255, 0.22);
  }
  .ed-actions { display: flex; justify-content: flex-end; gap: 8px; }
  .ed-btn {
    border: none;
    border-radius: 10px;
    padding: 7px 14px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
    color: #1d1d1f;
    background: rgba(60, 60, 67, 0.08);
    transition: background 0.12s ease;
    white-space: nowrap;
  }
  .ed-btn:hover { background: rgba(60, 60, 67, 0.14); }
  .ed-btn.primary {
    background: linear-gradient(180deg, #2b8dff 0%, #0a70eb 100%);
    color: #fff;
    box-shadow: 0 4px 10px rgba(10, 112, 235, 0.30);
  }
  .ed-btn.primary:hover { filter: brightness(1.04); }
  .ed-btn.danger { background: linear-gradient(180deg, #f05a4e 0%, #d9382c 100%); color: #fff; box-shadow: 0 4px 10px rgba(217, 56, 44, 0.28); }
  .ed-btn.danger:hover { filter: brightness(1.04); }
  .ed-btn.danger-ghost { background: rgba(217, 56, 44, 0.08); color: #b42318; }
  .ed-btn.danger-ghost:hover { background: rgba(217, 56, 44, 0.16); }
  .err {
    font-size: 12px;
    background: rgba(255, 255, 255, 0.9);
    color: #b42318;
    padding: 6px 10px;
    border-radius: 8px;
  }

  /* ---- 详情弹窗 ---- */
  .modal-back {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(20, 20, 25, 0.22);
    -webkit-backdrop-filter: blur(4px);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: auto;
    z-index: 50;
  }
  .modal {
    width: 560px;
    max-width: calc(100vw - 48px);
    max-height: 84vh;
    overflow-y: auto;
    box-sizing: border-box;
    background: rgba(255, 253, 248, 0.97);
    -webkit-backdrop-filter: blur(30px) saturate(160%);
    backdrop-filter: blur(30px) saturate(160%);
    border-radius: 22px;
    border: 1px solid rgba(255, 255, 255, 0.82);
    box-shadow: 0 28px 70px rgba(0, 0, 0, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.85);
    padding: 18px 20px 16px;
  }
  .m-title-row { display: flex; align-items: flex-start; gap: 8px; }
  .m-title {
    flex: 1;
    border: none;
    background: transparent;
    font-family: inherit;
    font-size: 18px;
    font-weight: 800;
    letter-spacing: -0.01em;
    color: #1d1d1f;
    outline: none;
    padding: 2px 0;
    border-bottom: 1.5px solid transparent;
    transition: border-color 0.12s ease;
  }
  .m-title:focus { border-bottom-color: #0a7aff; }
  .m-close {
    border: none;
    background: rgba(60, 60, 67, 0.08);
    width: 26px;
    height: 26px;
    border-radius: 50%;
    font-size: 15px;
    line-height: 1;
    cursor: pointer;
    color: rgba(60, 60, 67, 0.72);
    font-family: inherit;
  }
  .m-close:hover { background: rgba(60, 60, 67, 0.16); color: #1d1d1f; }
  .m-sub { font-size: 11px; color: rgba(60, 60, 67, 0.5); margin: 2px 0 12px; letter-spacing: 0.02em; }
  .m-err {
    font-size: 12px;
    font-weight: 600;
    color: #b42318;
    background: rgba(217, 56, 44, 0.09);
    border: 1px solid rgba(217, 56, 44, 0.22);
    padding: 6px 10px;
    border-radius: 9px;
    margin-bottom: 10px;
  }
  .m-row { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
  .m-label { font-size: 11.5px; font-weight: 700; color: rgba(60, 60, 67, 0.6); min-width: 54px; }
  .m-chips { display: flex; gap: 5px; flex-wrap: wrap; }
  .m-chip {
    border: 1px solid rgba(60, 60, 67, 0.14);
    background: rgba(255, 255, 255, 0.7);
    border-radius: 999px;
    padding: 4px 11px;
    font-size: 12px;
    font-weight: 700;
    font-family: inherit;
    color: rgba(60, 60, 67, 0.72);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    opacity: 0.78;
    transition: opacity 0.12s ease, box-shadow 0.12s ease, background 0.12s ease;
  }
  .m-chip .st-ico { font-size: 9px; }
  .m-chip.on { opacity: 1; background: #fff; box-shadow: 0 0 0 2px rgba(10, 122, 255, 0.24); color: #1d1d1f; }
  .m-chip.st-chip-doing.on { color: #0b5cad; }
  .m-chip.st-chip-paused.on { color: #6b5b00; }
  .m-chip.st-chip-blocked.on { color: #b42318; }
  .m-input, .m-textarea {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid rgba(60, 60, 67, 0.16);
    border-radius: 10px;
    padding: 7px 10px;
    font-size: 13px;
    font-family: inherit;
    color: #1d1d1f;
    background: rgba(255, 255, 255, 0.85);
    outline: none;
    transition: border-color 0.12s ease, box-shadow 0.12s ease;
  }
  .m-input { margin-bottom: 8px; }
  .m-input.flex { flex: 1; min-width: 180px; margin-bottom: 0; }
  .m-textarea { resize: vertical; line-height: 1.5; }
  .m-input:focus, .m-textarea:focus {
    border-color: #0a7aff;
    box-shadow: 0 0 0 3px rgba(10, 122, 255, 0.16);
    background: #fff;
  }
  .m-section { margin-bottom: 12px; }
  .m-section .m-label { margin-bottom: 5px; }
  .m-subrow { display: flex; align-items: flex-start; gap: 7px; margin-bottom: 6px; }
  .m-subrow .sub-check { margin-top: 9px; }
  .m-subfields { flex: 1; }
  .m-subfields .m-input { margin-bottom: 4px; }
  .m-smalldesc { font-size: 12px; color: rgba(60, 60, 67, 0.8); }
  .m-subdel {
    flex: 0 0 auto;
    width: 24px;
    height: 24px;
    margin-top: 5px;
    border-radius: 50%;
    border: none;
    background: transparent;
    color: rgba(60, 60, 67, 0.5);
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    font-family: inherit;
  }
  .m-subdel:hover { background: rgba(217, 56, 44, 0.12); color: #b42318; }
  .m-nosub { font-size: 12px; color: rgba(60, 60, 67, 0.45); margin-bottom: 6px; }
  .m-addsub {
    border: 1px dashed rgba(60, 60, 67, 0.24);
    background: transparent;
    border-radius: 9px;
    padding: 5px 10px;
    font-size: 12px;
    font-weight: 600;
    font-family: inherit;
    color: rgba(60, 60, 67, 0.72);
    cursor: pointer;
  }
  .m-addsub:hover { background: rgba(255, 255, 255, 0.8); color: #1d1d1f; }

  /* ---- 详情时间线：评论 + 状态变更（只在弹窗显示；两类记录用标签 + 左侧色条区分） ---- */
  .m-compose-bar { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 6px; min-height: 28px; }
  .m-comment-err { flex: 1; font-size: 11.5px; font-weight: 600; color: #b42318; }
  /* 时间线不单独滚动：记录多时由弹窗整体滚动，底部操作区吸底保持可见 */
  .m-timeline {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 8px;
  }
  .m-ev {
    position: relative;
    border-radius: 11px;
    padding: 7px 10px 7px 14px;
    background: rgba(255, 255, 255, 0.74);
    border: 1px solid rgba(60, 60, 67, 0.10);
  }
  .m-ev::before {
    content: "";
    position: absolute;
    left: 4px;
    top: 8px;
    bottom: 8px;
    width: 3px;
    border-radius: 3px;
    background: rgba(60, 60, 67, 0.28);
  }
  .m-ev-status {
    background: rgba(240, 248, 255, 0.92);
    border-color: rgba(10, 122, 255, 0.18);
  }
  .m-ev-status::before { background: #0a7aff; }
  .m-ev-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .m-ev-kind {
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.02em;
    padding: 1px 7px;
    border-radius: 999px;
    color: rgba(60, 60, 67, 0.72);
    background: rgba(60, 60, 67, 0.10);
  }
  .m-ev-status .m-ev-kind { color: #0b5cad; background: rgba(10, 122, 255, 0.14); }
  .m-ev-author { font-size: 12px; font-weight: 700; color: #1d1d1f; word-break: break-word; }
  .m-ev-time { font-size: 10.5px; color: rgba(60, 60, 67, 0.5); margin-left: auto; white-space: nowrap; }
  .m-ev-text {
    font-size: 12.5px;
    line-height: 1.5;
    color: rgba(29, 29, 31, 0.86);
    margin-top: 3px;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .m-ev-from { color: rgba(60, 60, 67, 0.62); }
  .m-ev-arrow { color: rgba(60, 60, 67, 0.45); }
  .m-ev-to { font-weight: 700; color: #1d1d1f; }
  .m-ev-note { color: rgba(60, 60, 67, 0.62); }
  .m-meta { font-size: 10.5px; color: rgba(60, 60, 67, 0.5); margin-bottom: 6px; }
  .m-warn {
    font-size: 11.5px;
    font-weight: 600;
    color: #b54708;
    background: rgba(255, 233, 196, 0.7);
    border: 1px solid rgba(181, 71, 8, 0.18);
    border-radius: 8px;
    padding: 5px 9px;
    margin-bottom: 6px;
  }
  .m-actions { display: flex; justify-content: flex-end; gap: 7px; flex-wrap: wrap; }
  /* 底部操作区吸底：内容超高（时间线较长 / 小屏）时弹窗内部滚动，按钮始终可见 */
  .m-cancelbox, .m-foot {
    position: sticky;
    bottom: -16px; /* 贴住弹窗内边距下沿，盖住滚到下方的正文 */
    z-index: 1;
    margin: 4px -20px -16px;
    padding: 12px 20px 14px;
    border-top: 1px solid rgba(60, 60, 67, 0.10);
    border-radius: 0 0 22px 22px;
    background: rgba(255, 253, 248, 0.97);
  }
  .m-foot { padding-top: 10px; }
`;
