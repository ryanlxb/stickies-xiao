---
name: desktop-stickies
description: 通用 Mac 桌面背景层任务卡系统，一任务一卡贴在桌面背景板上（泳道/晾衣架双布局，五级优先级，完成即归档）。用户要把任务贴到桌面、记卡、改状态、加评论、查归档/回顾、切换布局或隐藏任务板时必须使用。后端 cards.json + Übersicht widget + stickies CLI，不依赖 Apple Stickies/MCP。触发词：记张卡、贴便签、任务卡、桌面便签、Stickies、今日任务上屏、把这件事贴出来、整理桌面便签、取消任务、加个评论、查归档、回顾、晾衣架、泳道、隐藏任务板。
version: 2.5.0
platform: macOS 12+
dependencies:
  - Übersicht（免费开源桌面 widget 引擎，显示层）
  - Python 3（系统自带，CLI 数据读写/归档/变更记录）
  - macOS 系统工具（system_profiler/osascript，系统自带）
---

# Desktop Stickies · 桌面任务卡系统（v2.5）

## 定位

后端是手，Skill 是规矩。当前后端：`cards.json`（在板卡，卡内 `timeline` 存评论与状态变更记录）+ `archive/YYYY-MM.md`（月度归档）+ `history/YYYY-MM.md`（变更记录）+ Übersicht 背景层 widget + `stickies` CLI。贴什么、进哪列、什么颜色、怎么写、什么时候清、怎么归档由本 Skill 决定。

桌面卡只承载**眼前要看见的事**，不是任务库、不是知识库。装不下的内容回任务系统/笔记/项目文件。

## 提醒边界（先分清两种提醒）

桌面卡是**视觉提醒**，不是**定时提醒**：没有通知、没有重复、不同步 iPhone，只在露出桌面时可见。卡上的 DDL 徽标只是视觉警示，不会响铃。

- 适合上卡：今天要推进的事、等别人回复的事、本周项目下一步、临时参考（单号/命令/参数）、灵感暂存。靠「一直看得见」起作用。
- 不适合只上卡：某时某刻必须响的事（会议、缴费、截止提交）。这类必须同时进「提醒事项」或日历负责响铃，卡只作桌面镜像。
- 判断句：**便签负责不忘，提醒事项负责准时。** 只贴卡就宣称「已提醒」不合格。

失效模式是堆积：卡易贴难清，一周后满屏同等紧急，全部失效。对策就是下面的硬预算、优先级分级、完成即下板。

卡片字段、状态机、评论时间线、调色板与录入模板见 `references/card-model.md`，新增/改卡前必读。

## 布局模式（泳道 / 晾衣架，默认泳道）

任务卡有两种呈现方式，**共用同一份 `cards.json`**，按需切换：

| 模式 | 取值 | 样子 | 说明 |
|---|---|---|---|
| 泳道（默认） | `swimlane` | 横向五列磨砂托盘，`P0 → P1 → P2 → P3 → P4` 从左到右 | 未指定布局时一律用泳道 |
| 晾衣架 | `clothesline` | 一条晾衣绳，每个优先级一张带图钉、略微倾斜的彩色便签挂在绳上，从左到右 `P0 → P4`；卡片在便签里自上而下排列 | 形态沿用 v1.x 的晾衣架 |

