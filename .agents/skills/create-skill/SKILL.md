---
name: create-skill
description: 在当前 skills 仓库的合适分类目录中从零设计并创建新的 skill（无合适分类时新建分类），按渐进式披露组织文件并同步注册到 .claude-plugin/marketplace.json。适用于“新建一个 skill”、“帮我写一个 xxx skill”、“把这套工作流沉淀成 skill”等场景。不适用于导入外部或用户已粘贴好的现成 skill（应使用 import-skill）。
metadata:
  internal: true
---

# Create Skill

在当前 `aztack/skills` 仓库中从零设计、编写、注册并验证一个新的 skill。

## 边界

- **先查重再新建**：动手前检查 `skills/` 与 `.claude-plugin/marketplace.json`。若已有职责高度重叠的 skill，先说明并确认是扩展现有 skill 还是新建。
- **只写高信号内容**：假设模型本身已具备通用工程能力，只保留真正改变决策的流程、约束、边界与领域知识，避免空泛说教与臆测的边缘情况。
- **不自动提交**：除非用户明确要求，不执行 `git commit` 或 `git push`。

## 创建流程

### 1. 明确需求与触发边界

从用户输入和上下文中提炼 4 件事：

1. **目标**：这个 skill 解决什么具体问题、交付什么结果。
2. **触发与排除**：什么请求该触发它，哪些相似请求不该误触。
3. **调用策略**：默认允许模型按 `description` 自动触发；仅当工作流含高风险/强显式动作（如提交、强推）或用户明确要求手动触发时，添加 `disable-model-invocation: true`。
4. **语言**：根据 skill 的目标使用场景与用户语言选择中文或英文。

信息充分时直接推进；仅当关键目标、边界或交付形式存在明显分歧时提出最小必要问题。

### 2. 确定目录、命名与发布状态

先读取 `CLAUDE.md`、`skills/` 目录树、`.claude-plugin/marketplace.json` 与 `.commit-grouped.json`：

- **命名**：使用简短、语义明确的小写 kebab-case；**目录名必须与 frontmatter `name` 完全一致**。
- **分类选择**：
  - 发布分类（需注册到 `marketplace.json`）：`engineering/`、`parenting/`（支持子目录如 `primary-school/{common,english,math}/`）、`reading/`（支持嵌套分组如 `deep/`）等现有业务分类。
  - 非发布分类（默认不注册）：`in-progress/`（beta/迭代中）、`misc/`（低频留存）。
  - 新建分类：现有分类都不贴合时，新建小写 kebab-case 顶层目录 `skills/<new-bucket>/`，并同步更新 `CLAUDE.md`、`.commit-grouped.json`（`scopes` 与 `order`，插入到 `misc` 之前）以及 `.claude-plugin/marketplace.json`（若需发布则新增 `"source": "./"`、`"strict": false` 的 plugin 项）。

### 3. 按渐进式披露设计目录结构

采用最小完整结构，按实际需要创建子目录，不建空目录、不附带冗余 `README.md`：

- `SKILL.md`（必需）：精炼的入口文档，放核心目标、边界、主流程、决策规则与指向附属资源的路由。
- `references/`（按需）：仅在存在较长规范、schema、检查清单或分模式指引时拆分，并在 `SKILL.md` 中明确何时读取，不重复内容。
- `scripts/`（按需）：仅在存在重复编写或需确定性执行的自动化步骤时提供；优先使用标准库/已有依赖。
- `assets/`（按需）：输出模板或静态素材文件。
- `agents/openai.yaml`（按需）：仅在需要 UI 展示字段或 `policy.allow_implicit_invocation: false` 等策略时添加。

### 4. 编写文件并遵循可移植性约定

- **Frontmatter**：必填非空 `name` 与高区分度 `description`（概括能力 + 适用场景 + 必要排除项）；可按需添加 `tags`。发布到 `skills/` 下的 skill 不要写 `metadata.internal: true`。
- **路径可移植**：所有对 `scripts/`、`references/`、`assets/` 的引用一律相对当前 skill 目录，禁止硬编码 `.agents/skills/...`、`.claude/skills/...` 或本机绝对路径（`/Users/...`）。
- **脚本权限**：若脚本会直接执行，赋予可执行权限（`chmod +x`）。

### 5. 注册与同步元数据

- 发布分类 skill：在 `.claude-plugin/marketplace.json` 对应 plugin 的 `skills` 数组中加入 `"./skills/<relative-path>"`（保持按字母序排列）。
- 非发布分类 skill：默认不写入 `marketplace.json`。
- 若新建了顶层分类，确认 `CLAUDE.md`、`.commit-grouped.json`、`.claude-plugin/marketplace.json` 三处已同步。

### 6. 验证与汇报

1. 校验修改过的 JSON 文件（`.claude-plugin/marketplace.json`、`.commit-grouped.json`）语法合法。
2. 若新建了 `scripts/`，运行一次真实冒烟测试确认执行通过。
3. 运行 `npx skills add . --list`：
   - 发布类 skill 应出现在预期 plugin 分组下且 `name`/`description` 显示清晰；
   - 非发布类 skill 不应出现在发现列表中。
4. 向用户简明汇报：创建的文件清单、分类与发布状态、验证结果。
