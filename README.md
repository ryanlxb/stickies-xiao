# stickies-xiao · v2.0

![platform](https://img.shields.io/badge/platform-macOS%2012%2B-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)
![version](https://img.shields.io/badge/version-2.0-blue)
![deps](https://img.shields.io/badge/dependencies-%C3%9Cbersicht%20%2B%20Python3-orange)

通用 Mac 桌面任务卡系统：**一任务一卡**贴在桌面背景层（Übersicht widget），横向五列优先级、列内按重要/紧急排序、子任务与描述分层展示；**完成即记录完成时间、写入月度 markdown 归档并从板上消失**；另有按月 `history` 变更记录。数据是本机 JSON + markdown，CLI 读写，widget 只读 `stickies board` 输出，不依赖 Apple Stickies、不依赖 MCP。

## 痛点

- 任务记在 App 里要打开才看得见；贴桌面便签又挡窗口、抢焦点
- Apple Stickies 没有官方 API/CLI，自动化只能模拟按键或装来路不明的大而全 MCP
- 便签易贴难清：一周后满屏同等紧急，视觉提醒失效；想回头看「某天/某月做了什么」没有记录
- 双屏时便签要么两屏都挂，要么压住桌面文件夹

本项目：卡片挂桌面**背景层**（不挡窗口）、`cards.json` 即数据源、**完成即归档下架**、**月度归档 + 变更记录**、**默认只挂扩展屏并自动避开桌面图标**。

## 功能

- **一任务一卡**：标题、描述、DDL（可空）、子任务（各自标题/描述/勾选/完成时间）、创建时间、完成时间
- **五级颜色 = 优先级**（红 > 橙 > 黄 > 粉 > 蓝）：
  - P0 红 紧急且重要（≤3）· P1 橙 次优先（≤5）· P2 黄 本周重要（≤7）· P3 粉 等待/不急（≤7）· P4 蓝 常规（≤7）
  - 辅助色：红底白字 DDL 警示（今天/逾期）、绿=完成时间标记、灰=空列
- **布局**：横向五列 `P0 → P1 → P2 → P3 → P4`；列内自上而下按重要/紧急排序（↑↓ / `move`，新卡插列顶）；拖拽卡片到其它列即换泳道（`relocate`）
- **子任务排版**：缩进 + 左侧色条 + 更小字号（标题 15.5px → 子任务 12.5px → 子任务描述 11.5px），可各自勾选并记完成时间
- **完成即下板**：勾选完成立刻写完成时间、归档到 `archive/YYYY-MM.md`、卡片消失；`undo` 可撤回重新上板
- **月度归档**：按完成月分文件，条目含创建/完成时间、描述、DDL、子任务；跨月卡（11 月建、12 月完成）记入完成月，查创建月时在「跨月段」可见；`stickies find` 跨全部月份搜索
- **变更记录**：`history/YYYY-MM.md` 按天记录创建 / 换泳道 / 调序 / 编辑 / 子任务 / 完成 / 撤回 / 删除，`stickies history [YYYY-MM-DD|YYYY-MM]` 查询
- **显示策略**：external（默认）/both/main/off；`place auto` 按图标坐标找空地、每屏独立位置；`doctor` 自检
- **macOS 磨砂视觉**：小组件式磨砂托盘 + 浅色渐变便签卡 + 左侧优先级色条 + 圆形勾选框 + 胶囊徽标

## 默认开启什么

| 项 | 默认 | 怎么改 |
|---|---|---|
| 显示策略 | external：≥2 块屏只挂扩展屏 | `stickies display both\|main\|off` |
| 位置 | 左上角，`place auto` 后按图标空地 | `stickies place auto\|left\|right` |
| 刷新 | 1 秒 | widget 内 `refreshFrequency` |
| 完成行为 | 记完成时间 + 写归档 + 下板 | `stickies undo <id>` 撤回 |
| 开机常驻 | 需手动勾 Übersicht Launch at login | Preferences 里勾选 |
| 数据目录 | `~/Documents/stickies-xiao/` | 环境变量 `STICKIES_DIR` |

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
- 点卡片左侧圆勾选框：完成 → 记录完成时间、写入归档、卡片下架
- 点子任务圆点：切换子任务完成并记时间
- 悬停卡片右上角：↑/↓ 调列内顺序、× 删除（备份到 `.trash`）
- 拖动卡片到其它列：换泳道，落目标列顶并写入 history
- 列底「＋ 新增任务」：表单填标题 / 优先级 P0–P4 / DDL / 描述 / 子任务（每行 `标题 | 描述`）

**命令**（`~/.local/bin/stickies` 或 `skills/desktop-stickies/scripts/stickies`）：

```bash
stickies list | show <id>
stickies add p4 "新任务" --desc "描述" --ddl 2026-12-31 --sub "子任务 | 描述"
stickies done <id> | toggle <id> | undo <id>
stickies edit <id> --title/--desc/--ddl/--priority
stickies move <id> up|down|top|bottom
stickies relocate <id> p2          # 换泳道（拖拽同款）
stickies sub-toggle <id> 1
stickies archive 2026-12           # 月度归档（含跨月段）
stickies archive --list
stickies find 关键词               # 跨归档 + 在板卡 + 变更记录
stickies history                   # 今天；可传 YYYY-MM-DD / YYYY-MM
stickies remove <id> [--purge]
stickies board | display external|both|main|off | place auto|left|right
stickies refresh | doctor
```

**数据文件**：`~/Documents/stickies-xiao/`

| 文件 | 内容 |
|---|---|
| `cards.json` | 在板卡（只放未完成卡；完成即移出） |
| `archive/YYYY-MM.md` | 月度归档（按完成月；人可读 markdown + 条目内嵌 JSON） |
| `history/YYYY-MM.md` | 变更记录（按天分节；月文件） |
| `.trash/` | 删除/迁移备份，可恢复 |
| `display.txt` / `mainw.txt` / `screens.txt` / `place*.txt` | 显示策略与位置 |

## 依赖与外部包关系

| 依赖 | 关系 | 说明 |
|---|---|---|
| **Übersicht**（外部 App，GPL-3.0） | 必需，显示层 | 把 widget 画在桌面背景层、转发点击/拖拽；每秒执行 `stickies board` 取 JSON。无它不显示，数据文件不受影响 |
| Python 3 | 必需，系统自带 | `scripts/stickies` CLI：卡片读写、归档、变更记录、显示/位置探测与 doctor |
| macOS 系统工具 | 必需，系统自带 | `system_profiler`（探测屏幕）、`osascript`（读桌面图标坐标、设显示范围）、`base64`（widget 新增表单） |
| Apple Stickies / mac-stickies-mcp 等 MCP | **不依赖** | 不用 Apple Stickies，不装 MCP；数据全部在本机文件 |
| 网络 | 不需要 | widget 与 CLI 均无网络请求 |

数据流一句话：**`cards.json` 是在板唯一数据源** → widget 每秒读 `stickies board` JSON 画卡片 → 点击/拖拽/命令改卡片并写归档与 history → 下一秒上墙。

## 显示规则（通用，运行时探测）

- **默认扩展屏**：`display external` 时 ≥2 块屏只在扩展屏展示，单屏正常展示；`both/main/off` 可切换
- **不覆盖桌面图标**：`place auto` 读 Finder 桌面图标坐标，在每块屏上找不与图标重叠的空地（五列任务板约 1500×420）；每块屏位置独立（`place-<逻辑宽>.txt`）
- **判定靠逻辑分辨率**：主屏逻辑宽高解析 system_profiler 主屏块（`UI Looks like`，或 Retina 物理宽高÷2），禁止物理分辨率比大小；探测失败兜底 1440×900
- 检查逻辑全部在脚本里，`stickies doctor` 自检并报告异常（如双屏逻辑宽相同导致判定失效）
- 细节与踩坑见 `skills/desktop-stickies/references/display-rules.md`

## 仓库结构

| 路径 | 内容 |
|---|---|
| `skills/desktop-stickies/` | 标准 Skill 包：SKILL.md + scripts/ + assets/ + references/，可单独安装 |
| `skills/desktop-stickies/scripts/stickies` | CLI（Python）：卡片/归档/变更记录/显示位置/doctor/board |
| `skills/desktop-stickies/assets/Stickies.widget/` | Übersicht 背景层任务板 widget |
| `skills/desktop-stickies/assets/notes-example/cards-example.json` | cards.json 示例 |
| `skills/desktop-stickies/references/` | display-rules.md、evals.md |
| `CHANGELOG.md` | 版本记录 |

## 安全原则

- 敏感信息（密码、Token、密钥、客户信息）永不上卡——卡片贴在屏幕上，投屏截图都看得见；归档与 history 同样本机明文
- 删除走 `.trash` 可恢复；已完成卡先 `undo` 再删除，归档按规则保留
- 桌面卡是视觉提醒不是定时提醒：到点通知交给提醒事项/日历
