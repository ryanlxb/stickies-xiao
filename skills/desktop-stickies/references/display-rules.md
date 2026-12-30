# 显示与操作规则（细节）

## 显示与操作（2026-12-30 实测定版）

后端：txt 文件（`~/Documents/stickies-xiao/{p0,p1,p2}.txt`）+ Übersicht 背景层 widget + `stickies` CLI。创建/修改/删除 = 写/改/移走文件，命令操作为主，不依赖 MCP、不需要辅助功能权限。

硬性显示要求：
- **扩展屏支持**：便签必须能在扩展显示器上展示。`stickies display all` 设为所有屏幕显示；只挂指定扩展屏时，在 Übersicht 菜单栏图标 → Stickies 子菜单里选该屏幕。装机默认执行一次 `display all`。
- **不覆盖桌面图标**：widget 默认挂左上角（桌面图标通常在右侧）；同时在 widget 子菜单打开 background（inBackground），使便签沉到桌面图标之下，图标照常可见可点。
- 点击交互（勾选/删除/编辑）需要 Übersicht 交互快捷键 + 辅助功能权限，默认不启用；增删改走 CLI：`add / done / toggle / remove-line / delete / set / list / refresh`。
- 开机常驻：Übersicht 加入登录项。
- **位置自适应**：`stickies place auto` 读 Finder 桌面图标坐标，在屏幕网格上找一块不与任何图标重叠的空地（约 730×280）放便签，输出坐标与重叠数；`place left/right` 手动指定。装机默认跑一次 auto，桌面图标大改后重跑。
- **双屏策略**：`stickies display both` 双屏都展示，`display main` 仅主屏，`display off` 隐藏；只挂指定扩展屏在 Übersicht 菜单选。每块屏的位置独立：`place auto` 按各屏分辨率分别算空地存 `place-<屏宽>.txt`，widget 按当前屏宽自动取对应位置避开该屏图标。
- **默认扩展屏**：`display external` 为默认策略——检测到 ≥2 块屏时只在扩展屏展示（widget 在主屏不渲染），单屏正常展示；`both/main/off` 可切换。策略存 `display.txt`，装机 init 自动写入 external。
- **检查逻辑属于脚本**：屏幕识别（物理/逻辑分辨率、主屏判定）、避图标、策略校验都必须沉淀在 `stickies` CLI 里并可自检（`stickies doctor`），不靠对话里临时判断。已知坑：Retina 内置屏物理分辨率≠逻辑分辨率，判定主屏必须解析 system_profiler 主屏块的逻辑宽（UI Looks like，或 Retina 物理宽÷2），禁止用物理分辨率比大小、禁止依赖 Finder 自动化权限；双屏逻辑宽相同时判定失效，doctor 必须警告并提示菜单手动选屏。
- **widget 不跑 osascript**：Übersicht 进程没有 Finder 自动化权限，widget 内 osascript 会静默失败导致策略失效。主屏逻辑宽/屏数由 CLI 在 display 时算好写 `mainw.txt`/`screens.txt`，widget 只读文件。位置文件按逻辑宽命名（place-1512.txt），禁止物理宽。

- **通用性**：这是通用 Skill，不是针对某一台 Mac/显示器的定制。禁止硬编码任何具体机型、分辨率、屏宽、路径用户名；所有参数运行时探测（system_profiler/Finder 图标/文件），探测失败给通用默认值并在 doctor 里报明。新增功能先想「换一台 Mac、单屏、不同分辨率还成立吗」。
