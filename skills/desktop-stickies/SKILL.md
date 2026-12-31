---
name: desktop-stickies
description: 通用 Mac 桌面任务卡系统。把任务贴到桌面背景板上时必须使用：一任务一卡，决定优先级（P0 红 / P1 橙 / P2 黄 / P3 粉 / P4 蓝 五级配色）、标题/描述/DDL/子任务/创建与完成时间，横向按优先级五列、列内按重要紧急排序，可拖拽换泳道；完成即记录完成时间、写入月度 markdown 归档并从板上消失；history 按月记录变更。后端是本地 cards.json + Übersicht widget + stickies CLI（不依赖 Apple Stickies、不依赖 MCP）。触发词：记张卡、贴便签、任务卡、桌面便签、Stickies、便笺、今日任务上屏、把这件事贴出来、整理桌面便签、更新便签、查归档、变更记录。
version: 2.0.0
platform: macOS 12+
dependencies:
  - Übersicht（免费开源桌面 widget 引擎，显示层）
  - Python 3（系统自带，CLI 数据读写/归档/变更记录）
  - macOS 系统工具（system_profiler/osascript，系统自带）
---

# Desktop Stickies · 桌面任务卡系统（v2.0）

## 定位

后端是手，Skill 是规矩。当前后端：`cards.json`（在板卡）+ `archive/YYYY-MM.md`（月度归档）+ `history/YYYY-MM.md`（变更记录）+ Übersicht 背景层 widget + `stickies` CLI。贴什么、进哪列、什么颜色、怎么写、什么时候清、怎么归档由本 Skill 决定。

桌面卡只承载**眼前要看见的事**，不是任务库、不是知识库。装不下的内容回任务系统/笔记/项目文件。

## 提醒边界（先分清两种提醒）

桌面卡是**视觉提醒**，不是**定时提醒**：没有通知、没有重复、不同步 iPhone，只在露出桌面时可见。卡上的 DDL 徽标只是视觉警示，不会响铃。

- 适合上卡：今天要推进的事、等别人回复的事、本周项目下一步、临时参考（单号/命令/参数）、灵感暂存。靠「一直看得见」起作用。
- 不适合只上卡：某时某刻必须响的事（会议、缴费、截止提交）。这类必须同时进「提醒事项」或日历负责响铃，卡只作桌面镜像。
- 判断句：**便签负责不忘，提醒事项负责准时。** 只贴卡就宣称「已提醒」不合格。

失效模式是堆积：卡易贴难清，一周后满屏同等紧急，全部失效。对策就是下面的硬预算、优先级分级、完成即下板。

## 卡片模型（一任务一卡）

**一个任务一张卡**，不许把多件不相关的事塞进同一张卡；同一任务的步骤放子任务。

| 字段 | 必填 | 说明 |
|---|---|---|
| id | 自动 | `c-YYYYMMDD-NNN`，widget 交互与归档引用用 |
| priority | 是 | `P0`–`P4` 五级，决定卡片底色与所在列 |
| title | 是 | 动作+对象，≤ 20 字；项目短名放方括号，如 `[平台基建]` |
| description | 否 | 任务描述（背景、细节、下一步）；有就写，呈现在标题下方次级字号 |
| ddl | 否（可空） | `YYYY-MM-DD` 或 `YYYY-MM-DD HH:MM`；只写真实存在的截止，不编 |
| subtasks[] | 否 | 每条含 `title`、`description`、`done`、`completed_at`；建议 ≤ 7 条 |
| created_at | 自动 | 创建时间，落盘即记，卡片底部永远展示 |
| completed_at | 自动 | 完成时间：完成瞬间记录、写入归档；**卡片随即下板不再展示** |

## 颜色（提前定义，固定调色板：5 类卡片色 + 辅助状态色）

**卡片底色 5 类，按优先级 红 > 橙 > 黄 > 粉 > 蓝 递减——看色即知重要程度与优先级：**

