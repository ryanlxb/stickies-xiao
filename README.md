# stickies-xiao · v2.5

![platform](https://img.shields.io/badge/platform-macOS%2012%2B-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)
![version](https://img.shields.io/badge/version-2.5-blue)
![deps](https://img.shields.io/badge/dependencies-%C3%9Cbersicht%20%2B%20Python3-orange)

通用 Mac 桌面任务卡系统：**一任务一卡**贴在桌面背景层（Übersicht widget），按优先级分组、组内按重要/紧急排序、卡状态（未开始/进行中/暂停/阻塞）、子任务与描述分层展示；**点卡片弹窗编辑标题/描述/子任务**（保存同步变更记录与归档），**弹窗内可添加评论，评论与自动记录的状态变更合并在卡片详情的时间线里展示**（卡面与列表保持简洁）；**完成即记录完成时间、写入月度 markdown 归档并从板上消失**；另有按月 `history` 变更记录与 `review` 区间回顾；支持中英文切换；**两种布局按需切换——泳道（默认）与旧版晾衣架，共用同一份任务数据**。数据是本机 JSON + markdown，CLI 读写，widget 只读 `stickies board` 输出，不依赖 Apple Stickies、不依赖 MCP。

## 痛点

- 任务记在 App 里要打开才看得见；贴桌面便签又挡窗口、抢焦点
- Apple Stickies 没有官方 API/CLI，自动化只能模拟按键或装来路不明的大而全 MCP
- 便签易贴难清：一周后满屏同等紧急，视觉提醒失效；想回头看「某天/某月做了什么」没有记录
- 双屏时便签要么两屏都挂，要么压住桌面文件夹

本项目：卡片挂桌面**背景层**（不挡窗口）、`cards.json` 即数据源、**完成即归档下架**、**月度归档 + 变更记录**、**默认只挂扩展屏并自动避开桌面图标**。

## 功能

- **一任务一卡**：标题、描述、DDL（可空）、状态（未开始/进行中/暂停/阻塞）、子任务（各自标题/描述/勾选/完成时间）、创建时间、完成时间
- **五级颜色 = 优先级**（红 > 橙 > 黄 > 粉 > 蓝）：
  - P0 红 紧急且重要（≤3）· P1 橙 次优先（≤5）· P2 黄 本周重要（≤7）· P3 粉 不急/以后（≤7）· P4 蓝 常规（≤7）
  - 辅助色：红底白字 DDL 警示（今天/逾期）、绿=完成时间标记、灰=空列；状态徽标为白底胶囊（进行中蓝/暂停琥珀/阻塞红/未开始灰），不改卡底色
- **卡片状态（与优先级正交）**：`todo` 未开始 / `doing` 进行中 / `paused` 暂停（可写原因）/ `blocked` 阻塞（等谁等什么）；终态 `done` 已完成 / `canceled` 已取消（归档但不计完成，可 `undo`）；顶栏按键筛选
- **详情弹窗**：点卡片/描述/状态徽标/子任务打开磨砂弹窗，编辑标题、状态、优先级、DDL、描述、子任务（勾选/改标题描述/增删），`保存修改` / `标记完成` / `取消任务…`；一次保存一条 history 事件；内容超高时弹窗内滚动，底部按钮吸底
- **评论与状态变更时间线**：详情弹窗内添加评论（作者 / 发布时间 / 正文，只归属当前这张卡）；卡片状态一更新就自动记一条状态变更（操作人 / 时间 / `未开始 → 进行中`），无需手写；两类记录在同一条时间线里按新 → 旧合并展示，无记录显示「暂无评论或状态变更」；**卡面、看板和 `list` 不显示评论或时间线，只显示当前状态**
- **两种布局模式**（顶栏「泳道 ｜ 晾衣架」一键切换，默认泳道）：
  - **泳道**：横向五列磨砂托盘 `P0 → P1 → P2 → P3 → P4`
  - **晾衣架**：旧版（v1.x）的形态——一条晾衣绳，每个优先级一张带图钉、略微倾斜的彩色便签挂在绳上，从左到右 `P0 → P4`，没有卡片的优先级不挂
  - 两种模式**共用同一份任务数据**：分组、排序、卡片样式和所有操作（点击 / 勾选 / 拖拽 / 新增）完全一致，切换只改变桌面上的摆放方式，不会新增、删除或改动任何任务
- **隐藏 / 显示任务板**：顶栏左侧「隐藏任务板」一键收起，顶栏原地收成一颗「显示任务板」胶囊（就在刚点的按钮位置上，再点一下恢复），临时让出桌面上的文件夹和文件；纯界面状态，不改任务数据、不改显示策略；收起期间不再每秒刷新，用命令行加的卡片在恢复显示时立刻读取
- **排序与换组（两种布局通用）**：组内自上而下按重要/紧急排序（↑↓ / `move`，新卡插组顶）；拖拽卡片到其它列 / 便签即换优先级（`relocate`）；顶栏显示状态筛选、布局切换、今日/本周完成数、中英切换、隐藏任务板
- **子任务排版**：缩进 + 左侧色条 + 更小字号（标题 15.5px → 子任务 12.5px → 子任务描述 11.5px），可各自勾选并记完成时间；卡面显示进度 `✓ 2/4`
- **完成/取消即下板**：写完成/取消时间、归档到 `archive/YYYY-MM.md`、卡片消失；`undo` 可撤回重新上板（恢复原状态）
- **月度归档**：按结束月分文件，条目含状态、创建/完成/取消时间、描述、DDL、子任务、评论；文件头自动汇总（完成/取消数、优先级分布、平均周期）；跨月卡记入结束月，查创建月时在「跨月段」可见；归档卡可编辑并同步重写
- **变更记录**：`history/YYYY-MM.md` 按天记录创建 / 状态 / 换泳道 / 调序 / 编辑 / 子任务 / 添加评论 / 完成 / 取消 / 撤回 / 删除，`stickies history [YYYY-MM-DD|YYYY-MM]` 查询
- **回顾**：`stickies review [YYYY|YYYY-MM|YYYY-MM-DD] [--days N]` 输出完成数/取消数/新增数、优先级分布、平均完成周期、每日分布与清单，适合周期复盘
- **中英文模式**：`stickies lang [auto|zh|en]` 或顶栏按钮切换；widget 与 CLI（含帮助/错误/review）全量双语，卡片内容不翻译
- **录入模板**：`stickies template [--json]` 给出 agent 问询清单 / 可填 JSON 骨架——通过 Skill/agent 加卡先问齐优先级/标题/描述/状态/DDL/子任务；手动 widget 表单自带字段，不套模板
- **显示策略**：external（默认）/both/main/off；`place auto` 按图标坐标找空地、每屏独立位置；`doctor` 自检
- **macOS 磨砂视觉**：小组件式磨砂托盘 + 浅色渐变便签卡 + 左侧优先级色条 + 圆形勾选框 + 胶囊徽标 + 磨砂详情弹窗

## 默认开启什么

| 项 | 默认 | 怎么改 |
|---|---|---|
| 显示策略 | external：≥2 块屏只挂扩展屏 | `stickies display both\|main\|off` |
| 布局模式 | 泳道（swimlane） | 顶栏「泳道 ｜ 晾衣架」，或 `stickies layout swimlane\|clothesline` |
| 位置 | 左上角，`place auto` 后按图标空地 | `stickies place auto\|left\|right` |
| 刷新 | 1 秒 | widget 内 `refreshFrequency`；隐藏任务板期间暂停 |
| 完成行为 | 记完成时间 + 写归档 + 下板 | `stickies undo <id>` 撤回 |
| 开机常驻 | 需手动勾 Übersicht Launch at login | Preferences 里勾选 |
| 数据目录 | `~/Documents/stickies-xiao/` | 环境变量 `STICKIES_DIR` |
| 评论作者 / 状态操作人 | 系统登录名 | 单次 `--author "名字"`；长期：`config.json` 的 `author` 或环境变量 `STICKIES_AUTHOR` |
| 任务板是否显示 | 显示 | 顶栏「隐藏任务板」/「显示任务板」临时收起与恢复；长期不显示用 `stickies display off` |

## 怎么用起来（5 分钟）

### 1. 装 Übersicht（唯一的外部 App 依赖）

到 https://tracesof.net/uebersicht/ 下载，拖进「应用程序」并打开（免费开源，GPL-3.0）。

> [!IMPORTANT]
> 在它的 Preferences 里勾上这两项：
- **Launch Übersicht when I login**（开机常驻）
- 菜单栏图标 → **Enable interaction**（允许点击/拖拽卡片；不开也能用 CLI 增删改）

### 2. 拉仓库，装 CLI 软链、widget 和数据

```bash
git clone https://github.com/ryanlxb/stickies-xiao.git
cd stickies-xiao/skills/desktop-stickies
chmod +x scripts/stickies
ln -sf "$PWD/scripts/stickies" ~/.local/bin/stickies   # widget 通过它读写卡片
./scripts/stickies init                                # 建数据目录与 cards.json
cp -R assets/Stickies.widget ~/Library/Application\ Support/Übersicht/widgets/
```

> [!NOTE]
> `init` 不覆盖已有数据；`assets/notes-example/cards-example.json` 是示例数据结构。

### 3. 设显示策略与位置

```bash
stickies display external   # 默认：≥2 块屏只挂扩展屏，单屏正常挂
stickies place auto         # 识别桌面图标分布，把任务板放到空地
stickies doctor             # 自检：屏幕/主屏逻辑分辨率/策略/位置/运行状态/卡片/归档
```

### 4. 开始记卡

```bash
stickies add p0 "交付权限 review 结论" --desc "先整理清单发对方确认" --ddl 2026-12-31 --sub "整理清单 | 对照 RBAC 角色" --sub "发对方确认"
stickies list
```

## 日常使用

**点击 / 拖拽**（widget 调用 CLI，记录到归档/变更记录）：
- 点卡片空白/标题/描述/状态徽标/子任务：打开详情弹窗，编辑后点「保存修改」；也可直接「标记完成」「取消任务…」
- 点描述：打开弹窗并自动聚焦描述框；有未保存修改时关闭会提示
- 弹窗内评论框：写完点「发表评论」或按 ⌘/Ctrl+Enter，评论立即出现在下方时间线最上面（弹窗不关闭）；写了没发表就点「保存修改」，评论会随保存一并提交
- 弹窗内时间线：评论与状态变更记录合并展示、最新的在最上面；改完状态保存后重新打开，能看到自动生成的「未开始 → 进行中」记录
- 点卡片左侧圆勾选框：完成 → 记录完成时间、写入归档、卡片下架
- 点子任务圆点：切换子任务完成并记时间（弹窗内取消勾选/改标题描述/增删在保存时写入）
- 悬停卡片右上角：↑/↓ 调组内顺序、✎ 编辑详情、× 删除（备份到 `.trash`）
- 拖动卡片到其它列 / 便签：换优先级，落到目标组顶部并写入 history
- 顶栏：隐藏任务板（最左侧）、状态筛选（全部/未开始/进行中/暂停/阻塞）、布局切换（泳道 ｜ 晾衣架，当前模式高亮）、今日/本周完成数、EN/中文切换
- 顶栏「隐藏任务板」：任务板挡住桌面上的文件夹 / 文件时点一下，整块任务板立刻收起，顶栏原地变成一颗「显示任务板」胶囊（就在刚点的位置上），再点一下立刻恢复。筛选条件、没提交的新增表单都会保留；隐藏期间不刷新、不改任何数据
- 「＋ 新增任务」（泳道在列底，晾衣架在便签底部）：表单填标题 / 优先级 P0–P4 / DDL / 描述 / 子任务（每行 `标题 | 描述`）

**命令**（`~/.local/bin/stickies` 或 `skills/desktop-stickies/scripts/stickies`）：

```bash
stickies list | show <id>
stickies add p4 "新任务" --desc "描述" --ddl 2026-12-31 --sub "子任务 | 描述" --status doing
stickies status <id> todo|doing|paused|blocked [--note "等谁/what"]
stickies done <id> | cancel <id> [--reason "..."] | toggle <id> | undo <id>
stickies edit <id> --title/--desc/--ddl/--priority/--status/--status-note
stickies comment <id> "评论正文" [--author "名字"]   # 添加评论（只在卡片详情时间线显示；状态变更自动记录，无需手写）
stickies move <id> up|down|top|bottom
stickies relocate <id> p2          # 换泳道（拖拽同款）
stickies sub-toggle <id> 1 | sub-edit <id> 1 --title/--desc | sub-remove <id> 1
stickies review 2026-12            # 区间回顾；也支持 YYYY / YYYY-MM-DD / --days 7
stickies archive 2026-12           # 月度归档（含跨月段）
stickies archive --list
stickies find 关键词               # 跨归档 + 在板卡 + 变更记录
stickies history                   # 今天；可传 YYYY-MM-DD / YYYY-MM
stickies lang [auto|zh|en]         # 中英文切换
stickies layout [swimlane|clothesline]   # 布局模式：泳道（默认）| 晾衣架；不带参数只查看
stickies template [--json]         # 新增卡片录入模板（agent 问询清单 / JSON 骨架）
stickies remove <id> [--purge]
stickies board | display external|both|main|off | place auto|left|right
stickies refresh | doctor
```

**数据文件**：`~/Documents/stickies-xiao/`

| 文件 | 内容 |
|---|---|
| `cards.json` | 在板卡（只放活跃卡；完成/取消即移出）；每张卡的 `timeline` 存评论与状态变更记录 |
| `archive/YYYY-MM.md` | 月度归档（按结束月；人可读 markdown + 条目内嵌 JSON + 文件头汇总） |
| `history/YYYY-MM.md` | 变更记录（按天分节；月文件） |
| `config.json` | 配置（`lang: auto|zh|en`；`layout: swimlane|clothesline` 布局模式；可选 `author`：评论作者 / 操作人显示名） |
| `.trash/` | 删除/迁移备份，可恢复 |
| `display.txt` / `mainw.txt` / `screens.txt` / `place*.txt` | 显示策略与位置 |

## 两种布局：泳道与晾衣架

任务卡有两种摆放方式，按需切换，**数据始终是同一份 `cards.json`**。

| | 泳道（默认） | 晾衣架 |
|---|---|---|
| 取值 | `swimlane` | `clothesline` |
| 样子 | 横向五列磨砂托盘，`P0 → P1 → P2 → P3 → P4` | 一条晾衣绳，每个优先级一张带图钉、略微倾斜的彩色便签挂在绳上，`P0 → P4` 从左到右 |
| 没有卡片的优先级 | 显示空列占位「暂无任务」 | 不挂便签 |
| 新增入口 | 每列底部「＋ 新增任务」 | 每张便签底部「＋ 新增任务」；点开后表单作为一张新的空白便签挂在绳尾。一张便签都没有时（空板 / 筛选后无结果）挂一张空白便签保住入口 |
| 相同点 | 分组（按优先级）、组内排序（重要/紧急）、卡片内容与状态徽标、点击开弹窗、勾选完成、子任务勾选、↑/↓ 调序、× 删除、拖拽换优先级、状态筛选、列上限（P0 ≤ 3 / P1 ≤ 5 / 其余 ≤ 7）、顶栏 | 同左 |

- **默认**：没有指定过布局时（新安装、旧的 `config.json`）一律是泳道。
- **界面切换路径**：桌面任务板顶栏右侧 →「泳道 ｜ 晾衣架」→ 点另一个模式；当前模式高亮，悬停提示「当前布局」或「切换布局」。点击后约 0.2 秒内生效；用命令行切换则在 1 秒内（下一次刷新）生效。
- **切换做了什么**：只把模式写进 `config.json` 的 `layout`。不新增、删除、复制或修改任何任务记录，也不写变更记录；归档、`history`、`review` 以及所有卡片命令的输出都与布局无关。
- **晾衣架的来源**：晾衣绳、图钉、略微倾斜的便签、按优先级从左到右、空槽位不挂、组内自上而下为执行顺序，这些沿用仓库历史里 v1.x 晾衣架的实现与文档。旧版只有 P0 / P1 / P2 三个槽位，所以 P3 / P4 的倾斜角、便签很高时收小倾斜角、空板保留新增入口，是为适配现在的卡片模型补充的，不属于旧版规则。

**通过 Skill / 命令行切换**（让 agent 切换时，它执行的也是这两条命令）：

```bash
# 晾衣架模式
stickies layout clothesline          # 之后加卡、改状态、完成等命令与泳道下完全一样，例如：
stickies add p1 "回复客户邮件" --desc "先确认报价单已附上"

# 泳道模式（默认）
stickies layout swimlane
stickies add p1 "回复客户邮件" --desc "先确认报价单已附上"

stickies layout                      # 不带参数：只查看当前模式，不修改
stickies doctor                      # 自检里也会报告当前布局模式
```

- 没有指定模式：按泳道显示，agent 不会主动改动布局。
- 传入不支持的值（例如 `stickies layout rack`）：命令报错并列出可用选项 `swimlane（泳道）/ clothesline（晾衣架）`，退出码 1，配置和任务数据保持不变。
- 环境变量 `STICKIES_LAYOUT=swimlane|clothesline` 可以临时覆盖 `config.json` 里的设置。

## 依赖与外部包关系

| 依赖 | 关系 | 说明 |
|---|---|---|
| **Übersicht**（外部 App，GPL-3.0） | 必需，显示层 | 把 widget 画在桌面背景层、转发点击/拖拽；每秒执行 `stickies board` 取 JSON。无它不显示，数据文件不受影响 |
| Python 3 | 必需，系统自带 | `scripts/stickies` CLI：卡片读写、归档、变更记录、显示/位置探测与 doctor |
| macOS 系统工具 | 必需，系统自带 | `system_profiler`（探测屏幕）、`osascript`（读桌面图标坐标、设显示范围）、`base64`（widget 新增表单 / 弹窗保存 / 发表评论） |
| Apple Stickies / mac-stickies-mcp 等 MCP | **不依赖** | 不用 Apple Stickies，不装 MCP；数据全部在本机文件 |
| 网络 | 不需要 | widget 与 CLI 均无网络请求 |

数据流一句话：**`cards.json` 是在板唯一数据源** → widget 每秒读 `stickies board` JSON（含 `lang`/`layout`/`stats`）按当前布局画卡片 → 悬停按钮/弹窗编辑/拖拽改卡片并写归档与 history，命令一结束就重读一次、立刻上墙；命令行的改动在下一次刷新时上墙 → 归档 + history 供 `archive` / `find` / `review` 查阅。

资源占用：空闲时每秒一次 `stickies board`（一个 bash + 一个 Python 进程，约 0.06 秒），Übersicht 各进程合计平均约占单核 0.5% 的 CPU；桌面不变时不重绘。隐藏任务板期间连这一次读取也暂停。

## 显示规则（通用，运行时探测）

- **默认扩展屏**：`display external` 时 ≥2 块屏只在扩展屏展示，单屏正常展示；`both/main/off` 可切换
- **不覆盖桌面图标**：`place auto` 读 Finder 桌面图标坐标，在每块屏上找不与图标重叠的空地（泳道五列与晾衣架五个便签都约 1500×420）；每块屏位置独立（`place-<逻辑宽>.txt`）
- **临时让出桌面**：任务板挡住了文件夹 / 文件时点顶栏最左侧的「隐藏任务板」，任务板立刻收起，顶栏原地变成一颗「显示任务板」胶囊，再点一下恢复；这是临时的界面状态，不改显示策略，Übersicht 重启后恢复显示。需要长期不显示才用 `stickies display off`，之后用 `stickies display external` 等命令恢复
- **窄屏整排显示**：屏幕不够宽（如只有 约 1500px 级窄屏）时，泳道的列和晾衣架的便签按可用宽度自动收窄，整排都显示在屏幕内；扩展屏上保持原尺寸
- **换屏幕后要刷新**：屏幕数是执行 `stickies display` 时记下的。拔掉或接上扩展屏后，重新执行一次 `stickies display external`（或你原先设置的显示范围），否则任务板可能不显示，或在两块屏上都显示
- **判定靠逻辑分辨率**：主屏逻辑宽高解析 system_profiler 主屏块（`UI Looks like`，或 Retina 物理宽高÷2），禁止物理分辨率比大小；探测失败兜底 1440×900
- 检查逻辑全部在脚本里，`stickies doctor` 自检并报告异常（如双屏逻辑宽相同导致判定失效）
- 细节与踩坑见 `skills/desktop-stickies/references/display-rules.md`

## 仓库结构

| 路径 | 内容 |
|---|---|
| `skills/desktop-stickies/` | 标准 Skill 包：SKILL.md + scripts/ + assets/ + references/，可单独安装 |
| `skills/desktop-stickies/scripts/stickies` | CLI（Python）：卡片/状态/评论与状态变更记录/归档/变更记录/回顾/双语/布局模式/显示位置/doctor/board |
| `skills/desktop-stickies/assets/Stickies.widget/` | Übersicht 背景层任务板 widget（泳道 / 晾衣架两种布局） |
| `skills/desktop-stickies/assets/notes-example/cards-example.json` | cards.json 示例 |
| `skills/desktop-stickies/references/` | display-rules.md、evals.md |
| `CHANGELOG.md` | 版本记录 |

## 安全原则

- 敏感信息（密码、Token、密钥、客户信息）永不上卡——卡片贴在屏幕上，投屏截图都看得见；归档与 history 同样本机明文
- 删除走 `.trash` 可恢复；已完成卡先 `undo` 再删除，归档按规则保留
- 桌面卡是视觉提醒不是定时提醒：到点通知交给提醒事项/日历
