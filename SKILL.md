---
name: boss-recruiting
description: 使用 boss-cli 自动化 Boss直聘招聘流程，两条筛选路线：路线A 未读列表筛选→chat复筛→回复，路线B 推荐列表筛选→打招呼。Use when 用户要求处理招聘/候选人/打招呼/回复求职者/筛选简历，或提到 boss-cli、boss 命令、招聘自动化。核心原则：克制、低频、拟人化，严防风控。
---

# Boss直聘招聘自动化（boss-recruiting）

利用本机安装的 `boss-cli`（npm 包 `@joohw/boss-cli`）驱动本地 Chrome 完成 Boss直聘 B 端 HR 操作。

## 环境准备（新用户必读）

本 skill 不自带运行时，依赖本机的 Node.js、boss-cli、Chrome。首次使用按顺序完成：

1. **安装 Node.js**（≥18）：https://nodejs.org
2. **安装 boss-cli**：`npm install -g @joohw/boss-cli@latest`（升级用 `boss update`）
3. **登录**：运行 `boss login`，在自动打开的 Chrome 里扫码/完成登录（只需一次，Cookie 存本地 `~/.boss-cli/`）
4. **定制内容**：编辑 `templates/`（job.md 岗位信息、company.md 公司介绍、其余话术），把待确认字段补齐
5. **自检**：`node scripts/check-env.mjs`（快速检查）或 `node scripts/check-env.mjs --full`（含登录态验证，会跑一次 `boss list`）

已知事项：
- 首次运行 boss 命令时会自动拉起一个独立 Chrome（调试端口 53470，独立 user-data-dir，不影响日常浏览器）；该进程会常驻，之后命令复用连接秒级返回
- boss-cli 旧版本在首次拉起 Chrome 后进程可能不退出，本 skill 脚本已内置 watchdog 兜底，直接跑命令遇到挂起属正常现象
- Chrome 调试端口被占或窗口被手动关闭时，下次命令会自动重新拉起

## 首次使用自动流程（agent 执行）

用户首次触发本 skill 的招聘操作时，agent 按以下顺序自动处理，而不是让用户自己去跑命令：

1. **环境自检**：运行 `node scripts/check-env.mjs`（快速模式）
2. **处理 FAIL 项**：
   - boss-cli 未安装 → 征得用户同意后**直接代为安装**：`npm install -g @joohw/boss-cli@latest`，装完重跑自检确认
   - boss-cli 版本过旧 → 提示后执行 `boss update`
   - Node.js 未安装（无 boss 可跑时脚本也会失败）→ 征得同意后尝试 `winget install OpenJS.NodeJS.LTS`（Windows）；winget 不可用则引导用户到 https://nodejs.org 手动安装
   - 模板缺失/未初始化 → 进入下面的「首次使用引导（bootstrap）」
3. **登录验证**：全部 PASS 后跑 `node scripts/check-env.mjs --full`；未登录则运行 `boss login`（该命令打开浏览器后立即返回），提示用户在浏览器里完成扫码/登录，用户确认后重跑 `--full` 复查
4. 进入 bootstrap 检测（见下节），已完成则直接执行用户的招聘任务

## 首次使用引导（bootstrap）

**检测**：`templates/` 目录不存在，或 `templates/.bootstrap.json` 不存在（或 `completed` 不为 true）→ 视为首次使用。此时不要直接执行招聘操作，先走本节引导（除非用户只是问问题，没有要执行动作）。前置条件：环境自检已通过（见上节）。

**准备动作**：若 `templates/` 不存在，先把 `templates.example/`（仓库自带的占位模板）整目录复制为 `templates/`，再开始引导；`templates/` 是本地实例（含公司信息），已被 gitignore，不会入库。

**引导开场白必须告知用户**：
> 不用准备事无巨细的资料，只需要提供关键信息和大致方向，我会起草补齐完整模板，你确认后写入。也可以先只填最少内容马上开始用，之后再随时补充。