| 级别 | 色名 | 底色 / 图钉 | 含义 | 上限 |
|---|---|---|---|---|
| P0 | 红 | `#ffe4df→#fff6f4` / `#e0342c` | 紧急且重要：今天不做会有实际后果 / 今天必须推进的关键一步 | 3 |
| P1 | 橙 | `#ffe8d2→#fff9f1` / `#e8590c` | 紧急次优先：今明两天要推进、或必须盯着的事 | 5 |
| P2 | 黄 | `#fff3c0→#fffbee` / `#d19a00` | 重要不紧急：本周内推进 | 7 |
| P3 | 粉 | `#ffe1ec→#fff6fa` / `#d63384` | 等待/阻塞（球在别人那边）或重要但不急 | 7 |
| P4 | 蓝 | `#e0efff→#f5faff` / `#0a7aff` | 常规 / 以后再说，有空再做 | 7 |

辅助状态色（不做卡底色）：
- **DDL 警示红** `#e03127` 红底白字：今天到期或已逾期；未来 DDL 用白底红框。
- **完成绿** `#248a3d`：只用于归档/历史与子任务里的完成时间标记，不用于在板卡底色（完成卡已下板）。
- **灰**：空列占位 / 归档，不用于优先级。

规矩：
- 卡片底色唯一由优先级决定，不许按心情换色，不许拿绿/灰当优先级底色；五级之外不再加卡色。
- 颜色只是加速，文字仍要自解释：列头写 `P0 · 紧急重要` / `P1 · 次优先` / `P2 · 本周重要` / `P3 · 等待/不急` / `P4 · 常规`；DDL 徽标写清 `DDL 12-31` / `今天 DDL 12-31` / `已逾期 DDL 12-30`。

## 布局（横按优先级，竖按重要/紧急）

- **横向五列**：从左到右 `P0 → P1 → P2 → P3 → P4`，优先级递减。
- **垂直排序**：同一列内自上而下 = 重要+紧急程度降序，越靠上越先做；新卡默认插到列顶；用 `stickies move <id> up|down|top|bottom` 或卡片悬停的 ↑/↓ 调序。
- **拖拽换泳道**：widget 中卡片可直接拖到任意泳道列，松手即调用 `stickies relocate <id> <p0-p4>`，卡片落到目标列顶并写入变更记录。
- **完成即消失**：卡片勾选完成后立即下板（不展示已完成卡）、写入归档（含完成时间）；板上只留未完成的任务。
- **卡内自上而下固定顺序**：
  1. 完成勾选框 + 标题；
  2. 徽标行：有 DDL 必须显示醒目 DDL 徽标（今天/逾期红底白字；无 DDL 不显示、不占位）；
  3. 任务描述（如有，12.5px 次级正文）；
  4. 子任务区（如有）；
  5. 底部元信息：`创建 YYYY-MM-DD HH:MM`。
- **子任务排版必须是子任务**：缩进 + 左侧竖线 + 字号小于卡标题（卡标题 15.5px → 子任务 12.5px → 子任务描述 11.5px 再缩进）；子任务各有勾选框、描述、完成时间（`完成 MM-DD HH:MM`）；完成后划删除线。不许把子任务排成和任务标题一样大。
- **列上限**：P0 ≤ 3、P1 ≤ 5、P2 ≤ 7、P3 ≤ 7、P4 ≤ 7。超了先问用户砍/合并/降级，不自动扩容。

## 优先级与内容规矩

- 进 P0 门槛：今天不做会有实际后果，或今天必须推进的关键一步。超过 3 张时，先问用户砍哪张。
- P1 是紧接 P0 的次优先/硬截止临近；别把「想要做」都塞 P1。
- P2 本周重要；P3 写清等待谁、等什么（`等 <人> 确认 <事>`）；P4 常规/以后，周复盘清理。自己能推进的不要躺 P3。
- 任一级别超限或 P4 卡停留超过 14 天，周复盘必须三选一：推进、降级删除、转回任务系统。
- 标题写动作+对象，不写背景和过程（放 description）；不编项目名，没有项目的杂事不加方括号；SQL/命令/参数等临时参考可作 description 或 P4 卡。
- 完成项立刻勾掉：勾选即记录完成时间、归档并下板，不在板上堆积已完成卡。

