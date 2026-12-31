# aztack/skills

[English](./README.md) | 中文

个人 Agent Skills 仓库，覆盖日常软件工程、小学数学辅导、深度阅读可视化、思维建模与自主学习五类场景。仓库通过 `.claude-plugin/marketplace.json` 显式声明对外发布的 skill，支持使用 `npx skills` 单个或全量安装。

## 安装方式

查看已发布 skill 列表：

```bash
npx skills add aztack/skills --list
```

安装单个 skill（以 `commit-grouped` 为例）：

```bash
npx skills add aztack/skills --skill commit-grouped
```

安装全部已发布 skill：

```bash
npx skills add aztack/skills --skill '*'
```

指定目标 agent 非交互安装（如 Codex），或从本地克隆目录安装：

```bash
npx skills add aztack/skills --skill relay -a codex -y
npx skills add . --skill relay -a codex -y
```

> 如通过 SSH 访问（或私有 fork），将来源替换为 `git@github.com:aztack/skills.git`。

## Skill 目录

所有已发布 skill 均在 [`.claude-plugin/marketplace.json`](./.claude-plugin/marketplace.json) 中注册，并按领域分目录存放于 `skills/` 下。

### Engineering（`skills/engineering/`）

| Skill | 说明 |
| --- | --- |
| [`az-pref`](./skills/engineering/az-pref/SKILL.md) | 个人产品、UI/UX、交互与研发默认偏好，适用于桌面应用、插件与交互式界面开发。 |
| [`commit-grouped`](./skills/engineering/commit-grouped/SKILL.md) | 基于项目配置的 Git 分组提交助手，按自定义 Scope 与顺序拆分为多个 Conventional Commit。 |
| [`macos`](./skills/engineering/macos/SKILL.md) | macOS 原生开发实战手册，覆盖 Swift、SwiftUI、AppKit、LaunchServices、CGEventTap、Accessibility 与悬浮 `NSPanel`。 |
| [`mr-msg`](./skills/engineering/mr-msg/SKILL.md) | 基于两个 Git 引用之间的提交记录生成简洁的 Markdown MR 摘要。 |
| [`rebase-push`](./skills/engineering/rebase-push/SKILL.md) | 安全地将分支 rebase 到最新目标分支（默认 `develop`）并强推，强制推送前记录旧 SHA 并输出回滚命令。 |
| [`relay`](./skills/engineering/relay/SKILL.md) | 主会话与新会话/高档位会话之间的双向最小上下文接力（`out` / `in`），避免污染主会话上下文与 KV cache。 |
| [`shell-startup-opt`](./skills/engineering/shell-startup-opt/SKILL.md) | 排查与优化交互式 Shell 启动慢的系统化流程。 |

### Parenting（`skills/parenting/`）

| Skill | 说明 |
| --- | --- |
| [`math-exam-paper-generator`](./skills/parenting/primary-school/math/math-exam-paper-generator/SKILL.md) | 小学数学单元测试卷端到端出题总控，输出可 A4 打印的学生卷、标准答案、五段式家长详解与错因诊断表。 |
| [`math-exam-print-layout`](./skills/parenting/primary-school/math/math-exam-print-layout/SKILL.md) | 自包含 A4 打印排版 HTML/PDF 试卷模板，附带 Playwright 逐页溢出校验脚本。 |
| [`primary-math-error-patterns`](./skills/parenting/primary-school/math/primary-math-error-patterns/SKILL.md) | 人教版小学数学分单元知识点、儿童易错点（A–F）、干扰项构造规则与错因代码体系（A–L）。 |

### Reading（`skills/reading/`）

| Skill | 说明 |
| --- | --- |
| [`deep-book`](./skills/reading/deep/deep-book/SKILL.md) | 将代码仓库、电子书或文档集提炼为基于 `deepbook-kit` 的离线交互式 GitBook 风格 HTML 书籍，支持 AI 追问与修订回传。 |
| [`doc-visual-reader`](./skills/reading/doc-visual-reader/SKILL.md) | 为飞书文档生成单文件离线 HTML 渐进式认知演进图，带段落级原文引证与审计抽屉。 |
| [`extract-core-prototype`](./skills/reading/extract-core-prototype/SKILL.md) | 将复杂代码库提炼为独立可运行的最小核心原型（`mini-X`），保留真实架构不变量。 |
| [`pdf-visual-reader`](./skills/reading/pdf-visual-reader/SKILL.md) | 为 PDF 书籍或长文档生成单文件离线 HTML 渐进式认知图，带页码引证。 |
| [`repo-visual-reader`](./skills/reading/repo-visual-reader/SKILL.md) | 基于真实文件、符号、提交与 diff 生成代码仓库离线 HTML 架构演进图。 |

