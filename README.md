# stickies-xiao

桌面背景层任务便签：三张便签（黄 P0 今日必做 / 粉 P1 等待阻塞 / 蓝 P2 本周项目）像晾衣架上的衣服一样挂在桌面背景层，不挡窗口、不抢焦点；增删改走命令或直接点击，1 秒刷新。

这是一个**通用 Skill + 脚本**，不针对任何具体机型/显示器：屏幕数量、主屏逻辑分辨率、桌面图标分布全部运行时探测。

## 怎么用起来（5 分钟）

### 1. 装 Übersicht（唯一的外部依赖）

到 https://tracesof.net/uebersicht/ 下载，拖进「应用程序」并打开。它是免费开源（GPL-3.0）的桌面 widget 引擎，负责把便签画在背景层。

在它的 Preferences 里勾上：
- **Launch Übersicht when I login**（开机常驻）
- **Enable interaction**（允许点击便签）

### 2. 拉本仓库，装 widget 和数据

```bash
git clone https://github.com/ryanlxb/stickies-xiao.git
cd stickies-xiao/background
chmod +x stickies
./stickies init
cp -R XiaobingStickies.widget ~/Library/Application\ Support/Übersicht/widgets/
```

`init` 会在 `~/Documents/stickies-xiao/` 建三张示例便签（p0/p1/p2.txt）并写入默认显示策略。

### 3. 设显示策略与位置

```bash
./stickies display external   # 默认：≥2 块屏只挂扩展屏，单屏正常挂
./stickies place auto         # 识别桌面图标分布，把便签放到空地
./stickies doctor             # 自检：屏幕/主屏逻辑宽/策略/位置/运行状态
```

### 4. 点击交互（可选）

点便签勾选/删除/新增需要辅助功能权限：系统设置 → 隐私与安全性 → 辅助功能，点 + 添加 Übersicht 并打开开关。不给权限也能用，只是增删改走命令。

## 日常使用

**点击**（需第 4 步权限）：
- 点任务行：勾选/取消完成
- 悬停行尾 ×：删除该行
- 点「＋ 新增」：弹出编辑卡片，填标题、选优先级（决定挂哪张便签）、标记色、子任务（每行一条）
- 点便签标题：用文本编辑打开改全文
- 「清已完成」：一键清掉已勾选行

**命令**（`background/` 目录下，或给它加个 alias）：

```bash
./stickies list                     # 看三张现状
./stickies add p0 "新任务"           # 加一条
./stickies done p0 2                 # 勾掉第 2 行（标题算第 1 行）
./stickies toggle p0 2               # 勾选/取消互换
./stickies remove-line p0 3          # 删第 3 行
./stickies delete p1                 # 摘下整张（进 .trash 可恢复）
printf '今日 Top 3\n☐ 任务一\n' | ./stickies set p0   # 整张重写
./stickies display both|main|off    # 双屏都挂 / 仅主屏 / 隐藏
./stickies place auto|left|right    # 自动找空地 / 手动指定
./stickies doctor                   # 自检
```

**直接改文件**：便签就是 `~/Documents/stickies-xiao/{p0,p1,p2}.txt`，第一行标题，之后每行一条 `☐ 任务`，子任务缩进两格。改完 1 秒内上墙。空文件 = 这张不挂。

## 依赖与外部包关系

| 依赖 | 关系 | 说明 |
|---|---|---|
| **Übersicht**（外部 App，GPL-3.0） | 必需，显示层 | 只负责把 widget 画在桌面背景层、转发点击。它读 widget 目录里的 `XiaobingStickies.widget/index.jsx`，每秒执行一次其中的只读命令拿数据。无它便签不显示，但数据文件不受影响 |
| macOS 系统工具 | 必需，系统自带 | `bash`/`awk`/`grep`（CLI 与 widget 读写文件）、`system_profiler`（探测屏幕）、`osascript`（CLI 读桌面图标坐标、设显示范围）。不需要 Homebrew、不需要 Node/Python 包（CLI 里一小段 python3 是系统自带的） |
| Apple Stickies（便笺 App） | **不依赖** | 调研结论：它无官方 API/CLI/AppleScript，文件导入实测生成空白便签。本项目最终不用它，调研与审计记录在 `docs/`，验证包在 `verify/` |
| mac-stickies-mcp 等 MCP | **不依赖** | 审计过（`docs/mcp-audit.md`），结论是不装：简体中文菜单不兼容、辅助功能权限面大。本项目用 txt 文件 + CLI 替代 MCP，操作全部包裹在 Skill 的 script 里 |
| 网络 | 不需要 | widget 与 CLI 均无网络请求；数据只在本机 txt 文件 |

数据流一句话：**txt 文件是唯一数据源** → widget 每秒读文件画便签 → 点击/命令改文件 → 下一秒上墙。删掉 Übersicht 或 widget，任务数据还在 txt 里。

## 显示规则（通用，运行时探测）

- **默认扩展屏**：`display external` 时检测到 ≥2 块屏只在扩展屏展示，单屏正常展示；`both/main/off` 可切换
- **不覆盖桌面图标**：`place auto` 读 Finder 桌面图标坐标，在每块屏上找不与图标重叠的空地；每块屏位置独立（按逻辑宽存 `place-<逻辑宽>.txt`）
- **判定靠逻辑分辨率**：主屏逻辑宽解析 system_profiler 主屏块（UI Looks like，或 Retina 物理宽÷2），禁止物理分辨率比大小、禁止依赖 Finder 自动化权限
- 检查逻辑全部在脚本里，`./stickies doctor` 自检并报告异常（如双屏逻辑宽相同导致判定失效）

## 仓库结构

| 路径 | 内容 |
|---|---|
| `background/` | 背景层便签本体：widget、CLI、示例便签、安装说明 |
| `skill/SKILL.md` | Skill 规矩：固定槽位、标题/内容/优先级预算、显示与操作规则、通用性要求 |
| `docs/research.md` | Apple Stickies 调用方式与提醒实践调研 |
| `docs/mcp-audit.md` | mac-stickies-mcp v1.0.0 静态审计（未安装未运行） |
| `verify/` | Stickies App 增删改验证包（导入创建实测空白，该路线已放弃） |

## 安全原则

- 敏感信息（密码、Token、密钥、客户信息）永不上便签——便签贴在屏幕上，投屏截图都看得见
- 删除整张进 `.trash/` 可恢复；删行/清已完成即时生效，操作前看清
- 辅助功能权限只给 Übersicht 本体；不装来路不明的 MCP/CLI
- 便签是视觉提醒不是定时提醒：到点通知交给提醒事项/日历