### 最小配置（4 问，约 1 分钟；用户嫌繁琐就选这个）

1. 公司名 + 一句话业务方向（如"XX 科技，做信息安全产品的"）
2. 招聘岗位名称 + 薪资范围
3. 学历/经验要求（可答"没要求"）
4. 办公城市

产出：更新 `job.md`（基本信息 + AI 按岗位通用逻辑起草职责与任职要求）、`company.md`（一句话介绍 + 其余字段标 *（待确认）*）、`greetings.md`/`messages.md`（占位符替换）、`faq.md`（AI 起草通用问答，未确认事实标 *（待确认）*）。

### 标准配置（推荐，约 10 问）

在最小配置 4 问基础上追加：公司规模/阶段、福利亮点、岗位职责要点（3-5 条，可说"你按岗位通用写"）、成长路径、面试流程与轮次、话术风格偏好（正式/亲切/简洁，默认简洁）。

### 完成动作（两级通用）

1. 把起草好的模板内容**展示给用户确认**（可逐文件或汇总），按反馈修改后写入 `templates/*.md`
2. 写 `templates/.bootstrap.json`：
   ```json
   { "completed": true, "mode": "minimal|full", "date": "YYYY-MM-DD" }
   ```
3. 提示：未确认字段后续随时补充——直接说"补充公司信息/修改话术"即可，agent 更新对应模板

### 触发重新引导

用户说"重新配置招聘信息 / 换岗位 / 换公司" → 删除 `templates/.bootstrap.json`，重新走引导。

### 使用中的兜底

模板里 *（待确认）* 的内容被候选人问到时：用模板已有内容回答；答不了的诚实说"这个我帮您跟公司确认后回复您"，**不编造**，并在本次会话结束时提醒用户补充该字段。

## 第一条铁律：克制，永远克制

本技能唯一最重要的原则是**避免触发平台风控**。所有规则围绕这一点设计，违反任何一条视为严重错误。

1. **操作间隔（强制随机延迟）**
   - 同一候选人会话内的连续操作：10~30 秒随机
   - 不同候选人之间的切换：30~90 秒随机
   - 每次 `greet`（打招呼）之后：60~180 秒随机，绝不连续操作
   - 单次会话批量操作上限 5 人，之后必须停止
2. **每日上限（写死在脚本中，如需调整需用户确认）**
   - 打招呼（greet）≤ 10 次/天
   - 索要简历（request-attachment-resume）≤ 5 次/天
   - 在线简历预览（preview）≤ 3 次/天，非必要不使用
3. **时段限制**：只在 9:00~19:00 执行；深夜、凌晨禁止任何操作
4. **拟人化**
   - 不连续重复相同命令，操作中穿插读取类命令（list/recommend）模拟真实使用
   - 消息内容每次微调，不逐字复用同一句话
5. **熔断**：任何 `boss` 命令连续失败 2 次 → 立即停止全部操作，向用户报告错误输出，等待人工介入。绝不自动重试硬试。
6. 每次开始操作前先运行 `boss --version` 检查更新（该命令会自动检查 npm 最新版）；有更新则提示用户，暂停自动化。

## 常用命令速查

```
boss login                                       # 登录（手动扫码，只需一次）
boss list [--unread]                             # 聊天列表，--unread 仅未读
boss chat <姓名> [--index <序号>]                 # 打开会话
boss send -t "<内容>"                             # 发消息
boss action resume | not-fit | remark --remark <备注> | request-attachment-resume | wechat
boss recommend [岗位关键字]                       # 推荐牛人列表（信息丰富：薪资/学历/经验/优势）
boss greet <姓名> [--job <岗位>]                  # 打招呼（消耗每日次数）
boss search [关键词]                              # 常规搜索
boss positions                                   # 职位列表
boss jd <名称>                                    # 抓取 JD 缓存
```

> 关于 preview（在线简历预览）：平台对 HR 每日查看简历有次数限制（免费额度有限），是**稀缺资源**而非封号风险——用完当天就没得用，故默认 ≤3 次/天，只留给路线 A 复筛后仍存疑的 Top 候选人。

