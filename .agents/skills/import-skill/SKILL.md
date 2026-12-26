---
name: import-skill
description: 将外部来源（本地文件/目录、GitHub/URL、压缩包）或用户直接粘贴的内容导入当前 skills 仓库的合适分类目录（无合适分类时新建分类），按仓库规范做可移植性适配并同步注册到 .claude-plugin/marketplace.json。适用于“导入 skill”、“把这个 skill 收录进仓库”、“把这段 prompt/SKILL.md 放进 skills/”等场景。不适用于从零设计编写全新 skill（应使用 create-skill）。
metadata:
  internal: true
---

# Import Skill

将已有 skill 内容（外部目录、链接或用户粘贴的文本）安全、可移植地收录到当前 `aztack/skills` 仓库中，放到合适分类并完成注册与验证。

## 边界

- **只做导入与必要适配**：保留原 skill 的核心流程与意图，不擅自大幅改写；仅补齐 frontmatter、修复可移植性路径、清理垃圾或敏感内容，或按用户明确要求做裁剪。
- **冲突不静默覆盖**：若 `skills/` 或 `.claude-plugin/marketplace.json` 中已存在同名 skill，停下来询问用户是更新覆盖、重命名导入还是取消。
- **不自动提交**：除非用户明确要求，不执行 `git commit` 或 `git push`。

## 仓库分类与同步规则

导入前先读取 `CLAUDE.md`、`skills/` 目录树、`.claude-plugin/marketplace.json` 与 `.commit-grouped.json`，以当前仓库为准。

- **发布分类**（需注册到 `.claude-plugin/marketplace.json`）：`engineering/`、`parenting/`（支持子目录如 `primary-school/{common,english,math}/`）、`reading/`（支持嵌套分组如 `deep/`），以及其他已发布业务分类。
- **非发布分类**（默认不注册到 `marketplace.json`）：`in-progress/`（公开草稿/beta）、`misc/`（低频留存）、`deprecated/`（已废弃）。
- **新建分类**：现有分类均不贴合时，新建小写 kebab-case 顶层目录 `skills/<new-bucket>/`，并同步更新：
  1. `CLAUDE.md`：补充该分类说明。
  2. `.commit-grouped.json`：在 `scopes` 新增 `{ "name": "<bucket>", "patterns": ["skills/<bucket>/"] }`，并在 `order` 的 `misc` 之前插入 `"<bucket>"`。
  3. `.claude-plugin/marketplace.json`：若为发布分类，新增 plugin 项（`"source": "./"`、`"strict": false`）。

## 导入流程

### 1. 获取并盘点来源

按来源类型读取内容并列出待导入文件（`SKILL.md` 及可选的 `scripts/`、`references/`、`assets/`、`agents/`）：

- **用户粘贴内容**：支持完整 `SKILL.md`、无 frontmatter 的 Markdown/prompt 文本，或多段文件内容。
- **本地路径**：支持单个 `.md` 文件、skill 目录，或 `.zip`/`.skill` 压缩包。
- **远端来源**：GitHub 仓库/目录/raw 链接或网页内容；只拉取 skill 所需文件，上游有 `LICENSE` 或作者署名时予以保留。

过滤掉不应入库的文件：`node_modules/`、`.git/`、`.DS_Store`、`__pycache__/`、`skill.metadata.json`、临时构建产物，以及任何个人 token/密钥。

### 2. 规范化名称与 Frontmatter

- 确定小写 kebab-case 名称，确保 **skill 目录名与 frontmatter `name` 完全一致**（保证 `npx skills add <repo> --skill <name>` 稳定命中）。
- 确保 `SKILL.md` 包含合法 YAML frontmatter，且 `name` 与 `description` 均为非空字符串；`description` 写清功能、触发时机及必要的排除条件。
- 若用户粘贴的是纯指令文本且缺少 frontmatter，补齐 frontmatter，尽量保持正文原意。
- 若导入到发布分类且原文件带有 `metadata.internal: true`，移除该标记（否则 `npx skills` 会隐藏该 skill）。
- 检查是否存在同名或路径冲突；有冲突先向用户确认。

### 3. 选定分类并写入文件

- 优先归入现有最贴合的分类（或既有二级子目录）；用户明确表示仍在试用/低频备选时，放入 `in-progress/` 或 `misc/`。
- 分类无明显歧义时直接按推荐路径写入；仅在分类归属、新建分类名或是否发布存在实质不确定性时询问用户。
- 不创建空的 `scripts/`、`references/`、`assets/` 占位目录。

### 4. 可移植性与卫生适配

- 检查 `SKILL.md`、`references/` 与 `scripts/`：将硬编码的 agent 安装路径（`.agents/skills/...`、`.claude/skills/...`、`~/.codex/skills/...`）和本机绝对路径（如 `/Users/...`）改为相对当前 skill 目录的路径（`scripts/...`、`references/...`、`assets/...`）。
- 核对 `SKILL.md` 中引用的相对路径文件均已存在，无断链。
- 若包含直接执行的脚本，确保保留或设置可执行权限（`chmod +x`）。

### 5. 注册与元数据同步

- 发布分类 skill：在 `.claude-plugin/marketplace.json` 对应 plugin 的 `skills` 数组中加入 `"./skills/<relative-path>"`（保持数组按字母序整洁排列）。
- 非发布分类（`in-progress/`、`misc/`、`deprecated/`）：默认不写入 `marketplace.json`，除非用户明确要求发布。
- 若新建了顶层分类，同步更新 `CLAUDE.md`、`.commit-grouped.json` 与 `.claude-plugin/marketplace.json`。

### 6. 验证与汇报

1. 校验修改过的 JSON 文件（`.claude-plugin/marketplace.json`、`.commit-grouped.json`）语法合法。
2. 运行 `npx skills add . --list`：
   - 发布类 skill 应出现在预期 plugin 分组下；
   - 非发布类 skill 不应出现在发现列表中。
3. 向用户简明汇报：最终路径、分类决策（含是否新建分类）、导入期间做的适配改动、验证结果。
