# 背景层便签（本体）

三张便签像晾衣架上的衣服挂在桌面背景层：黄 P0 今日必做 / 粉 P1 等待阻塞 / 蓝 P2 本周项目。完整使用说明、依赖与外部包关系见根目录 README，本文件只讲本目录的构成与架构。

## 架构

```
~/Documents/stickies-xiao/
  p0.txt p1.txt p2.txt     ← 唯一数据源：第一行标题，之后每行 ☐ 任务，子任务缩进
  display.txt              ← 显示策略 external/both/main/off
  mainw.txt screens.txt    ← CLI 探测的主屏逻辑宽/屏数，widget 只读
  place-<逻辑宽>.txt       ← 每块屏的便签坐标（place auto 算出）
        ↑ 读写                    ↓ 每秒读
  stickies CLI              XiaobingStickies.widget（Übersicht 渲染）
  （命令增删改/探测/自检）     （画便签、转发点击改文件）
```

- **数据与显示分离**：删掉 widget/Übersicht，任务还在 txt 里；换显示层不丢数据。
- **widget 只读文件 + 点击改文件**，无网络；不在 widget 里跑 osascript（Übersicht 无 Finder 自动化权限，会静默失败）。
- **探测在 CLI**：屏幕数、主屏逻辑宽、桌面图标分布由 CLI 运行时探测后写文件；检查逻辑沉淀在脚本，`stickies doctor` 自检。

## 文件

| 文件 | 作用 |
|---|---|
| `XiaobingStickies.widget/index.jsx` | 晾衣绳 + 三张便签 + 新增编辑卡片；状态用 Übersicht updateState（不要 import React hooks，会崩） |
| `stickies` | CLI：init/list/show/set/add/done/toggle/remove-line/delete/display/place/doctor/refresh |
| `notes-example/` | 示例便签文本 |

## 关键规则（详见 skill/SKILL.md）

- 通用 Skill：禁止硬编码机型/分辨率/屏宽，全部运行时探测
- 默认 ≥2 块屏只挂扩展屏；place auto 按图标坐标找空地、每屏独立位置
- 主屏判定用逻辑分辨率，禁止物理分辨率比大小
- 点击需 Übersicht Enable interaction + 辅助功能权限；不给权限走命令
- 敏感信息不上屏