## 候选人评估筛选标准（重要）

**岗位信息一律以 `templates/job.md` 为准**（岗位名称、要求、薪资范围都在那里定义），本文件不写死任何岗位。评估前先读 job.md，把其中「任职要求」「薪资待遇」作为匹配度依据。

两条筛选路线，评估信息源不同：

### 路线 A：未读列表筛选 → 回复（主动投递者）

信息源有限（姓名/岗位/未读数/消息文本），消息多为模板、信息量低，因此**分两步评估**：

1. **初筛（只看消息文本）**：按意向度、消息具体程度、时效打分，选出 Top 5~8 人
2. **复筛（chat 看人才摘要）**：对初筛入选者，回复前逐一 `boss chat <姓名>` 查看人才摘要（年龄/经验/学历/期望/近期经历，免费无消耗），用摘要修正排序后再定最终回复名单（默认 ≤5 人）
3. **深挖（preview，谨慎）**：仅当 Top 3 以内的候选人摘要看不出关键细节、且很有必要时，用 `boss preview <姓名>` 看完整在线简历（每日 ≤3 次，额度宝贵，留给真正重要的候选人）

### 路线 B：推荐列表筛选 → 打招呼（被动候选人）

信息源丰富（薪资/年龄/学历/经验/到岗状态/期望职位/优势描述），可直接评估：

- **薪资匹配**：期望在 job.md 定义的薪资范围内或更低 → 加分；明显超出 → 排除
- **经验方向**：与 job.md 任职要求中列出的方向相关 → 加分
- **到岗状态**：离职随时到岗 → 加分
- **优势描述具体** → 加分
- 注意推荐列表常有同名重复条目，按姓名去重

### 通用评分维度
1. **意向度/可获得性**（最重要）：主动投递、明确表达意向、随时到岗 → 高分
2. **岗位匹配度**（依据 job.md 的任职要求与薪资）：相关经验加分；学历/经验/期望明显偏离 → 降权或排除
3. **沟通质量**：消息或优势描述具体、有细节 → 高分；纯模板 → 低分
4. **时效**：最近的消息优先

### 筛选规则
- 单次处理上限 5 人（用户可调整），按总分从高到低取
- 每天不要把所有候选人都处理完，留一部分次日处理（拟人化、控制节奏）
- 排除规则：重复投递同人、明显广告/系统消息（如"高度契合型人才"系统提示）、对方已表达拒绝

### 回复策略
- 意向明确且匹配的 → 索取简历（模板场景 2）+ 询问方便了解情况
- 问公司情况的 → 用 company.md 公司介绍回复
- 意向弱但匹配的 → 先用场景 1 初次回复试探
- 每条回复必须微调措辞，不得逐字重复

## 标准工作流

两条主路线：**路线 A（未读 → 筛选 → 回复）** 和 **路线 B（推荐 → 筛选 → 打招呼）**。用户说"处理候选人/回复消息"走 A；用户说"打招呼/找牛人/主动出击"走 B。

### 路线 A：未读列表筛选 → 回复（最高频）

1. `scripts/daily-scan.mjs` 读取未读候选人（只读）
2. 按「候选人评估筛选标准」初筛（消息文本）→ 选 Top 5~8 人
3. **复筛**：对初筛人选逐一 `boss chat <姓名>` 查看人才摘要（注意：这会标记已读，属正常行为，真人 HR 也如此；操作之间随机停顿 10-30s）
4. 用摘要信息修正排序，定最终回复名单（默认 ≤5 人）
5. 用 `scripts/reply.mjs --to "姓名|话术" --to "姓名2|话术2" --execute` 执行回复（脚本内置：chat 失败自动重试一次、send 失败熔断、随机延迟）
6. 对方表达求职意向时，先回复岗位介绍（`templates/job.md`）并询问是否方便发简历 → 对方同意后 `boss action request-attachment-resume`（额度 ≤5/天）
7. 不合适的：`boss action not-fit`
8. 重要信息记录到 `logs/notes.md`

