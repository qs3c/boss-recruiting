# boss-recruiting

[opencode](https://opencode.ai) skill：用 [boss-cli](https://github.com/joohw/boss-cli) 自动化 Boss直聘 B 端招聘流程（候选人筛选、回复消息、批量打招呼），专为 AI Agent 编排设计。

## 特性

- **两条筛选路线**
  - 路线 A：未读列表 → 消息初筛 → chat 人才摘要复筛 → 回复
  - 路线 B：推荐列表 → 结构化信息评估 → 打招呼
- **风控优先**：随机延迟、每日操作限额、工作时段限制、连续失败熔断，模拟真人操作节奏
- **开箱即用**：首次使用自动检测环境（缺 boss-cli 会代为安装）、对话式 bootstrap 引导补齐公司/岗位/话术模板
- **内容与流程分离**：换公司/换岗位只需改 `templates/` 下 5 个 Markdown 模板，流程与脚本完全复用

## 安装

放到 opencode 的全局 skill 目录：

```bash
git clone https://github.com/qs3c/boss-recruiting.git \
  ~/.config/opencode/skills/boss-recruiting
```

Windows 对应路径：`%USERPROFILE%\.config\opencode\skills\boss-recruiting`

依赖（首次使用时 agent 会引导自动处理）：

- Node.js ≥ 18
- boss-cli：`npm install -g @joohw/boss-cli@latest`
- 本机 Chrome + `boss login` 扫码登录一次

## 使用

在 opencode 里直接说：

- 「处理今天的候选人」→ 路线 A：扫描未读 → 筛选 → 回复
- 「从推荐里找人打招呼」→ 路线 B：读推荐列表 → 筛选 → 打招呼
- 「重新配置招聘信息」→ 重新走 bootstrap 引导

也可以直接跑脚本：

```bash
node scripts/check-env.mjs --full    # 环境自检（含登录态）
node scripts/daily-scan.mjs          # 扫描未读候选人（只读）
node scripts/scan-recommend.mjs      # 扫描推荐列表（只读，自动去重）
node scripts/quota.mjs               # 今日额度查询
```

## 目录结构

```
SKILL.md               # 规则文档：环境准备、bootstrap、风控铁律、评估标准、工作流
templates.example/     # 占位模板（随仓库分发）
templates/             # 本地实例（首次使用时从 example 复制，经 bootstrap 填充；gitignore 不入库）
scripts/               # 安全执行层（自检/扫描/回复/打招呼/额度）
logs/                  # 操作日志（gitignore，不入库）
```

## 首次使用

Clone 后直接在 opencode 里说「处理今天的候选人」即可，agent 会自动完成：

1. 环境自检（缺 Node.js / boss-cli 会征得同意后代为安装）
2. 从 `templates.example/` 复制模板并对话式引导填充（最小 4 问，约 1 分钟；也可选标准配置约 10 问）
3. `boss login` 扫码登录
4. 开始执行任务

不需要事无巨细准备资料——提供关键信息和大致方向，AI 会起草完整模板，确认后写入。

## 风险提示

自动化操作 Boss直聘存在账号风控风险。本 skill 的所有设计（限额、延迟、时段、熔断）都为了降低该风险，但请自行评估并对自己的账号负责。打招呼、在线简历预览等操作消耗平台每日次数，请谨慎使用。

## License

MIT
