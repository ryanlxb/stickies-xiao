// XiaobingStickies — 背景层便签（Übersicht widget）
// 只读本地纯文本：~/Documents/stickies-xiao/{p0,p1,p2}.txt
// 无网络、无辅助功能权限；增删改 = 改这三个文件（见同包 stickies CLI）。
export const command = `
d="$HOME/Documents/stickies-xiao"
for s in p0 p1 p2; do
  echo "===SLOT:$s==="
  [ -f "$d/$s.txt" ] && cat "$d/$s.txt"
  echo
done
`;

export const refreshFrequency = 10000; // 10s 读一次三个小文件，负载可忽略

const SLOTS = [
  { id: "p0", label: "P0 · 今日必做", bg: "#ffe98a", pin: "#0f766e", rot: "-1.6deg" },
  { id: "p1", label: "P1 · 等待 / 阻塞", bg: "#ffd3e0", pin: "#b45309", rot: "1.2deg" },
  { id: "p2", label: "P2 · 本周项目", bg: "#bfdcff", pin: "#0f766e", rot: "-0.8deg" },
];

function parse(output) {
  const notes = { p0: "", p1: "", p2: "" };
  if (!output) return notes;
  const parts = output.split(/===SLOT:(p[012])===\n?/);
  for (let i = 1; i < parts.length; i += 2) {
    notes[parts[i]] = (parts[i + 1] || "").replace(/\n+$/, "");
  }
  return notes;
}

export const render = ({ output, error }) => {
  const notes = parse(output);
  return (
    <div className="rack">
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
            {lines.map((line, i) => (
              <div key={i} className={i === 0 ? "title" : "item"}>
                {line || " "}
              </div>
            ))}
          </div>
        );
      })}
      {error ? <div className="err">{String(error)}</div> : null}
    </div>
  );
};

export const className = `
  position: fixed;
  top: 26px;
  right: 28px;
  pointer-events: none;
  font-family: -apple-system, "PingFang SC", "Hiragino Sans GB", sans-serif;
  color: #1c2420;

  .rack {
    position: relative;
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
    position: relative;
    width: 232px;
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
    font-size: 13.5px;
    line-height: 1.55;
    word-break: break-word;
  }
  .err {
    font-size: 12px;
    background: rgba(255,255,255,0.85);
    padding: 6px 10px;
    border-radius: 6px;
  }
`;
