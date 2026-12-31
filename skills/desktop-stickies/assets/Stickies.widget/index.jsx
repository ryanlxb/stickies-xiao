// Stickies — 卡片式桌面任务板（Übersicht widget）
// 数据：~/Documents/stickies-xiao/cards.json（在板卡）+ archive/YYYY-MM.md（月度归档），
// 由 stickies CLI 读写；widget 只通过 `stickies board` 读 JSON、通过 CLI 子命令改状态。
// 布局：横向 5 列 P0 红 / P1 橙 / P2 黄 / P3 粉 / P4 蓝（左→右优先级递减）；列内自上而下 = 重要/紧急排序。
// 一任务一卡；卡内可带描述、DDL（醒目徽标，可空）、子任务（缩进 + 更小字号 + 各自描述/完成时间）、创建时间。
// 完成即归档并下板（完成时间写入归档，不再展示）。无网络、无辅助功能权限。
import { run } from "uebersicht";

const CLI = '"$HOME/.local/bin/stickies"';
const sh = (args) => run(CLI + " " + args);
const safeId = (id) => String(id || "").replace(/[^A-Za-z0-9_-]/g, "");

const toggleCard = (id) => sh(`toggle ${safeId(id)}`);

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
  const payload = {
    priority: ed.slot,
    title: (ed.title || "").trim(),
    description: (ed.desc || "").trim(),
    ddl: (ed.ddl || "").trim(),
    subtasks,
  };
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  run("printf '%s' '" + b64 + "' | base64 -D | " + CLI + " add-json");
};

// 优先级五色（与 SKILL.md 调色板一致；卡片底色即优先级：红 > 橙 > 黄 > 粉 > 蓝）
const COLS = [
  { id: "P0", sub: "紧急重要", cls: "p0", chip: "#ffd9d3", ink: "#b42318" },
  { id: "P1", sub: "次优先", cls: "p1", chip: "#ffe3c4", ink: "#b54708" },
  { id: "P2", sub: "本周重要", cls: "p2", chip: "#fff0b8", ink: "#8a6100" },
  { id: "P3", sub: "等待/不急", cls: "p3", chip: "#ffd9e8", ink: "#a61e4d" },
  { id: "P4", sub: "常规", cls: "p4", chip: "#d6e9ff", ink: "#0b5cad" },
];

export const command = CLI + " board";

export const refreshFrequency = 1000;

const pad2 = (n) => (n < 10 ? "0" + n : String(n));
const parseDate = (s) => {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};
const fmtTs = (s) => {
  const d = parseDate(s);
  if (!d) return s || "";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

// DDL：今天/已逾期 → 红底白字醒目；未来 → 白底红框；无 DDL → 不显示
const ddlInfo = (ddl, now) => {
  if (!ddl) return null;
  const m = String(ddl).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!m) return { text: "DDL " + ddl, cls: "" };
  const y = +m[1], mo = +m[2], d = +m[3];
  const hasTime = m[4] !== undefined;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueDay = new Date(y, mo - 1, d);
  let cls = "";
  if (dueDay < today) cls = "over";
  else if (dueDay.getTime() === today.getTime()) cls = "today";
  const dateTxt = hasTime ? `${pad2(mo)}-${pad2(d)} ${m[4]}:${m[5]}` : `${pad2(mo)}-${pad2(d)}`;
  const full = y === now.getFullYear() ? dateTxt : `${y}-${dateTxt}`;
  const text = cls === "over" ? `已逾期 DDL ${full}` : cls === "today" ? `今天 DDL ${full}` : `DDL ${full}`;
  return { text, cls };
};