## 归档（月度 markdown，跨月可查）

- 目录：`~/Documents/stickies-xiao/archive/YYYY-MM.md`，每月一个 markdown 文件。
- **按完成月归档**：卡片一完成（`stickies done <id>` / widget 点 ☐）就写入完成所在月的文件，**同时把卡从在板卡中移除**；条目必含：id、优先级、标题、描述、DDL、**创建时间**、**完成时间**、子任务（标题/描述/完成状态/完成时间）。
- **跨月**：例如 2026-11-28 创建、2026-12-03 完成 → 条目记入 `2026-12.md`，条目里的创建时间仍标 2026-11-28；查 `stickies archive 2026-11` 时文末会给「本月创建、他月完成」跨月段并指向完成月文件。
- **查询**：`stickies archive [YYYY-MM]` 看某月做了什么（默认本月）；`stickies archive --list` 列出所有归档月；`stickies find <关键词>` 跨全部月份归档 + 在板卡 + 变更记录搜索（跨月靠它和 archive 跨月段，不能只看当前文件）。
- **撤销与删除**：`stickies undo <id>` 把已完成卡从归档撤回并放回原优先级列顶（清掉完成时间）；`stickies remove <id>` 只删在板未完成卡（进 `.trash` 备份，不进归档）；已完成卡删除需先 `undo`，或 `clear` 清残留已完成卡（归档保留）。
- 归档文件人可读，但由 CLI 维护（机器查询以条目内嵌 JSON 注释为准），**不要手改**。

## 变更记录（history/YYYY-MM.md，本地长期保留）

- 目录：`~/Documents/stickies-xiao/history/YYYY-MM.md`，每月一个 markdown 文件，按 `## YYYY-MM-DD` 分天记录。
- **记录范围**：卡片创建、拖拽/命令换泳道（`泳道变更 P0 → P1`）、列内调序、编辑、子任务完成/恢复、完成、撤回完成、删除（含 `.trash` 备份名）。
- **拖拽换泳道**：widget 中卡片可直接拖到任意泳道列，松手即调用 `stickies relocate <id> <p0-p4>`，卡片落到目标列顶并写入变更记录。
- **查询**：`stickies history` 看今天；`stickies history YYYY-MM-DD` 看某天；`stickies history YYYY-MM` 看整月；`stickies find <关键词>` 同时搜归档、在板卡与变更记录。
- 变更记录由 CLI 维护（每条行尾带内嵌 JSON 事件注释），**不要手改**。

## 生命周期

- **早上**：过 P0 列与逾期/今天 DDL；过期 DDL 逐条处置（改期/降级/完成）。
- **白天**：新任务先定优先级 + DDL + 子任务，一任务一卡；完成立刻勾掉（记录完成时间、归档、下板）。
- **晚上**：确认 P0/P1 未完成项逐条处置（明天继续 / 降级 / 删），不许原样留到明天；板上不应残留完成项。
- **每周**：清 P4/P2；用 `stickies archive` 复盘本周做了什么。

## 后端与 CLI（显示与操作）

- 数据：`~/Documents/stickies-xiao/cards.json`（在板卡）+ `archive/YYYY-MM.md`（归档）+ `history/YYYY-MM.md`（变更记录）+ 屏幕配置（`display.txt` / `mainw.txt` / `screens.txt` / `place*.txt`）。
- CLI：`skills/desktop-stickies/scripts/stickies`（装好后软链到 `~/.local/bin/stickies`，widget 与日常命令都走它）。widget 通过 `stickies board` 读 JSON、通过 CLI 子命令改状态。
- 常用命令：