- **只改呈现，不改数据**：切换布局不新增、删除、复制或修改任何任务记录，也不写变更记录；模式只是 `config.json` 里的一个查看偏好。归档、变更记录、CLI 的 `list` / `show` / `review` 等输出与布局无关。
- **两种模式的分组、排序、卡片和操作完全一致**：都按优先级分组（`P0 → P4` 从左到右）；组内自上而下 = 重要+紧急程度降序，越靠上越先做；卡片长得一样，点击开弹窗、勾选完成、子任务勾选、↑/↓ 调序、× 删除、拖拽换优先级都照常可用；状态筛选、完成数、语言切换在同一套顶栏里。
- **怎么切换**：widget 顶栏右侧的「泳道 ｜ 晾衣架」分段按钮（当前模式高亮，悬停有「当前布局 / 切换布局」提示），或命令 `stickies layout clothesline` / `stickies layout swimlane`。两种方式等效：顶栏点击后约 0.2 秒内生效，命令行切换后 1 秒内（下一次轮询）生效。
- **泳道模式**：五个列托盘从左到右排列；空列显示「暂无任务」占位，列底始终有「＋ 新增任务」。
- **窄屏自适应**：屏幕不够宽、放不下原尺寸的一整排时（例如只有 约 1500px 级窄屏），每列 / 每张便签按可用宽度自动收窄，保证整排都显示在屏幕内；扩展屏等宽屏保持 292px 的原尺寸。
- **晾衣架模式**（旧版规则的沿用与补充，改这块前先看本条）：
  - **一张便签 = 一个优先级**，从左到右 `P0 → P1 → P2 → P3 → P4`，便签标签写 `P0 紧急重要` 并显示张数；**没有卡片的优先级不挂便签**（旧版「空槽位不挂」）。
  - 便签用图钉挂在晾衣绳上并略微倾斜：P0 / P1 / P2 的倾斜角沿用 v1.1（-1.6° / 1.2° / -0.8°）；P3 / P4 旧版没有，按同样方式交替取值（1.1° / -1.2°）。便签很高时自动收小角度（底端横移不超过 8px），避免相邻便签叠在一起——旧版便签只有几行高，没有这种情况。
  - 每张便签底部有「＋ 新增任务」；点开后新增表单作为一张新的空白便签挂在绳尾，可在表单里改选优先级（默认取点开的那张便签的优先级）。一张便签都没有时（空板或筛选后无结果）挂一张空白便签保住新增入口，此时表单默认优先级为 P2。
  - 把卡片拖到另一张便签上即换优先级（`relocate`），和泳道里拖到另一列相同；源便签空了就不再挂。

## 隐藏 / 显示任务板（临时让出桌面）

任务板盖住了桌面上的文件夹 / 文件时，不用挪位置、不用改显示策略，点一下顶栏最左侧的「隐藏任务板」即可。

- **收起后的样子**：卡片、列 / 便签和顶栏的内容全部不渲染，顶栏原地收成一颗磨砂胶囊「显示任务板」，位置与「隐藏任务板」按钮重合——点了隐藏之后鼠标不用移动就能点回来，再点一下立刻恢复。两种布局、中英文界面、窄屏下都一样可用。
- **两个按钮都放在顶栏左侧**（任务板的左上角）：这是任务板的锚点，一定在屏幕内；桌面图标通常靠右，放在右侧会在收起后继续挡住用户要点的文件夹。
- **只是界面状态，不碰数据**：隐藏 / 显示不写任何文件、不新增 / 修改任务、不写变更记录；筛选条件和没提交的新增表单原样保留。Übersicht 重启或 widget 重新加载后默认恢复显示。
- **隐藏期间不刷新**：收起后不再每秒读取任务板（不起进程）；用 CLI 或 agent 在这段时间里加的卡、改的状态，点「显示任务板」时立刻读取并显示。
- **与 `stickies display off` 的区别**：顶栏按钮是临时收起（只改界面）；`display off` 是显示策略（让 Übersicht 整体隐藏 widget，要用 `stickies display external` 等命令才能改回）。用户只是嫌挡住桌面时，指引用户点「隐藏任务板」，不要替用户改 `display` 策略。

## 布局共用规则（排序、换组、卡片内容）

- **垂直排序**：同一组内自上而下 = 重要+紧急程度降序，越靠上越先做；新卡默认插到组顶；用 `stickies move <id> up|down|top|bottom` 或卡片悬停的 ↑/↓ 调序。
- **拖拽换组**：widget 中卡片可直接拖到另一个优先级的列 / 便签上，松手即调用 `stickies relocate <id> <p0-p4>`，卡片落到目标组顶部并写入变更记录（history 里记作「泳道变更」，两种布局下都叫这个名字）。
- **完成即消失**：卡片勾选完成后立即下板（不展示已完成卡）、写入归档（含完成时间）；取消同样下板进归档。板上只留未完成的任务。
- **卡内自上而下固定顺序**：
  1. 完成勾选框 + 标题；
  2. 徽标行：状态徽标 + 有 DDL 必须显示醒目 DDL 徽标（今天/逾期红底白字；无 DDL 不显示、不占位）+ 有子任务显示进度 `✓ 已完成/总数`；
  3. 暂停/阻塞原因（如有，在徽标行下方小字）；
  4. 任务描述（如有，12.5px 次级正文，可点击弹窗编辑）；
  5. 子任务区（如有，可点击/勾选）；
  6. 底部元信息：`创建 YYYY-MM-DD HH:MM`。
