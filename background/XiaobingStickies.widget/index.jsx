// XiaobingStickies — 背景层便签（Übersicht widget）
// 只读本地纯文本：~/Documents/stickies-xiao/{p0,p1,p2}.txt
// 无网络、无辅助功能权限；增删改 = 改这三个文件（见同包 stickies CLI）。
// 可点击：点 ☐/☑ 切换完成，点行尾 × 删除该行，点标题用文本编辑打开改内容。
import { run } from "uebersicht";

const toggleLine = (slot, line) =>
  run(`f="$HOME/Documents/stickies-xiao/${slot}.txt"; t=$(mktemp); awk -v n=${line} 'NR==n{if(/☑/)sub(/☑/,"☐");else sub(/☐/,"☑")} {print}' "$f" > "$t" && mv "$t" "$f"`);
const removeLine = (slot, line) =>
  run(`f="$HOME/Documents/stickies-xiao/${slot}.txt"; t=$(mktemp); awk -v n=${line} 'NR!=n{print}' "$f" > "$t" && mv "$t" "$f"`);
const saveTask = (slot, title, color, subs) => {
  const clean = (t) => t.replace(/['"\\`$]/g, "");
  const lines = [`☐ ${color}${clean(title)}`]
    .concat(subs.split("\n").map((x) => x.trim()).filter(Boolean).map((x) => `  ☐ ${clean(x)}`))
    .join("\n");
  run(`printf '%s\n' '${lines}' >> "$HOME/Documents/stickies-xiao/${slot}.txt"`);
};
const clearDone = (slot) =>
  run(`f="$HOME/Documents/stickies-xiao/${slot}.txt"; t=$(mktemp); grep -v '☑' "$f" > "$t" || true; mv "$t" "$f"`);
const editNote = (slot) =>
  run(`open -a TextEdit "$HOME/Documents/stickies-xiao/${slot}.txt"`);
export const command = `
d="$HOME/Documents/stickies-xiao"
echo "===DISPLAY==="
cat "$d/display.txt" 2>/dev/null || echo external
cat "$d/mainw.txt" 2>/dev/null || echo 0
cat "$d/screens.txt" 2>/dev/null || echo 1
echo "===PLACE==="
for f in "$d"/place*.txt; do [ -f "$f" ] && echo "$(basename "$f" .txt) $(cat "$f")"; done
for s in p0 p1 p2; do
  echo "===SLOT:$s==="
  [ -f "$d/$s.txt" ] && cat "$d/$s.txt"
  echo
done
`;

export const refreshFrequency = 1000; // 1s 刷新，点击近即时；只读几个小文件，负载可忽略

const SLOTS = [
  { id: "p0", label: "P0 · 今日必做", bg: "#ffe98a", pin: "#0f766e", rot: "-1.6deg" },
  { id: "p1", label: "P1 · 等待 / 阻塞", bg: "#ffd3e0", pin: "#b45309", rot: "1.2deg" },
  { id: "p2", label: "P2 · 本周项目", bg: "#bfdcff", pin: "#0f766e", rot: "-0.8deg" },
];

function parse(output) {
  const notes = { p0: "", p1: "", p2: "", place: { x: 28, y: 26 } };
  if (!output) return notes;
  const places = {};
  for (const m of output.matchAll(/place(?:-(\d+))? (\d+) (\d+)/g)) {
    places[m[1] || "default"] = { x: +m[2], y: +m[3] };
  }
  const w = typeof window !== "undefined" ? window.innerWidth : 0;
  notes.place = places[w] || places.default || notes.place;
  const parts = output.split(/===SLOT:(p[012])===\n?/);
  for (let i = 1; i < parts.length; i += 2) {
    notes[parts[i]] = (parts[i + 1] || "").replace(/\n+$/, "");
  }
  return notes;
}

export const initialState = { editor: null };
export const updateState = (event, previousState) => {
  if (event.type === "EDITOR") return { ...previousState, editor: event.editor };
  return previousState;
};
export const render = ({ output, error, editor }, dispatch) => {
  const notes = parse(output);
  const setEditor = (ed) => dispatch({ type: "EDITOR", editor: ed });
  // 显示策略：external=有扩展屏时只挂扩展屏（主屏不渲染），both=都挂，main=只挂主屏
  const dm = (output || "").match(/===DISPLAY===\n(\w+)\n(\d+)\n(\d+)/);
  if (dm) {
    const mode = dm[1];
    const mainW = Number(dm[2]); // Finder 桌面 bounds = 主屏逻辑宽
    const screens = Number(dm[3]);
    const w = typeof window !== "undefined" ? window.innerWidth : 0;
    if (mode === "external" && screens >= 2 && w === mainW) return null;
    if (mode === "main" && screens >= 2 && w !== mainW) return null;
  }
  const editorCard = editor ? (
        <div className="editor">
          <div className="ed-title">新增任务</div>
          <input className="ed-input" placeholder="任务标题" autoFocus
            value={editor.title}
            onChange={(e) => setEditor({ ...editor, title: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Enter" && editor.title.trim()) { saveTask(editor.slot, editor.title, editor.color, editor.subs); setEditor(null); } }} />
          <div className="ed-row">
            <span className="ed-label">优先级</span>
            {SLOTS.map((sl) => (
              <button key={sl.id} className={"ed-chip" + (editor.slot === sl.id ? " on" : "")}
                style={{ background: sl.bg }}
                onClick={() => setEditor({ ...editor, slot: sl.id })}>{sl.id.toUpperCase()}</button>
            ))}
          </div>
          <div className="ed-row">
            <span className="ed-label">标记</span>
            {[["", "transparent"], ["🔴 ", "#dc2626"], ["🟠 ", "#ea580c"], ["🔵 ", "#2563eb"], ["🟢 ", "#16a34a"]].map(([c, hex]) => (
              <button key={c || "none"} className={"ed-dot" + (editor.color === c ? " on" : "")}
                style={{ background: hex }} title={c ? "标记色" : "无标记"}
                onClick={() => setEditor({ ...editor, color: c })}>{c ? "" : "无"}</button>
            ))}
          </div>
          <textarea className="ed-subs" placeholder="子任务，每行一条（可选）" rows={3}
            value={editor.subs}
            onChange={(e) => setEditor({ ...editor, subs: e.target.value })} />
          <div className="ed-actions">
            <button className="ed-btn" onClick={() => setEditor(null)}>取消</button>
            <button className="ed-btn primary" onClick={() => { if (editor.title.trim()) { saveTask(editor.slot, editor.title, editor.color, editor.subs); setEditor(null); } }}>挂上去</button>
          </div>
        </div>
      ) : null;
  return (
    <div className="rack" style={{ left: notes.place.x + "px", top: notes.place.y + "px" }}>
      <div className="line" />
      {SLOTS.map((slot) => {
        const text = notes[slot.id].trim();
        if (!text) return null; // 空槽位不挂衣服
        const lines = text.split("\n");
        return (
          <div
            key={slot.id}
            className="note"
            style={{ background: slot.bg, transform: `rotate(${slot.rot})` }}
          >
            <div className="pin" style={{ background: slot.pin }} />
            <div className="label">{slot.label}</div>
            {lines.map((line, i) =>
              i === 0 ? (
                <div key={i} className="title" title="点击编辑" onClick={() => editNote(slot.id)}>
                  {line || " "}
                </div>
              ) : (
                <div key={i} className="item" title="点击切换完成" onClick={() => toggleLine(slot.id, i + 1)}>
                  <span className="box" title="点击切换完成" onClick={() => toggleLine(slot.id, i + 1)}>
                    {line.slice(0, 1)}
                  </span>
                  <span className={line.startsWith("☑") ? "done-text" : ""}>{line.slice(1)}</span>
                  <span className="del" title="删除这一行" onClick={(e) => { e.stopPropagation(); removeLine(slot.id, i + 1); }}>×</span>
                </div>
              )
            )}
            <div className="note-actions">
              <div className="add" title="新增任务" onClick={() => setEditor({ slot: slot.id, title: "", color: "", subs: "" })}>＋ 新增</div>
              {lines.some((l) => l.includes("☑")) ? (
                <div className="clear" title="清掉已完成" onClick={() => clearDone(slot.id)}>清已完成</div>
              ) : null}
            </div>
            {editor && editor.slot === slot.id ? editorCard : null}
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
  pointer-events: none;
  font-family: -apple-system, "PingFang SC", "Hiragino Sans GB", sans-serif;
  color: #1c2420;

  .rack {
    position: absolute;
    display: flex;
    gap: 18px;
    align-items: flex-start;
    padding-top: 14px;
  }
  .line {
    position: absolute;
    top: 6px;
    left: -14px;
    right: -14px;
    height: 2px;
    background: rgba(28, 36, 32, 0.45);
    border-radius: 2px;
  }
  .note {
    pointer-events: auto;
    position: relative;
    width: 252px;
    min-height: 150px;
    padding: 20px 16px 14px;
    border-radius: 3px;
    box-shadow: 0 10px 24px rgba(0, 0, 0, 0.28);
    transform-origin: 50% 0;
  }
  .pin {
    position: absolute;
    top: -8px;
    left: 50%;
    margin-left: -5px;
    width: 10px;
    height: 22px;
    border-radius: 3px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
  }
  .label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    opacity: 0.62;
    margin-bottom: 8px;
  }
  .title {
    font-size: 16px;
    font-weight: 700;
    line-height: 1.35;
    margin-bottom: 6px;
    word-break: break-word;
  }
  .item {
    font-size: 14.5px;
    line-height: 1.5;
    word-break: break-word;
    position: relative;
    padding: 5px 30px 5px 4px;
    margin: 2px -4px;
    border-radius: 6px;
    cursor: pointer;
  }
  .item:hover { background: rgba(255,255,255,0.45); }
  .title { pointer-events: auto; cursor: pointer; }
  .box {
    pointer-events: auto;
    cursor: pointer;
    font-size: 19px;
    line-height: 1;
    vertical-align: -2px;
    padding: 2px 4px 2px 0;
  }
  .done-text { text-decoration: line-through; opacity: 0.55; }
  .del {
    pointer-events: auto;
    cursor: pointer;
    position: absolute;
    right: 0;
    top: 0;
    opacity: 0;
    font-size: 22px;
    line-height: 1;
    padding: 2px 6px;
  }
  .item:hover .del { opacity: 0.55; }
  .del:hover { opacity: 1; color: #b91c1c; }
  .add {
    pointer-events: auto;
    cursor: pointer;
    margin-top: 8px;
    padding: 6px 8px;
    font-size: 14px;
    font-weight: 700;
    opacity: 0.55;
    border: 1.5px dashed rgba(28,36,32,0.35);
    border-radius: 6px;
    text-align: center;
  }
  .add:hover { opacity: 1; background: rgba(255,255,255,0.45); }
  .editor {
    pointer-events: auto;
    position: relative;
    margin-top: 12px;
    width: 100%;
    box-sizing: border-box;
    background: #fffdf4;
    border-radius: 14px;
    box-shadow: 0 18px 40px rgba(0,0,0,0.35);
    padding: 16px 18px;
    transform: rotate(-0.5deg);
  }
  .ed-title { font-size: 15px; font-weight: 800; margin-bottom: 10px; }
  .ed-input, .ed-subs {
    width: 100%; box-sizing: border-box;
    border: 1.5px solid rgba(28,36,32,0.2); border-radius: 8px;
    padding: 8px 10px; font-size: 14px; font-family: inherit;
    background: #fff; outline: none; margin-bottom: 10px;
  }
  .ed-input:focus, .ed-subs:focus { border-color: #0f766e; }
  .ed-row { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; }
  .ed-label { font-size: 12px; font-weight: 700; opacity: 0.6; width: 42px; }
  .ed-chip {
    border: 1.5px solid transparent; border-radius: 999px;
    padding: 4px 12px; font-size: 13px; font-weight: 700; cursor: pointer;
    background: rgba(28,36,32,0.07); font-family: inherit;
  }
  .ed-chip.on { border-color: #0f766e; }
  .ed-actions { display: flex; justify-content: flex-end; gap: 8px; }
  .ed-btn {
    border: none; border-radius: 8px; padding: 8px 18px;
    font-size: 14px; font-weight: 700; cursor: pointer; font-family: inherit;
    background: rgba(28,36,32,0.08);
  }
  .ed-btn.primary { background: #0f766e; color: #fff; }
  .note-actions { display: flex; gap: 8px; margin-top: 8px; }
  .note-actions .add { flex: 1; margin-top: 0; }
  .clear {
    pointer-events: auto; cursor: pointer;
    padding: 6px 10px; font-size: 13px; font-weight: 700;
    opacity: 0.55; border: 1.5px dashed rgba(28,36,32,0.35);
    border-radius: 6px; text-align: center;
  }
  .clear:hover { opacity: 1; background: rgba(255,255,255,0.45); }
  .ed-dot {
    width: 24px; height: 24px; border-radius: 50%;
    border: 2px solid rgba(28,36,32,0.15); cursor: pointer;
    font-size: 11px; font-family: inherit; padding: 0;
  }
  .ed-dot.on { border-color: #0f766e; box-shadow: 0 0 0 2px rgba(15,118,110,0.35); }
  .err {
    font-size: 12px;
    background: rgba(255,255,255,0.85);
    padding: 6px 10px;
    border-radius: 6px;
  }
`;
