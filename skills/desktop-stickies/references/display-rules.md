# 显示与操作规则（细节）

后端：`~/Documents/stickies-xiao/cards.json`（在板卡）+ `archive/YYYY-MM.md`（月度归档）+ `history/YYYY-MM.md`（变更记录）+ 屏幕配置 + Übersicht 背景层 widget + `stickies` CLI（`skills/desktop-stickies/scripts/stickies`，软链到 `~/.local/bin/stickies`）。创建/修改/删除 = 调 CLI 改卡片文件，不需要辅助功能权限、不需要 MCP。

硬性显示要求：
- **扩展屏支持**：任务板必须能在扩展显示器上展示。`stickies display external` 为默认策略——检测到 ≥2 块屏时只在扩展屏展示（主屏不渲染），单屏正常展示；`both` 双屏、`main` 仅主屏、`off` 隐藏。只挂指定扩展屏时，在 Übersicht 菜单栏图标 → Stickies 子菜单里选该屏幕。
- **不覆盖桌面图标**：widget 默认挂左上角（桌面图标通常在右侧）；同时在 widget 子菜单打开 background（inBackground），使任务板沉到桌面图标之下，图标照常可见可点。
- 开机常驻：Übersicht 加入登录项。widget 渲染在桌面背景层，打开窗口盖住桌面时看不见，露出桌面可见。
- 点击交互/拖拽（勾选、子任务、↑↓、删除、新增、拖到其它泳道）通过 widget 内的 `run()` 调 `~/.local/bin/stickies` 完成，不需要 Übersicht 的「Enable interaction」也能走 CLI 增删改；开启后可直接点击/拖拽。
- **位置自适应**：`stickies place auto` 读 Finder 桌面图标坐标，在屏幕网格上找一块不与任何图标重叠的空地（约 1500×420，五列任务板）放任务板，输出坐标与重叠数；`place left/right` 手动指定。装机默认跑一次 auto，桌面图标大改后重跑。
- **双屏策略**：`~/Documents/stickies-xiao/display.txt` 存策略（`external` 默认 / `both` / `main` / `off`）；每块屏的位置独立：`place auto` 按各屏分辨率分别算空地存 `place-<屏宽>.txt`，widget 按当前屏宽自动取对应位置避开该屏图标。
- **检查逻辑属于脚本**：屏幕识别（物理/逻辑分辨率、主屏判定）、避图标、策略校验都必须沉淀在 `stickies` CLI 里并可自检（`stickies doctor`），不靠对话里临时判断。已知坑：Retina 内置屏物理分辨率≠逻辑分辨率，判定主屏必须解析 system_profiler 主屏块的逻辑宽高（`UI Looks like`，或 Retina 物理宽高÷2），禁止用物理分辨率比大小、禁止依赖 Finder 自动化权限；双屏逻辑宽相同时判定失效，doctor 必须警告并提示菜单手动选屏。
- **widget 不跑 osascript**：Übersicht 进程没有 Finder 自动化权限，widget 内 osascript 会静默失败导致策略失效。主屏逻辑宽/屏数由 CLI 在 `display` / `init` 时算好写 `mainw.txt`/`screens.txt`，widget 只读 `stickies board` 输出。位置文件按逻辑宽命名（place-1512.txt），禁止物理宽。
- **widget 状态**：Übersicht 的命令输出事件是 `UB/COMMAND_RAN`；自定义 `updateState` 必须合并 `output`/`error`，否则卡片不渲染（2026-12-31 踩坑）。widget 的 `command` 是 `"$HOME/.local/bin/stickies" board`，输出 JSON（display/mainw/screens/places/now/cards）。
- **通用性**：这是通用 Skill，不是针对某一台 Mac/显示器的定制。禁止硬编码任何具体机型、分辨率、屏宽、路径用户名；所有参数运行时探测（system_profiler/Finder 图标/文件），探测失败给通用默认值（主屏兜底 1440×900）并在 doctor 里报明。新增功能先想「换一台 Mac、单屏、不同分辨率还成立吗」。