export const initialState = { editor: null, output: "", error: null };
export const updateState = (event, previousState) => {
  if (event.type === "EDITOR") return { ...previousState, editor: event.editor };
  if (event.type === "UB/COMMAND_RAN") return { ...previousState, output: event.output, error: event.error };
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

export const render = ({ output, error, editor }, dispatch) => {
  const board = parseBoard(output);
  const setEditor = (ed) => dispatch({ type: "EDITOR", editor: ed });
  if (!board) return error ? <div className="err">{String(error)}</div> : null;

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
  // 完成即下板：已完成卡不展示（CLI 完成时也会从 cards.json 移除并写入归档）
  const cards = (board.cards || []).filter((c) => !c.completed_at);

  const editorCard = editor ? (
    <div className="editor">
      <div className="ed-title">新增任务</div>
      <input className="ed-input" placeholder="任务标题" autoFocus
        value={editor.title}
        onChange={(e) => setEditor({ ...editor, title: e.target.value })} />
      <div className="ed-row">
        <span className="ed-label">优先级</span>
        {COLS.map((sl) => (
          <button key={sl.id} className={"ed-chip" + (editor.slot === sl.id ? " on" : "")}
            style={{ background: sl.chip, color: sl.ink }}
            onClick={() => setEditor({ ...editor, slot: sl.id })}>{sl.id} · {sl.sub}</button>
        ))}
      </div>
      <input className="ed-input" placeholder="DDL：YYYY-MM-DD 或 YYYY-MM-DD HH:MM（可空）"
        value={editor.ddl}
        onChange={(e) => setEditor({ ...editor, ddl: e.target.value })} />
      <textarea className="ed-subs" placeholder="任务描述（可空）" rows={2}
        value={editor.desc}
        onChange={(e) => setEditor({ ...editor, desc: e.target.value })} />
      <textarea className="ed-subs" placeholder="子任务，每行一条：标题 | 描述（描述可空）" rows={3}
        value={editor.subs}
        onChange={(e) => setEditor({ ...editor, subs: e.target.value })} />
      <div className="ed-actions">
        <button className="ed-btn" onClick={() => setEditor(null)}>取消</button>
        <button className="ed-btn primary" onClick={() => {
          if (editor.title.trim()) { saveTask(editor); setEditor(null); }
        }}>挂上去</button>
      </div>
    </div>
  ) : null;

  const cardView = (card) => {
    const info = ddlInfo(card.ddl, now);
    const subs = card.subtasks || [];
    return (
      <div key={card.id} className="card" draggable="true"
        title="拖动到其它泳道可调整优先级（记录到 history）"
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", card.id);
          e.dataTransfer.effectAllowed = "move";
          e.currentTarget.classList.add("dragging");
        }}
        onDragEnd={(e) => e.currentTarget.classList.remove("dragging")}>
        <div className="card-head">
          <span className="check" title="点击完成（记录完成时间、写入归档并下板）"
            onClick={() => toggleCard(card.id)} />
          <span className="card-title">{card.title}</span>
          <span className="card-actions">
            <span title="上移（更重要/紧急）" onClick={() => sh(`move ${safeId(card.id)} up`)}>↑</span>
            <span title="下移" onClick={() => sh(`move ${safeId(card.id)} down`)}>↓</span>
            <span title="删除卡片（备份到 .trash）" onClick={() => sh(`remove ${safeId(card.id)}`)}>×</span>
          </span>
        </div>
        {info ? (
          <div className="badges">
            <span className={"ddl " + info.cls}>{info.text}</span>
          </div>
        ) : null}
        {card.description ? <div className="desc">{card.description}</div> : null}
        {subs.length ? (
          <div className="subs">
            {subs.map((st, i) => (
              <div key={i} className={"sub" + (st.done ? " done" : "")}>
                <div className="sub-line">
                  <span className={"sub-check" + (st.done ? " on" : "")} title="点击切换子任务完成"
                    onClick={() => sh(`sub-toggle ${safeId(card.id)} ${i + 1}`)} />
                  <span className="sub-title">{st.title}</span>
                  {st.done && st.completed_at ? <span className="sub-time">完成 {fmtTs(st.completed_at)}</span> : null}
                </div>
                {st.description ? <div className="sub-desc">{st.description}</div> : null}
              </div>
            ))}
          </div>
        ) : null}
        <div className="meta">创建 {fmtTs(card.created_at)}</div>
      </div>
    );
  };

  return (
    <div className="board" style={{ left: place[0] + "px", top: place[1] + "px" }}>
      {COLS.map((col) => {
        const colCards = cards.filter((c) => c.priority === col.id);
        return (
          <div key={col.id} className={"col " + col.cls}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              e.currentTarget.classList.add("drag-over");
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove("drag-over");
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.currentTarget.classList.remove("drag-over");
              const id = e.dataTransfer.getData("text/plain");
              const dragged = cards.find((c) => c.id === id);
              if (id && (!dragged || dragged.priority !== col.id)) {
                sh(`relocate ${safeId(id)} ${col.id}`);
              }
            }}>
            <div className="col-head">
              <span className="col-dot" />
              <span className="col-label">
                <b>{col.id}</b>
                <span>{col.sub}</span>
              </span>
              <span className="col-count">{colCards.length}</span>
            </div>
            <div className="col-cards">
              {colCards.map((card) => cardView(card))}
              {colCards.length === 0 ? <div className="col-empty">暂无任务</div> : null}
            </div>
            {editor && editor.slot === col.id ? editorCard : (
              <div className="col-add" title="新增任务"
                onClick={() => setEditor({ slot: col.id, title: "", desc: "", ddl: "", subs: "" })}>＋ 新增任务</div>
            )}
          </div>
        );
      })}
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
    gap: 14px;
    align-items: flex-start;
  }

  /* ---- 五级配色：每个列容器上的 CSS 变量向卡片继承 ---- */
  .col.p0 { --accent: #e0342c; --accent-ink: #b42318; --accent-soft: rgba(224, 52, 44, 0.28); --card-bg: linear-gradient(155deg, #ffe4df 0%, #fff6f4 100%); }
  .col.p1 { --accent: #e8590c; --accent-ink: #b54708; --accent-soft: rgba(232, 89, 12, 0.28); --card-bg: linear-gradient(155deg, #ffe8d2 0%, #fff9f1 100%); }
  .col.p2 { --accent: #d19a00; --accent-ink: #8a6100; --accent-soft: rgba(209, 154, 0, 0.30); --card-bg: linear-gradient(155deg, #fff3c0 0%, #fffbee 100%); }
  .col.p3 { --accent: #d63384; --accent-ink: #a61e4d; --accent-soft: rgba(214, 51, 132, 0.26); --card-bg: linear-gradient(155deg, #ffe1ec 0%, #fff6fa 100%); }
  .col.p4 { --accent: #0a7aff; --accent-ink: #0b5cad; --accent-soft: rgba(10, 122, 255, 0.26); --card-bg: linear-gradient(155deg, #e0efff 0%, #f5faff 100%); }

  /* ---- 列：macOS 小组件式磨砂托盘 ---- */
  .col {
    width: 292px;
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
    padding: 7px 16px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
    color: #1d1d1f;
    background: rgba(60, 60, 67, 0.08);
    transition: background 0.12s ease;
  }
  .ed-btn:hover { background: rgba(60, 60, 67, 0.14); }
  .ed-btn.primary {
    background: linear-gradient(180deg, #2b8dff 0%, #0a70eb 100%);
    color: #fff;
    box-shadow: 0 4px 10px rgba(10, 112, 235, 0.30);
  }
  .ed-btn.primary:hover { filter: brightness(1.04); }
  .err {
    font-size: 12px;
    background: rgba(255, 255, 255, 0.9);
    color: #b42318;
    padding: 6px 10px;
    border-radius: 8px;
  }
`;
