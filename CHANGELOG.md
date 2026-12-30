# Changelog

## v1.1（2026-12-30）

标准 Skill 包重构：`skills/desktop-stickies/` 自包含（SKILL.md + scripts/ + assets/ + references/），frontmatter 补版本/平台/依赖，SKILL.md 补执行流程决策树，细节拆 references 渐进披露，新增 eval 验收场景集。

## v1.0（2026-12-30）

首个正式版。桌面背景层三槽位任务便签（P0/P1/P2），txt 文件为唯一数据源，Übersicht 显示，CLI + 点击增删改。

- 显示：默认 ≥2 块屏只挂扩展屏；place auto 按桌面图标坐标找空地、每屏独立位置；doctor 自检
- 交互：整行勾选、行尾删除、新增编辑卡片（标题/优先级/标记色/子任务）、清已完成，1 秒刷新
- 通用性：机型/分辨率/屏宽全部运行时探测，无硬编码
- 文档：README 使用/依赖/架构；Skill 规矩 v1.0
