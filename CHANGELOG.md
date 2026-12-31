# Changelog

## v2.0（2026-12-31）

卡片式任务板重构（标准 Skill 包结构内）：

- 一任务一卡：`cards.json`（标题/描述/DDL/子任务/创建与完成时间/优先级），替代 p0/p1/p2 txt 三槽位
- 五级优先级配色（红/橙/黄/粉/蓝 = P0–P4）+ 辅助状态色（DDL 警示红、完成绿、空列灰）；布局横向五列、列内按重要/紧急排序
- 子任务独立层级（缩进 + 更小字号 + 各自描述/完成时间）；完成即记录完成时间、写入月度归档并下板
- 月度归档 `archive/YYYY-MM.md`（按完成月，跨月段可查）；变更记录 `history/YYYY-MM.md` + `stickies history`
- 拖拽卡片换泳道 `relocate`；widget 改为 macOS 磨砂托盘 + 渐变便签卡视觉
- 屏幕探测通用化（主屏逻辑分辨率运行时读取，兜底 1440×900）；widget 命令改走 `stickies board` JSON

## v1.1（2026-12-30）

标准 Skill 包重构：`skills/desktop-stickies/` 自包含（SKILL.md + scripts/ + assets/ + references/），frontmatter 补版本/平台/依赖，SKILL.md 补执行流程决策树，细节拆 references 渐进披露，新增 eval 验收场景集。

## v1.0（2026-12-30）

首个正式版。桌面背景层三槽位任务便签（P0/P1/P2），txt 文件为唯一数据源，Übersicht 显示，CLI + 点击增删改。

- 显示：默认 ≥2 块屏只挂扩展屏；place auto 按桌面图标坐标找空地、每屏独立位置；doctor 自检
- 交互：整行勾选、行尾删除、新增编辑卡片（标题/优先级/标记色/子任务）、清已完成，1 秒刷新
- 通用性：机型/分辨率/屏宽全部运行时探测，无硬编码
- 文档：README 使用/依赖/架构；Skill 规矩 v1.0