- **顶端工具栏**：隐藏任务板（最左侧）、状态筛选（全部/未开始/进行中/暂停/阻塞 + 计数）、布局切换（泳道 ｜ 晾衣架）、今日/本周完成数、中英切换按钮；磨砂胶囊条，两种布局共用，放在卡片区之上。
- **详情弹窗（点击卡片）**：点击卡片空白/标题/描述/状态徽标/子任务（不含勾选框、按钮、拖拽）打开磨砂弹窗，可改标题、状态（chips + 暂停/阻塞原因）、优先级、DDL、描述、子任务（勾选、改标题/描述、增删）；底部 `保存修改`、`标记完成`、`取消任务…`（可填原因）、关闭。保存走 `stickies patch <id>`（stdin JSON，一次写入、一条编辑 history，`finalize=done|cancel` 原子收尾）；未保存修改时关闭会提示，需保存或放弃。Esc 关闭、⌘/Ctrl+Enter 保存。弹窗内「评论与状态变更」区：评论框（发表评论 / ⌘/Ctrl+Enter 发表，只发表评论不关闭弹窗）+ 时间线（评论与状态变更合并，新 → 旧）；内容超高时弹窗内部滚动，底部操作按钮吸底保持可见。**卡面不显示评论数、评论预览或时间线。**
- **子任务排版必须是子任务**：缩进 + 左侧竖线 + 字号小于卡标题（卡标题 15.5px → 子任务 12.5px → 子任务描述 11.5px 再缩进）；子任务各有勾选框、描述、完成时间（`完成 MM-DD HH:MM`）；完成后划删除线。卡面子任务对钩仍即时 `sub-toggle`；弹窗内改动在保存时一并写入。不许把子任务排成和任务标题一样大。
- **列上限**：P0 ≤ 3、P1 ≤ 5、P2 ≤ 7、P3 ≤ 7、P4 ≤ 7（即每个优先级的卡片数上限，与布局无关；P0 / P1 / P2 的 3 / 5 / 7 沿用自 v1.1 的槽位上限）。超了先问用户砍/合并/降级，不自动扩容。

## 优先级与内容规矩

- 进 P0 门槛：今天不做会有实际后果，或今天必须推进的关键一步。超过 3 张时，先问用户砍哪张。
- P1 是紧接 P0 的次优先/硬截止临近；别把「想要做」都塞 P1。
- P2 本周重要；P3 写清等待谁、等什么（`等 <人> 确认 <事>`）；P4 常规/以后，周复盘清理。自己能推进的不要躺 P3。
- 任一级别超限或 P4 卡停留超过 14 天，周复盘必须三选一：推进、降级删除、转回任务系统。
- 标题写动作+对象，不写背景和过程（放 description）；不编项目名，没有项目的杂事不加方括号；SQL/命令/参数等临时参考可作 description 或 P4 卡。
- 完成项立刻勾掉：勾选即记录完成时间、归档并下板，不在板上堆积已完成卡。

## 归档（月度 markdown，跨月可查）

- 目录：`~/Documents/stickies-xiao/archive/YYYY-MM.md`，每月一个 markdown 文件。
- **按结束月归档**：卡片完成（`done`/弹窗标记完成）或取消（`cancel`/弹窗取消任务）就写入结束所在月的文件，**同时把卡从在板卡中移除**；条目必含：id、优先级、状态（已完成/已取消）、标题、描述、DDL、**创建时间**、**完成/取消时间**（取消含原因）、子任务（标题/描述/完成状态/完成时间）、评论（如有：时间 / 作者 / 正文）。
- **月度汇总**：文件头自动带汇总（完成数 + 优先级分布、取消数、平均完成周期），`archive` 每次重写时按当前语言重新生成。
- **跨月**：例如 2026-11-28 创建、2026-12-03 完成 → 条目记入 `2026-12.md`，条目里的创建时间仍标 2026-11-28；查 `stickies archive 2026-11` 时文末会给「本月创建、他月完成」跨月段并指向完成月文件（取消同样按结束月处理）。
- **查询与回顾**：`stickies archive [YYYY-MM]`、`stickies archive --list`；`stickies review [YYYY|YYYY-MM|YYYY-MM-DD] [--days N]` 输出区间完成数/取消数/新增数/优先级分布/平均完成周期/每日分布/清单（review 只读归档 + history，不改数据）；`stickies find <关键词>` 跨全部月份归档 + 在板卡 + 变更记录搜索。
- **归档卡可改**：`edit` / `sub-*` / `patch` / `comment` / `status` 对归档卡生效（状态/完成/取消类操作除外，需先 `undo`），改完直接重写归档条目并记一条「编辑归档卡片」history；在板卡编辑写 `cards.json` + history，完成/取消时把最终完整内容写进归档。
- **撤销与删除**：`stickies undo <id>` 把已完成/已取消卡从归档撤回并放回原优先级列顶（清掉完成/取消时间，恢复 previous_status）；`stickies remove <id>` 只删在板未完成卡（进 `.trash` 备份，不进归档）；已归档卡删除需先 `undo`，或 `clear` 清残留终态卡（归档保留）。
- 归档文件人可读，但由 CLI 维护（机器查询以条目内嵌 JSON 注释为准），**不要手改**。