### 路线 B：推荐列表筛选 → 打招呼（消耗每日次数，默认不主动执行）

1. 先确认用户明确指示，且 `scripts/quota.mjs` 确认今日 greet 额度
2. `scripts/scan-recommend.mjs [岗位关键字]` 读取推荐列表（只读，自动同姓名去重，输出结构化摘要：薪资/经验/学历/优势）
3. 按「路线 B 评估标准」筛选
4. 用 `scripts/batch-greet.mjs --limit N --execute` 执行（内置限速与 dry-run），**不要**手动循环调用 greet
5. 打招呼话术从 `templates/greetings.md` 按对方信息（经验/技能关键词）个性化选取

### 流程三：主动搜索（低频）
- `boss search <关键词>` 搜索 → 有目标再考虑打招呼（受每日额度约束）

## 消息内容来源

所有对外发送的文本必须来自 `templates/` 目录（公司介绍、岗位介绍、FAQ、场景话术），不得凭空编造公司信息。涉及不确定的事实（薪资、福利、规模），优先引用模板中已有内容；模板没有的，向用户询问，不猜测。

## 脚本用法

```
node ~/.config/opencode/skills/boss-recruiting/scripts/check-env.mjs [--full]   # 环境自检（--full 含登录态验证）
node ~/.config/opencode/skills/boss-recruiting/scripts/daily-scan.mjs      # 路线A第一步：读取未读候选人（只读）
node ~/.config/opencode/skills/boss-recruiting/scripts/scan-recommend.mjs [岗位]  # 路线B第一步：读取推荐列表（只读，自动去重）
node ~/.config/opencode/skills/boss-recruiting/scripts/reply.mjs --to "姓名|话术" --execute   # 给指定候选人发消息（自动重试+限速）
node ~/.config/opencode/skills/boss-recruiting/scripts/batch-greet.mjs --limit 3          # 打招呼 dry-run
node ~/.config/opencode/skills/boss-recruiting/scripts/batch-greet.mjs --limit 3 --execute  # 实际执行（限速内置）
node ~/.config/opencode/skills/boss-recruiting/scripts/quota.mjs           # 查看今日额度
```

脚本内置约束：工作时段检查（9:00-19:00）、每日额度检查、随机延迟、连续失败 2 次熔断。单人会话内的 send/chat 等操作由 agent 按本文件铁律执行（随机延迟 + 拟人化）。

## 日志

每次操作后追加到 `logs/operations.log`，格式：`时间 | 命令 | 结果摘要`。批量操作记录 `logs/daily-<YYYYMMDD>.log`（quota.mjs 据此统计今日额度）。

## 目录结构

```
templates/             # 本地实例（公司/岗位/话术，gitignore 不入库；首次使用从 templates.example/ 复制并经 bootstrap 填充）
templates.example/     # 占位模板（随仓库分发，结构说明）
templates/company.md    # 公司背景（对外口径，含待确认字段）
templates/job.md        # 岗位信息唯一权威来源（换岗位只改这里）
templates/faq.md        # 常见问题应答
templates/greetings.md  # 打招呼话术
templates/messages.md   # 场景消息模板
scripts/check-env.mjs   # 环境自检（Node/boss-cli/Chrome/模板/登录态）
scripts/lib.mjs         # 公共库（boss 调用、节流、额度、日志）
scripts/daily-scan.mjs  # 路线A第一步：未读扫描（只读）
scripts/scan-recommend.mjs # 路线B第一步：推荐列表扫描（只读，自动去重）
scripts/reply.mjs       # 路线A终点：给指定候选人回复（chat 自动重试、send 熔断、限速）
scripts/batch-greet.mjs # 路线B终点：批量打招呼（内置限速，默认 dry-run）
scripts/quota.mjs       # 今日额度查询
logs/                   # 操作日志（gitignore，不入库）
```