```bash
stickies add p0 "标题" --desc "描述" --ddl 2026-12-31 --sub "子任务 | 描述"
stickies list | show <id>
stickies done <id> | toggle <id> | undo <id>
stickies sub-add <id> "子任务" --desc "描述"
stickies sub-toggle <id> <序号>
stickies edit <id> --title/--desc/--ddl/--priority
stickies move <id> up|down|top|bottom
stickies relocate <id> <p0|p1|p2|p3|p4>   # 换泳道（widget 拖拽走这个命令）
stickies history [YYYY-MM-DD | YYYY-MM]
stickies remove <id> [--purge]
stickies archive [YYYY-MM|--list] | find <关键词>
stickies board | display external|both|main|off | place auto|left|right
stickies refresh | doctor
```

- 卡片增删改一律走 CLI（widget 的点击/拖拽同样调用 CLI），不手改 `cards.json`，不绕过 CLI 用 GUI 自动化 / AppleScript / 直接改文件。
- CLI 出错时降级：把要记的卡面信息完整告诉用户（标题/优先级/描述/DDL/子任务）并说明未写入，不许假装已上屏。

显示硬规则（扩展屏、避桌面图标、位置自适应、doctor 自检、widget 不跑 osascript、通用性等）见 `references/display-rules.md`。

## 执行流程（agent 必读）

1. **先探测**：跑 `scripts/stickies doctor`。Übersicht 未运行/未装 → 引导用户按仓库 README 安装，不要假装已上屏。
2. **读现状**：`scripts/stickies list` 看五列现有卡片，查重后再写；要回溯用 `history` / `archive` / `find`。
3. **按规矩落位**：一任务一卡，定 P0–P4 + 描述 + DDL + 子任务，用 `add/add-json/edit/move/relocate/sub-toggle` 操作；换优先级用 `relocate`（widget 拖拽同款，会写变更记录）。
4. **完成即清**：`done/toggle` 会记录完成时间、写归档并下板；误操作 `undo <id>` 从归档撤回重上板。
5. **显示问题**：双屏/位置/遮挡先看 `references/display-rules.md`，用 `display/place auto/doctor` 解决，不要改 widget 代码绕过。
6. **失败降级**：CLI 不可用时输出完整的卡面信息并明说未写入，不许假装已上屏。
7. **删除确认**：删整张卡前经用户确认（`remove` 进 `.trash` 可恢复）；已完成卡先 `undo`。

## 隐私红线

卡片贴在屏幕上，投屏、截图、旁人路过都看得见。禁止上屏：密码、Token、kubeconfig、密钥、身份证/银行卡信息、客户敏感信息、家人私事。需要记这类内容时，提醒用户放回密码管理器或加密笔记。归档与变更记录同样在本机明文，遵守同一红线。

## 参考文件

- `references/display-rules.md`：双屏策略、避图标、判定坑、widget 状态坑、通用性硬规则
- `references/evals.md`：验收场景集，改版后逐条回归

## 版本

v2.0（2026-12-31）：迁入标准 Skill 包（`skills/desktop-stickies/`：SKILL.md + scripts + assets + references），屏幕探测通用化；五级配色 P0–P4、完成即归档下板、月度归档（按完成月，跨月可查）、跨泳道拖拽（relocate）与 `history/YYYY-MM.md` 变更记录。
v0.5（2026-12-31）：卡片支持跨泳道拖拽（relocate），新增 history/YYYY-MM.md 本地变更记录与 `stickies history` 按天查询。
v0.4（2026-12-31）：优先级扩为五级 P0–P4，卡片五色（红/橙/黄/粉/蓝）；完成即归档并下板不再展示（`undo` 可撤回）。
v0.3（2026-12-31）：一任务一卡（描述 / DDL / 创建与完成时间 / 子任务）、横向列与列内排序、子任务排版层级、月度 markdown 归档（按完成月，跨月可查）。
v0.2：提醒边界、后端选择。v0.1：固定槽位、预算、隐私红线。
