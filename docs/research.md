# Apple Stickies 调用方式与提醒实践调研

> 状态（2026-12-30 后）：本文是选型调研记录。最终路线不是 Apple Stickies + MCP，而是背景层 txt + Übersicht + CLI，见根 README。文中推荐仅作决策过程参考。


日期：2026-12-30。问题：Stickies 适合做提醒吗？有没有官方 API/CLI？现成 MCP 哪个成熟？CLI 行不行？

## 结论先行

1. Stickies 适合**视觉提醒**（一直看得见），不适合**定时提醒**（到点响铃）。它没有到期日、通知、重复，不同步 iCloud/iPhone，只在 App 打开时显示，全屏应用里看不见。正确分工：便签负责不忘，提醒事项/日历负责准时。
2. Apple **没有**给 Stickies 官方 API：不可 AppleScript 脚本化、无 URL Scheme、无 Shortcuts 动作。所有自动化都是绕行。
3. 现成 MCP 里没有「成熟且只做 Stickies」的：专用小 MCP 安全但维护弱；更新勤的都是大而全的 Mac 控制 MCP，权限和上下文成本过高。
4. CLI 有现成的，但同样是大而全或只能导入。综合推荐维持原路线：纯 Skill 手工贴起步 → 需要自动化时用已审计的 mac-stickies-mcp 固定槽位复用更新。

## 他人实践：便签怎么做提醒才不失效

- 常见用法：今日待办、等待跟进、临时参考（单号、常复制文本）、灵感暂存、颜色分类、只让最重要一张浮动在最前面、其余折叠只露第一行标题。
- 头号失效模式是堆积：易贴难删，一周后满屏便签同等紧急，视觉提醒整体失效。对策：数量硬上限、一张一个用途、完成即删、定期清仓。
- 颜色是分类不是装饰：颜色多到需要对照表，说明用多了。优先级不能只靠颜色。
- 第一行即标题（折叠后只显示它），标题必须能独立看懂。
- 明确边界：需要到点通知、跨设备、勾选完成统计的任务，不该只放便签。

以上已吸收进 xiaobing-stickies Skill v0.2（提醒边界、硬预算、固定槽位、完成即清）。

## 官方入口核查

| 入口 | 结果 |
|---|---|
| AppleScript/JXA 字典 | 无。Stickies 不可脚本化，make new note 直接失败，只能 System Events 模拟按键 |
| URL Scheme | 无深链接 |
| Shortcuts 动作 | 无 Stickies 专用动作；shortcuts CLI 也无从下手 |
| 官方 CLI | 无 |
| 文件导入 | 有。File > Import Text 可把 txt/rtf/rtfd 变成便签；选中文本 Shift-Command-Y 可生成便签（Services） |
| 数据文件 | 每张便签是容器目录下一个 .rtfd 包（内含 TXT.rtf），.SavedStickiesState 存位置/颜色/浮动。非公开格式，App 打开时直接改文件会冲突 |

绕行手段只有三种：Accessibility 操作窗口、System Events 按键、直接读写 .rtfd。区别只在安全闸门做得多好。

## MCP 候选对比

| 候选 | 范围 | Stickies 能力 | 成熟/维护 | 代价 |
|---|---|---|---|---|
| mac-stickies-mcp | 只做 Stickies，15 工具 | 读/搜/建/更新/追加/移动/删/恢复/撤销/备份 | 1 star，2026-10-17 后无更新，单作者 | 不能设颜色；简体系统建/删大概率失败；需辅助功能授权 |
| MacRelay | 13 类 Mac 应用，71 工具 | 列表/读/建/打开（另有来源称含更新/删/搜，口径不一） | 4 star，2026-12 仍在发版（1.12） | 71 个工具污染上下文；权限覆盖邮件/信息/日历等；AppleScript/JXA+RTFD 实现 |
| Macuse | 全 Mac 控制+Computer Use | 搜/读/建 | 39 star，商业 App，免费层+买断 | 闭源核心；权限面最大；Stickies 能力反而最少 |
| 名为 Stickies 的其他 MCP | Obsidian Canvas / Claude 记忆 | 与 Apple Stickies 无关 | — | 排除，勿误装 |

判断：没有「成熟、持续更新、且只做 Stickies」的现成 MCP。MacRelay 更新最勤，但为便签引入 71 个工具和全 Mac 权限，违背最小权限与上下文预算；除非将来整体采用它管 Mac 原生应用，否则不为便签单独引入。

## CLI 候选对比

| 候选 | 能力 | 成熟/维护 | 代价 |
|---|---|---|---|
| Cueward | stickies list/create/update/delete，含颜色/几何参数，JSON 输出，自带 agent skill | 0.6.2（2026-11），2 star，Rust | 需完全磁盘访问+自动化+辅助功能，权限面比 MCP 更大；同样大而全 |
| legnoh/sticky-cli | 把文件导入成便签 | 0 star，25 提交，长期未见更新 | 只能导入，不能更新/删除/读状态 |
| osascript + System Events | 模拟按键新建/输入 | 系统自带 | 脆弱：依赖焦点/时序/语言；无版本冲突与备份；等于自写脚本 |
| open -a Stickies 导入文件 | 把 txt/rtf 打开成便签 | 系统自带 | 只进不出，重复导入产生重复便签 |

判断：CLI 路线存在，但没有比专用 MCP 更优的选项。Cueward 功能最全，却要完全磁盘访问，为便签不值得；其余只能导入。

## 推荐路线

1. 现在：纯 Skill 手工贴，验证规矩与提醒分工（定时事项同步进提醒事项）。
2. 确认每天要 agent 更新后：按审计报告闸门试装 mac-stickies-mcp，固定槽位复用，只用更新/追加/移动，创建与删除手工做，绕开简体菜单问题。
3. 只有当用户决定整体采用 MacRelay/Cueward 管 Mac 原生应用时，才重新评估把便签并入它们；不为便签单独引入大工具。
