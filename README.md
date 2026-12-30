# stickies-xiao · v1.0

![platform](https://img.shields.io/badge/platform-macOS%2012%2B-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)
![version](https://img.shields.io/badge/version-1.0-blue)
![deps](https://img.shields.io/badge/dependencies-%C3%9Cbersicht%20only-orange)

![桌面效果](assets/desktop.png)

*Demo 数据效果图：三张便签挂在桌面背景层晾衣绳上，默认只挂扩展屏并自动避开桌面图标。*

## 痛点

- 任务记在 App 里要打开才看得见；贴桌面便签又挡窗口、抢焦点，点一下墙纸就「消失」
- Apple Stickies 没有官方 API/CLI，自动化只能模拟按键或装来路不明的大而全 MCP，权限面大、简体中文还不兼容
- 双屏时便签要么两屏都挂刷存在感，要么压住桌面文件夹；换台机器/分辨率又要重调位置
- 便签易贴难清：一周后满屏同等紧急，视觉提醒失效

本项目：便签挂桌面**背景层**（不挡窗口）、**txt 文件即数据源**（命令/点击/agent 都能改）、**默认只挂扩展屏并自动避开桌面图标**、固定三槽位 + 完成即清防堆积。

## 功能

- 三槽位便签：黄 P0 今日必做 / 粉 P1 等待阻塞 / 蓝 P2 本周项目，空槽位自动不挂
- 点击交互：整行勾选、行尾删除、新增编辑卡片（标题/优先级/标记色/子任务）、清已完成、点标题编辑全文
- 命令行：init/list/show/set/add/done/toggle/remove-line/delete/display/place/doctor/refresh
- 显示策略：external（默认）/both/main/off；place auto 按图标坐标找空地、每屏独立位置
- 自检：doctor 报告屏幕、主屏逻辑宽、策略、位置、运行状态与判定失效警告
- 通用性：机型/分辨率/屏宽运行时探测，无硬编码；单屏/双屏、不同分辨率均可

## 默认开启什么

| 项 | 默认 | 怎么改 |
|---|---|---|
| 显示策略 | external：≥2 块屏只挂扩展屏 | `./stickies display both\|main\|off` |
| 位置 | 左上角，`place auto` 后按图标空地 | `./stickies place auto\|left\|right` |
| 刷新 | 1 秒 | widget 内 refreshFrequency |
| 点击交互 | 需手动开（Übersicht Enable interaction + 辅助功能权限） | 不开则命令增删改 |
| 开机常驻 | 需手动勾 Übersicht Launch at login | Preferences 里勾选 |
| 数据目录 | `~/Documents/stickies-xiao/` | 环境变量 `STICKIES_DIR` |

桌面背景层任务便签：三张便签（黄 P0 今日必做 / 粉 P1 等待阻塞 / 蓝 P2 本周项目）像晾衣架上的衣服一样挂在桌面背景层，不挡窗口、不抢焦点；增删改走命令或直接点击，1 秒刷新。

这是一个**通用 Skill + 脚本**，不针对任何具体机型/显示器：屏幕数量、主屏逻辑分辨率、桌面图标分布全部运行时探测。

## 怎么用起来（5 分钟）

### 1. 装 Übersicht（**唯一的外部依赖**）

到 https://tracesof.net/uebersicht/ 下载，拖进「应用程序」并打开。它是免费开源（GPL-3.0）的桌面 widget 引擎，负责把便签画在背景层。

> [!IMPORTANT]
> 在它的 Preferences 里勾上这两项，缺一不可：
- **Launch Übersicht when I login**（开机常驻）
- **Enable interaction**（允许点击便签）

### 2. 拉本仓库，装 widget 和数据

> [!NOTE]
> `init` 只建数据文件不覆盖已有内容；widget 拷贝到 Übersicht 的 widgets 目录后自动生效，无需重启。

```bash
git clone https://github.com/ryanlxb/stickies-xiao.git
cd stickies-xiao/skills/desktop-stickies/scripts
chmod +x stickies
./stickies init
cp -R ../assets/Stickies.widget ~/Library/Application\ Support/Übersicht/widgets/
```

`init` 会在 `~/Documents/stickies-xiao/` 建三张示例便签（p0/p1/p2.txt）并写入默认显示策略。

### 3. 设显示策略与位置

> [!TIP]
> **顺序别变**：先 `display`（写判定文件）再 `place auto`（按屏算空地），最后 `doctor` 自检确认无警告。

```bash
./stickies display external   # 默认：≥2 块屏只挂扩展屏，单屏正常挂
./stickies place auto         # 识别桌面图标分布，把便签放到空地
./stickies doctor             # 自检：屏幕/主屏逻辑宽/策略/位置/运行状态
```

### 4. 点击交互（可选）

> [!WARNING]
> 辅助功能是系统级权限，只给 Übersicht 本体。不给也能用，增删改走命令，功能不缺。

点便签勾选/删除/新增需要辅助功能权限：系统设置 → 隐私与安全性 → 辅助功能，点 + 添加 Übersicht 并打开开关。不给权限也能用，只是增删改走命令。

## 日常使用

**点击**（需第 4 步权限）：
- 点任务行：勾选/取消完成
- 悬停行尾 ×：删除该行
- 点「＋ 新增」：弹出编辑卡片，填标题、选优先级（决定挂哪张便签）、标记色、子任务（每行一条）
- 点便签标题：用文本编辑打开改全文
- 「清已完成」：一键清掉已勾选行

**命令**（`skills/desktop-stickies/scripts/` 目录下，或给它加个 alias）：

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
| **Übersicht**（外部 App，GPL-3.0） | 必需，显示层 | 只负责把 widget 画在桌面背景层、转发点击。它读 widget 目录里的 `Stickies.widget/index.jsx`，每秒执行一次其中的只读命令拿数据。无它便签不显示，但数据文件不受影响 |
| macOS 系统工具 | 必需，系统自带 | `bash`/`awk`/`grep`（CLI 与 widget 读写文件）、`system_profiler`（探测屏幕）、`osascript`（CLI 读桌面图标坐标、设显示范围）。不需要 Homebrew、不需要 Node/Python 包（CLI 里一小段 python3 是系统自带的） |
| Apple Stickies（便笺 App） | **不依赖** | 调研结论：它无官方 API/CLI/AppleScript，文件导入实测生成空白便签。本项目最终不用它 |
| mac-stickies-mcp 等 MCP | **不依赖** | 审计过，结论是不装：简体中文菜单不兼容、辅助功能权限面大。本项目用 txt 文件 + CLI 替代 MCP，操作全部包裹在 Skill 的 script 里 |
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
| `skills/desktop-stickies/` | 标准 Skill 包：SKILL.md + scripts/ + assets/ + references/，可单独安装 |
| `skills/desktop-stickies/SKILL.md` | Skill 入口：触发、规矩、执行流程；细节在 references/ |

## 安全原则

- 敏感信息（密码、Token、密钥、客户信息）永不上便签——便签贴在屏幕上，投屏截图都看得见
- 删除整张进 `.trash/` 可恢复；删行/清已完成即时生效，操作前看清
- 辅助功能权限只给 Übersicht 本体；不装来路不明的 MCP/CLI
- 便签是视觉提醒不是定时提醒：到点通知交给提醒事项/日历