## 变更记录（history/YYYY-MM.md，本地长期保留）

- 目录：`~/Documents/stickies-xiao/history/YYYY-MM.md`，每月一个 markdown 文件，按 `## YYYY-MM-DD` 分天记录。
- **记录范围**：卡片创建、状态变更（`未开始 → 进行中` + 原因）、添加评论（正文预览 ≤ 80 字）、拖拽/命令换泳道（`泳道变更 P0 → P1`）、列内调序、编辑（标题/描述/DDL/状态备注/子任务，摘要字段名）、子任务新增/编辑/完成/恢复/删除、完成、取消、撤回完成/取消、删除（含 `.trash` 备份名）。卡片自己的评论与状态变更记录在卡片 `timeline` 里（详情弹窗展示），history 是全局流水。
- **拖拽换泳道**：widget 中卡片可直接拖到任意泳道列，松手即调用 `stickies relocate <id> <p0-p4>`，卡片落到目标列顶并写入变更记录。
- **查询**：`stickies history` 看今天；`stickies history YYYY-MM-DD` 看某天；`stickies history YYYY-MM` 看整月；`stickies find <关键词>` 同时搜归档、在板卡与变更记录。每条事件带 `action_code`，CLI 按当前语言显示动作名（旧事件按中文动作名映射）。
- 变更记录由 CLI 维护（每条行尾带内嵌 JSON 事件注释，含 detail），**不要手改**。

## 中英文模式（i18n）

- 配置：`~/Documents/stickies-xiao/config.json` 的 `lang: auto | zh | en`；`stickies lang [auto|zh|en]` 查看/设置；`STICKIES_LANG=zh|en` 环境变量优先；`auto` 读 macOS 系统语言（`zh*` → zh，其他 → en）。
- 覆盖：widget 全部界面文案（列头、状态、按钮、占位符、tooltip、DDL 今天/逾期、空态、弹窗、评论与时间线、顶栏、语言按钮）；CLI 全部提示/帮助/错误/`review` 输出；`stickies board` JSON 带 `lang`，widget 1 秒内跟随；顶栏语言按钮可直接切换。
- 不翻译：卡片标题/描述/子任务等内容原样保留；SKILL.md/README 文档保持中文。
- 数据文件：归档/变更 markdown 的人可读文字按**写入时**语言生成，旧文件不回改；内嵌 JSON 是机器事实源（`action_code` / 字段名不随语言变）。

## 生命周期

- **早上**：过 P0 列与逾期/今天 DDL；过期 DDL 逐条处置（改期/降级/完成）。
- **白天**：新任务先定优先级 + DDL + 子任务，一任务一卡；完成立刻勾掉（记录完成时间、归档、下板）。
- **晚上**：确认 P0/P1 未完成项逐条处置（明天继续 / 降级 / 删），不许原样留到明天；板上不应残留完成项。
- **每周**：清 P4/P2；用 `stickies archive` 复盘本周做了什么。

## 后端与 CLI（显示与操作）

- 数据：`~/Documents/stickies-xiao/cards.json`（在板卡）+ `archive/YYYY-MM.md`（归档）+ `history/YYYY-MM.md`（变更记录）+ `config.json`（语言、布局模式等查看偏好） + 屏幕配置（`display.txt` / `mainw.txt` / `screens.txt` / `place*.txt`）。
- CLI：`skills/desktop-stickies/scripts/stickies`（装好后软链到 `~/.local/bin/stickies`，widget 与日常命令都走它）。widget 通过 `stickies board` 读 JSON、通过 CLI 子命令改状态；widget 里的每次点击操作（调序、完成、保存、切换布局 / 语言等）执行完立刻重取一次 board，约 0.2 秒内反映到界面，命令行的改动则在下一次轮询（1 秒内）上屏。
- 常用命令：