### Thinking（`skills/thinking/`）

| Skill | 说明 |
| --- | --- |
| [`deep-thinking-guide`](./skills/thinking/deep-thinking-guide/SKILL.md) | 基于已有资料或 `knowledge-theorizer` 分析结果，用树状编号梳理思考主题（Topic，附找题方法）与路径（Path），以大白话一步步陪你深思并逐步培养独立思考方法。 |
| [`knowledge-theorizer`](./skills/thinking/knowledge-theorizer/SKILL.md) | 将零散、仍在演化的笔记、文章与前沿动态抽象为多视角系统化理论框架，支持坐标系选型与双图互补（Mermaid / 信息图）、必然性溯源与可证伪的演化观察信号。 |

### Learning（`skills/learning/`）

从 `learn` 开始，也可单独安装任一项。试用时可以说「给我五分钟，带我读这份方案并练习一次评审。先让我判断，再给反馈。」

| Skill | 说明 |
| --- | --- |
| [`build-model`](./skills/learning/build-model/SKILL.md) | 用具体例子、状态变化和反例构建心智模型。 |
| [`check-understanding`](./skills/learning/check-understanding/SKILL.md) | 用独立推演或实际操作定位理解缺口。 |
| [`extract-rule`](./skills/learning/extract-rule/SKILL.md) | 对照案例与反例，提炼可复用的判断规律。 |
| [`knowledge-ledger`](./skills/learning/knowledge-ledger/SKILL.md) | 在独立私有仓库或本地目录按主题记录学习证据与复习日期。 |
| [`learn`](./skills/learning/learn/SKILL.md) | 按目标、时间与作答情况调度学习活动，日常入口。 |
| [`read-map`](./skills/learning/read-map/SKILL.md) | 一屏看清原文主线、限定条件与精读位置。 |
| [`spaced-review`](./skills/learning/spaced-review/SKILL.md) | 用未见任务做间隔复测，按表现调整下次复习日期。 |
| [`test-transfer`](./skills/learning/test-transfer/SKILL.md) | 用陌生情境、近似反例和混合任务检验迁移能力。 |
| [`visualize-knowledge`](./skills/learning/visualize-knowledge/SKILL.md) | 用逐步构图和离线交互实验引导预测与验证。 |

个人账本单独存放在私有仓库或指定的本地目录。详见[存储与同步](./skills/learning/knowledge-ledger/references/private-store.md)和[验收场景](./evals/learning/scenarios.md)。

## 仓库结构

```text
.
├── .agents/skills/                # 仅用于本仓库维护的本地元 skill（create-skill、import-skill）
├── .claude-plugin/
│   └── marketplace.json           # npx skills / 插件安装清单
├── .commit-grouped.json           # 按顶层目录划分的分组提交配置
├── CLAUDE.md / AGENTS.md          # 仓库维护约定
└── skills/
    ├── engineering/               # 日常研发与 Git 工作流（已发布）
    ├── parenting/                 # 育儿与小学学科辅导（已发布）
    ├── reading/                   # 深度阅读可视化与提炼（已发布）
    ├── thinking/                  # 知识理论化与思维建模（已发布）
    ├── learning/                  # 自主学习、练习与知识迁移（已发布）
    ├── misc/                      # 低频留存，默认不发布
    ├── in-progress/               # 公开草稿/beta，不入发布清单
    └── deprecated/                # 已废弃，不入发布清单
```

## 仓库维护与新增 Skill

在本仓库内工作时，可直接调用 `.agents/skills/` 下的两个本地元 skill（均带 `metadata.internal: true`，不会被 `npx skills add` 对外暴露）：

- **`create-skill`**：在合适分类中从零设计、编写新 skill 并完成注册与验证。
- **`import-skill`**：从外部目录、URL 或粘贴文本导入已有 skill，自动做路径可移植性适配、归类与注册。

日常维护约定：

- skill 目录名与 YAML frontmatter 的 `name` 保持完全一致（小写 kebab-case）。
- `scripts/`、`references/`、`assets/` 一律相对当前 skill 目录引用，不硬编码 `.agents/skills/...` 或本机绝对路径。
- 新增、重命名或下线已发布 skill 时同步更新 `.claude-plugin/marketplace.json`；新增顶层分类时同步更新 `CLAUDE.md` 与 `.commit-grouped.json`。
- 改动后运行 `npx skills add . --list` 确认发现结果符合预期。

## License

MIT
