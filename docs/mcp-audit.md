# mac-stickies-mcp v1.0.0 审计报告

> 状态：审计对象未安装、未运行，最终未采用（背景层 txt + CLI 替代）。本文保留作审计记录。


审计日期：2026-12-30
对象：wangwang0204/mac-stickies-mcp，tag v1.0.0，commit 91ee5f884d558406b42e8782004b16e159f18dde
方法：静态源码审计（未安装、未运行、未授权任何权限）；PyPI wheel/sdist 下载后校验哈希并与源码逐文件比对。README 只作待核声明，结论以代码为准。

## 结论

**有条件通过，可以进入试装闸门；不建议无条件长期启用。**

代码本身干净、克制、安全机制真实落在执行路径上。风险主要不在恶意代码，而在三件事：辅助功能权限面、简体中文系统兼容性、单人小项目的维护持续性。

## 通过项（有代码证据）

- 无网络代码：src 内无 requests/urllib 请求/socket/遥测；urllib 只用于解析 AXDocument 的 file URL。无环境变量读取。
- 子进程只有固定参数的 `pgrep -x Stickies` 和 macOS 自带 `textutil`，无 shell=True、无 eval/exec、无用户输入拼接命令。
- 文件面收窄：只读 Stickies 容器目录 `~/Library/Containers/com.apple.Stickies/...`，只写自己的 `~/Library/Application Support/mac-stickies-mcp/`（锁与备份）。
- ID 严格校验 UUID，拒绝符号链接的便签包与文件，防路径穿越。
- 备份目录 0700、备份文件 0600；保留 30 天/每张 100 份，清理只删自己备份区内 UUID 命名的目录。
- 写前版本冲突检查（expected_version）、写前备份、写后回读验证、undo 拒绝覆盖后续人工编辑，均为真实执行路径，非 README 摆设。
- 创建便签认新 UUID 才写内容，认不到就报错不写，绝不写进当前活动便签。
- 删除在 server 层要求 allow_foreground=true 才执行，且先备份再删、可恢复。
- 37 个单元测试覆盖冲突、备份、撤销、删除恢复、布局冲突、权限缺失等关键路径；CI 在 macos-latest 跑 ruff+unittest+build；发布走 GitHub Release → PyPI Trusted Publishing（OIDC），无长期 PyPI token。
- PyPI 1.0.0 wheel 与 sdist 哈希与 PyPI 元数据一致；wheel 内 5 个源码文件与仓库 v1.0.0 逐字节一致。

## 风险与限制

### 中

1. **辅助功能权限面**：写入需要给 doctor 报告的 Python 可执行文件开 Accessibility。该权限在 macOS 上是进程级全域能力，不限于 Stickies；若该 Python 被其他脚本复用，权限随之扩大。试装时应使用独立 venv 的解释器，且只在需要写入的客户端启用此 MCP。
2. **删除同意只是参数**：allow_foreground 由调用方 agent 填，不是真人确认。必须靠宿主客户端的工具批准（如 Claude Code 权限规则）兜底，删除类工具不许设为自动批准。
3. **简体中文兼容性**：菜单定位只认英文与繁体中文（File/檔案、New Note/新增便條、Delete/刪除便條）。简体中文系统菜单为「文件/新建便条/删除便条」，create_note 与 delete_note 大概率失败。更新/追加/移动不走菜单，不受影响。固定槽位复用模式可绕开创建问题。
4. **非活动窗口可见性**：macOS 26 上 AXWindows 可能为空，代码只再查主窗口/焦点窗口。非活动便签可能报 note_not_visible，更新前可能需要先点一下目标便签。
5. **关 App 时的 update 会重写 RTF**：Stickies 关闭时 update_note 用 textutil 生成纯文本 RTF 替换原文，富文本格式与图片引用会丢。应在 App 打开时走 Accessibility 路径更新；关闭状态只许 append。
6. **依赖不锁版本**：PyPI 安装只锁本包 ==1.0.0，依赖 mcp>=2,<3 与 pyobjc>=11 及其传递依赖（httpx、uvicorn、cryptography 等）按当时最新解析，不走仓库 uv.lock。试装建议从审计过的源码 checkout 用 uv sync --locked，锁死依赖。
7. **维护信号弱**：单作者、28 个提交集中在 2026-10-16/17 两天、1 star、此后无更新；SECURITY.md 仍写「首个稳定版前」与 1.0.0 状态不一致。功能冻结可接受，但 macOS 大版本升级后可能无人修。

### 低

- 无内容大小上限，超大 content 会生成超大备份；靠 Skill 内容预算约束。
- list/search 会逐张读全部便签并调用 textutil，便签很多时有瞬时开销；固定槽位模式下可忽略。
- 备份为本地明文（0600），含便签全文与 manifest 中的 before/after content；敏感内容不上便签的红线同时保护备份。
- list_deleted_notes 遇到损坏 manifest 可能抛未捕获异常，只影响该工具可用性。

## 系统负载

- stdio 型 MCP：只在 MCP 客户端（如 Claude Code）启动时被拉起一个 Python 进程，客户端关掉进程即退出；不是常驻守护进程，不开机自启。
- 空闲时阻塞在 stdin 读，无轮询、无线程、无定时器，CPU 约为零。内存为 Python + mcp SDK + PyObjC 的常驻占用，量级估计数十 MB（未在目标机器实测，试装时应实测 RSS 与启动耗时）。
- 调用时才有开销：pgrep/textutil 子进程、备份复制、create 时最多 3 秒的短轮询。日常更新一张便签的开销可忽略。
- 真正的常驻成本在上下文：15 个工具的 schema 会进入客户端工具列表。建议只在需要便签的项目/会话启用，不要全局全开。

## 无 MCP 时 Skill 是否需要脚本

不需要必然写脚本，三条路线：

1. **纯 Skill + 手工粘贴**：Skill 只定规矩，agent 输出便签文案，用户粘贴。零权限、零负载、零维护；代价是每次手动贴、agent 读不到现有便签状态。
2. **Skill + 自带脚本**：脚本用 Accessibility/System Events 或直接读写 .rtfd。等于自己重写一个简版 MCP，还要自己补版本冲突、备份、撤销、UUID 识别；且 agent 跑 shell 的权限粒度比 MCP 工具批准更粗。维护成本最高。
3. **Skill + 本 MCP**：规矩在 Skill，读写与安全闸门在 MCP，宿主可按工具批准。代价是一个空闲 Python 进程和辅助功能授权。

推荐：先用路线 1 验证规矩是否合用；确认每天都要 agent 更新便签后，再走路线 3 试装。路线 2 不做。

## 试装闸门（需用户批准后才执行）

1. 从审计过的 commit 91ee5f8 checkout，uv sync --locked 锁依赖，不从 PyPI 裸装。
2. 只在一个非关键项目/会话里配置该 MCP，写工具不设自动批准，删除工具保持每次确认。
3. doctor 后只给该 venv 解释器开辅助功能权限，记录授权对象路径。
4. 先只读验证 list/get/search 与实测进程 RSS/启动耗时；再用一张明确标记的一次性测试便签验证 update/append/undo/move；create/delete 在简体系统单独验证，失败即记录为已知限制，不绕过。
5. 验证固定槽位复用更新不丢颜色/浮动；验证冲突时拒绝覆盖。
6. 任一步失败即停，卸载并移除辅助功能授权，回到纯 Skill 手工粘贴。