```bash
stickies add p0 "标题" --desc "描述" --ddl 2026-12-31 --sub "子任务 | 描述" [--status doing]
stickies list | show <id>
stickies status <id> todo|doing|paused|blocked [--note "等谁/what"]
stickies done <id> | cancel <id> [--reason "..."] | toggle <id> | undo <id>
stickies sub-add <id> "子任务" --desc "描述"
stickies sub-toggle <id> <序号> | sub-edit <id> <序号> [--title/--desc] | sub-remove <id> <序号>
stickies edit <id> --title/--desc/--ddl/--priority/--status/--status-note
stickies comment <id> "评论正文" [--author "名字"]   # 添加评论（只在卡片详情的时间线显示）
stickies patch <id>                       # stdin JSON 补丁（widget 弹窗保存；finalize=done|cancel；comment=随保存提交的评论）
stickies move <id> up|down|top|bottom
stickies relocate <id> <p0|p1|p2|p3|p4>   # 换泳道（widget 拖拽走这个命令）
stickies history [YYYY-MM-DD | YYYY-MM]
stickies review [YYYY|YYYY-MM|YYYY-MM-DD] [--days N]
stickies remove <id> [--purge]
stickies archive [YYYY-MM|--list] | find <关键词>
stickies lang [auto|zh|en]
stickies layout [swimlane|clothesline]   # 布局模式：泳道（默认）| 晾衣架；不带参数只查看
stickies template [--json]                # 新增卡片录入模板（agent 问询清单 / JSON 骨架）
stickies board | display external|both|main|off | place auto|left|right
stickies refresh | doctor
```

- 卡片增删改一律走 CLI（widget 的点击/拖拽/弹窗同样调用 CLI），不手改 `cards.json`，不绕过 CLI 用 GUI 自动化 / AppleScript / 直接改文件。
- CLI 出错时降级：把要记的卡面信息完整告诉用户（标题/优先级/状态/描述/DDL/子任务）并说明未写入，不许假装已上屏。

显示硬规则（扩展屏、避桌面图标、位置自适应、doctor 自检、widget 不跑 osascript、通用性等）见 `references/display-rules.md`。

## 执行流程（agent 必读）

1. **先探测**：跑 `scripts/stickies doctor`。Übersicht 未运行/未装 → 引导用户按仓库 README 安装，不要假装已上屏。
2. **读现状**：`scripts/stickies list` 看五列现有卡片，查重后再写；要回溯用 `history` / `archive` / `find`；要看某张卡的评论与状态变更记录用 `stickies show <id>`（输出里的 `timeline`）。
3. **按规矩落位**：新增卡片先按「新增卡片录入模板」问齐缺失字段；一任务一卡，定 P0–P4 + 状态 + 描述 + DDL + 子任务，用 `add/add-json/edit/status/move/relocate/sub-*` 操作；换优先级用 `relocate`（widget 拖拽同款，会写变更记录）；改状态用 `status`（写 history）；取消用 `cancel`（归档不计完成）。
4. **完成即清**：`done/toggle` 会记录完成时间、写归档并下板；误操作 `undo <id>` 从归档撤回重上板；取消同理 `undo` 恢复 `previous_status`。
5. **改内容即同步**：改标题/描述/DDL/子任务/状态一律走 CLI（或 widget 弹窗 → `patch`），自动写 history；归档卡也能改并重写归档条目；不许直接手改 `cards.json` / `archive/*.md` / `history/*.md`。用户要在卡上记一笔、加个评论用 `stickies comment <id> "…" [--author "…"]`，不要把评论拼进描述；状态变更记录由 CLI 自动生成，不要让用户再补一条评论。
6. **布局模式**：用户明确要某种布局时用 `stickies layout clothesline`（晾衣架）或 `stickies layout swimlane`（泳道），不带参数的 `stickies layout` 只查看当前模式；用户没提布局就不要动它（未指定时一直是泳道）。取值只有这两个：传了别的值 CLI 会报错并列出可用选项，原样告诉用户，不要猜、不要改 widget 代码绕过。切换只改桌面上的摆放方式，不涉及任何卡片数据。
7. **显示问题**：双屏/位置/遮挡先看 `references/display-rules.md`，用 `display/place auto/doctor` 解决，不要改 widget 代码绕过。用户反映「换了屏幕（拔掉或接上扩展屏）后任务板不显示」时，重新执行 `stickies display external`（或用户原先设置的显示范围）刷新屏幕信息。用户只是被任务板挡住、想临时让出桌面（「挡住桌面文件了」「先收起来」）时，指引用户点顶栏「隐藏任务板」——这是纯界面操作，没有对应的 CLI 命令，不要为此改 `display` 策略；用户明确要长期不显示时才用 `stickies display off`，并说明之后用 `stickies display external`（或原策略）恢复。
8. **失败降级**：CLI 不可用时输出完整的卡面信息并明说未写入，不许假装已上屏。
9. **删除确认**：删整张卡前经用户确认（`remove` 进 `.trash` 可恢复）；已归档卡先 `undo`。
10. **回顾**：用户问「这周/这个月做了多少」用 `stickies review [区间]`（读归档 + history，不瞎编）；需要原始明细用 `archive` / `history`。

