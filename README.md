# stickies-xiao

把 Apple Stickies（便笺）当桌面任务提醒用的整套方法：先验证非手动增删改能不能跑通，再沉淀成个人 Skill。

> 状态：方法调研与验证包已就绪，**尚未在真实 Mac 上完成增删改实测**。实测结果会回填到 `verify/` 清单后，再定稿 Skill。

## 核心结论（2026-12-30 调研）

- Stickies 是**视觉提醒**，不是**定时提醒**：没有到期日、通知、重复，不同步 iCloud/iPhone，只在 App 打开时显示。分工：便签负责不忘，提醒事项负责准时。
- Apple **没有**给 Stickies 官方 API：不可 AppleScript 脚本化、无 URL Scheme、无 Shortcuts 动作、无官方 CLI。所有自动化都是绕行：文件导入、模拟按键、Accessibility 操作窗口、直接读写 .rtfd 数据文件。
- 现成 MCP/CLI 里没有「成熟、持续更新、且只做 Stickies」的：专用小 MCP（mac-stickies-mcp）安全闸门最全但维护弱；更新勤的 MacRelay / Macuse / Cueward 都是大而全的 Mac 控制工具，权限与上下文成本过高。
- 推荐路线：先验证增删改链 → 纯 Skill 手工贴验证规矩 → 需要自动化时用专用 MCP 固定槽位复用更新，创建/删除手工或导入。

## 仓库结构

| 路径 | 内容 |
|---|---|
| `docs/research.md` | 调用方式与提醒实践调研：官方入口核查、MCP/CLI 候选对比、推荐路线 |
| `docs/mcp-audit.md` | mac-stickies-mcp v1.0.0 静态审计报告（未安装未运行） |
| `verify/stickies-verify.sh` | 增删改验证脚本：只操作带唯一标记的测试便签，修改/删除前校验标记 |
| `verify/验证清单.md` | 实测顺序与记录项 |
| `skill/SKILL.md` | 个人 Stickies Skill 草案 v0.2（固定槽位、标题/内容/优先级预算、提醒边界、后端选择） |

## 验证怎么跑

在 Mac 终端里：

```bash
chmod +x verify/stickies-verify.sh
./verify/stickies-verify.sh env
./verify/stickies-verify.sh create-import
./verify/stickies-verify.sh read
./verify/stickies-verify.sh modify   # 先把测试便签点到最前
./verify/stickies-verify.sh read
./verify/stickies-verify.sh delete   # 先把测试便签点到最前
./verify/stickies-verify.sh read
```

注意：模拟按键几步会覆盖剪贴板；需要辅助功能权限（系统设置 → 隐私与安全性 → 辅助功能，给终端授权）。

## 安全原则

- 只操作带标记的测试便签；标记对不上立即中止。
- 敏感信息（密码、Token、密钥、客户信息）永不上便签——便签贴在屏幕上，投屏截图都看得见。
- 删除必须经确认；自动化后端不设删除自动批准。