## 隐私红线

卡片贴在屏幕上，投屏、截图、旁人路过都看得见。禁止上屏：密码、Token、kubeconfig、密钥、身份证/银行卡信息、客户敏感信息、家人私事。需要记这类内容时，提醒用户放回密码管理器或加密笔记。评论、状态原因、归档与变更记录同样在本机明文，遵守同一红线。

## 参考文件

- `references/card-model.md`：卡片字段、状态机、评论时间线、调色板、录入模板
- `references/display-rules.md`：双屏策略、避图标、判定坑、widget 状态坑、通用性硬规则
- `references/evals.md`：验收场景集，改版后逐条回归

## 版本

v2.4（2027-01-01）：隐藏 / 显示任务板——顶栏「隐藏任务板」一键收起（只在任务板原位留「显示任务板」按钮），临时让出桌面上的文件夹 / 文件；纯界面状态，不改数据与显示策略；隐藏期间暂停轮询。widget 内的点击操作执行完立刻重取 board（约 0.2 秒内反映），不再等下一次轮询，切换布局等操作不再有最长 1 秒的延迟。
v2.3（2027-01-01）：布局模式——保留泳道（默认）并恢复旧版「晾衣架」作为可选模式；顶栏「泳道 ｜ 晾衣架」切换与 `stickies layout [swimlane|clothesline]`；两种模式共用同一份卡片数据，切换只改呈现；`board` 输出增加 `layout`，`doctor` 报告当前布局，`STICKIES_LAYOUT` 环境变量可覆盖。
v2.2（2027-01-01）：卡片评论与状态变更记录——详情弹窗内添加评论（作者 / 时间 / 正文，只归属当前卡）；状态更新后自动追加状态变更记录（操作人 / 时间 / 原状态 → 新状态）；两类记录在详情的同一条时间线合并展示（新 → 旧），空态「暂无评论或状态变更」；卡面与列表不显示；`stickies comment`；弹窗底部操作区吸底。
v2.1（2026-12-31）：卡片状态（未开始/进行中/暂停/阻塞 + 已完成/已取消）；卡片详情弹窗编辑（标题/状态/优先级/DDL/描述/子任务，`patch` 一次保存）；子任务进度徽标与编辑；`cancel`/`review` 与月度归档汇总；归档卡可编辑；状态筛选顶栏、今日/本周完成数；中英文切换（widget + CLI + `lang` 配置）；`template [--json]` 新增卡片录入模板（agent 先问齐字段）。
v2.0（2026-12-31）：迁入标准 Skill 包（`skills/desktop-stickies/`：SKILL.md + scripts + assets + references），屏幕探测通用化；五级配色 P0–P4、完成即归档下板、月度归档（按完成月，跨月可查）、跨泳道拖拽（relocate）与 `history/YYYY-MM.md` 变更记录。
v0.5（2026-12-31）：卡片支持跨泳道拖拽（relocate），新增 history/YYYY-MM.md 本地变更记录与 `stickies history` 按天查询。
v0.4（2026-12-31）：优先级扩为五级 P0–P4，卡片五色（红/橙/黄/粉/蓝）；完成即归档并下板不再展示（`undo` 可撤回）。
v0.3（2026-12-31）：一任务一卡（描述 / DDL / 创建与完成时间 / 子任务）、横向列与列内排序、子任务排版层级、月度 markdown 归档（按完成月，跨月可查）。
v0.2：提醒边界、后端选择。v0.1：固定槽位、预算、隐私红线。
