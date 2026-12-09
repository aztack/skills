---
name: deep-book
description: >-
  Deeply analyze ANY text-convertible knowledge source — code repositories (DeepWiki-style),
  e-books (PDF/EPUB/DOCX/TXT/Markdown), large document collections (wikis, RFCs, Feishu docs,
  papers, notes), or transcripts/reports — and distill it into an offline, interactive,
  GitBook-style book (.html) built with the standalone `deepbook-kit` engine.
  Designed for high-altitude comprehension and long-term memory: opens with a simplified
  global layered map, followed by layer-by-layer chapters (each opening with a 30-second
  mental model and its own interactive layer diagram), cross-layer flow/reasoning
  walkthroughs, and grounded code or verbatim quote citations. Supports local persistence
  of comments, follow-up questions, and revision requests, plus a built-in AI Follow-up
  & Book Revision round-trip (`[DEEPBOOK-FOLLOWUP]`, `[DEEPBOOK-REVISION]`, or legacy
  `[ARCHBOOK-FOLLOWUP]` / `[ARCHBOOK-REVISION]`) and zero-AI reader UI upgrades.
  Use when the user asks to deeply analyze/distill a repo, e-book, doc folder, or corpus
  into a layered GitBook / architecture book / study guide, or sends back a book + prompt
  to ask follow-up questions or revise it.
---

# Deep Book — 通用深度精读与架构书技能（类 GitBook 可交互 HTML）

把**任何可转化为文字的复杂资料**（代码仓库、电子书、大量文档/知识库、论文集、访谈逐字稿、技术规范）提炼成一本**有高度、易理解、好记忆、可下钻、可批注、可迭代修订**的离线可交互 GitBook（单文件 `.html`）。

**全书终极标准（白板测试）**：
> 看完全书，脑中留下一张**简化的全局分层心智图**；日后想查任意细节，翻开对应层的章节就能直达本层结构图、核心机制与一手出处证据；随时划词或点图评论追问，把提示词和书发回给 AI 即可继续深挖并直接修订这本书。

---

## 与独立引擎 `deepbook-kit` 的边界与定位

本 skill **只负责深度阅读、认知压缩、内容写作与 AI 改书编排**；GitBook 阅读器前端（CSS/JS/SVG）、打包校验、抽取与升级工具全部托管在同级独立引擎目录 **`../deepbook-kit`** 中，方便独立开发功能、修 Bug 并无损升级所有历史书籍。

执行命令前先解析 `DEEPBOOK_KIT` 绝对路径（按优先级，解析软链后的真实目录 `realpath`）：
1. 环境变量 `$DEEPBOOK_KIT_DIR`；
2. 当前 `SKILL.md` 真实所在目录的同级路径 `<REAL_SKILL_DIR>/../deepbook-kit`；
3. 当前 `SKILL.md` 同目录下的 [config.json](config.json) 中的 `deepbookKitDir` 字段（若为相对路径则相对 `<REAL_SKILL_DIR>` 解析）。

所有构建/校验/抽取/升级均通过零依赖 Python 3 CLI 调用：
```bash
python3 "<DEEPBOOK_KIT>/cli/deepbook.py" <subcommand> ...
```
书稿 JSON 契约以 `<DEEPBOOK_KIT>/schema/book-schema.md` 为唯一真相源，示例见 `<DEEPBOOK_KIT>/examples/`（含代码仓库示例 `sample-repo-book.json` 与电子书示例 `sample-ebook-book.json`）。

---

## 运行模式判断

根据用户输入进入三种模式之一：

1. **模式一：新书生成模式（Create Mode）** — 对指定代码仓库、电子书、文档目录或文字资料做深度分析并生成可交互 GitBook。
2. **模式二：追问与改书模式（Follow-up / Revision Mode）** — 用户发来 `[DEEPBOOK-FOLLOWUP]` / `[DEEPBOOK-REVISION]`（兼容旧标签 `[ARCHBOOK-*]`）提示词，或附上之前生成的 `.html` / `.json` 书文件要求答疑或修订。
3. **模式三：阅读器升级模式（Upgrade Mode）** — 迭代完 `deepbook-kit` 的前端功能或修完 Bug 后，无损升级已有 `.html` 书文件到新版阅读器（不重跑 AI、保留全部正文与评论）。

---

## 模式一：新书生成模式（Create Mode）

### 第 1 步：识别资料类型并只读摄取（Source Ingestion）

**铁律**：绝不修改用户的原始代码仓库、电子书或文档文件。

确定 `source.kind`（阅读器会自动据此适配全局文案、证据标签与 AI 提示词）：
- `"repo"` — 代码仓库（DeepWiki 架构书）
- `"ebook"` — 电子书 / 专著 / 教材（PDF / EPUB / DOCX / TXT / Markdown）
- `"docs"` — 大量文档 / 知识库 / Wiki / 飞书文档集合 / RFC / 规范集
- `"corpus"` — 论文合集 / 课程讲义 / 播客或会议逐字稿 / 财报调研报告等其他文字资料

具体摄取策略与长资料 Map-Reduce 读法见 [references/source-ingestion.md](references/source-ingestion.md)。核心要求：
- 记录真实的 `source` 元信息（`kind`, `name`, `version`, `ref`, `scope`, `format`, `analyzedAt`）。
- 书里出现的每一条代码路径/行号、原书章节页码、文档小节出处，都必须来自真实读取；未展开或资料未明说的内容必须诚实标为 `inferred` / `blackbox` / `gap`，绝不编造。

### 第 2 步：认知压缩与分层设计（核心灵魂）

写 `book.json` 之前先阅读 [references/distillation-guide.md](references/distillation-guide.md)，严格执行**认知预算**：

- **一句话本质 + 类比 + 3–5 条核心不变量（`mentalModel`）**：让读者 1 分钟抓住全书主干。
- **全局简化分层图（`overview` 章，`layered-stack`）**：
  - 将复杂系统/知识体系切分为 **3–6 个清晰逻辑层**（绝不照抄文件夹字母表或原书碎目录！按抽象层级、依赖方向或认知递进重组）。
  - 每层只放 **2–5 个核心抽象节点**，贯穿全系统的横切主题/约束放右侧 `crossCutting` 纵栏。
- **逐层详解章节（`type: "layer"`，与全局分层 1:1 绑定）**：
  - **每章开头强制包含两件套**：
    1. **30 秒心智卡（`mentalModel`）**：一句话定位 + 核心职责/命题（2–4 条）+ 明确边界/不涵盖什么（1–3 条）+ 一句记忆钩子。
    2. **本层专属可交互结构图（`diagram.kind = "layer-arch"`）**：含上下游关联虚框（`upstream`/`downstream`，点击可跨章跳转）、2–4 列共 4–9 个核心节点；每个节点填好 `summary`、`refs` 与对应小节 `sectionId`（点图节点即可下钻到详解）。
  - 正文根据资料类型选用最贴切的一手证据块：代码仓库用 `code`（`file:lines`），电子书/文档/逐字稿用 `quote`（`source` + `location` 原文引证），辅以 `callout`、`table`、`kv`。
- **跨层串联章（`type: "flows"`）**：用交互步进图（`flow-walkthrough`）把前面各层串成 1–3 条核心主链路（代码请求链路 / 理论推导演练 / 业务审批决策流）。
- **权衡、分歧与边界章（`type: "tradeoffs"`）**：提炼核心取舍、跨文档矛盾、黑盒边界与信息缺口。
- **每章配 2–4 条启发式推荐追问（`suggestedQuestions`）**。

### 第 3 步：校验、构建与验收

1. 把 `book.json` 写到输出或临时目录（不要污染用户的源码仓库），阅读 `<DEEPBOOK_KIT>/schema/book-schema.md` 核对字段。
2. 调用独立引擎校验并构建单文件离线 HTML：
   ```bash
   python3 "<DEEPBOOK_KIT>/cli/deepbook.py" validate "<book.json>"
   python3 "<DEEPBOOK_KIT>/cli/deepbook.py" build "<book.json>" -o "<output-dir>/<bookId>.html"
   ```
   - 有 `ERROR` 必须修复；有认知负荷 `WARN`（如单层节点过多）优先做抽象合并。
3. 核验目标目录/仓库无脏文件；向用户交付最终 `.html` 链接，并附 3–5 行全书心智导览（一句话本质 + 分了哪几层 + 如何划词/点图追问并发回改书）。

---

## 模式二：追问与改书模式（Follow-up / Revision Mode）

当用户发来 `[DEEPBOOK-FOLLOWUP]` / `[DEEPBOOK-REVISION]`（或旧版 `[ARCHBOOK-*]`）提示词，或附上之前生成的 `.html` / `.json` 书文件时：

1. **一键抽取书稿与用户反馈（不要人工通读整份 HTML！）**：
   ```bash
   python3 "<DEEPBOOK_KIT>/cli/deepbook.py" extract "<user-book.html-or-bundle.json>" \
     --book-out "<workdir>/book.json" \
     --state-out "<workdir>/user-state.json" \
     --feedback-out "<workdir>/feedback.md"
   ```
2. **回到原始资料核验事实**：针对 `feedback.md` 里的每条追问、评论与改书建议，重新查阅原始仓库/电子书/文档对应位置核实。
3. **答疑与增量修订**：
   - 若为 `FOLLOWUP`（仅答疑）：在对话中逐条给出带出处的清晰回答，并询问是否需要融进书里。
   - 若为 `REVISION`（追问并改书）：
     1. 先在对话中逐条简明答复每个追问；
     2. 增量修订 `book.json`：把新理解、纠偏、新图节点自然融入对应章节（不要粗暴拼接在末尾破坏认知简洁度），**保持 `bookId` 不变**，递增 `version` 并追加 `changelog`；
     3. 写简短 `replies.json`（`[{"id": "ann-...", "status": "resolved", "aiReply": "..."}]`），运行 `resolve-state` 回填答复（绝不删用户原批注）：
        ```bash
        python3 "<DEEPBOOK_KIT>/cli/deepbook.py" resolve-state "<workdir>/user-state.json" \
          --replies "<workdir>/replies.json" --version <new-version> -o "<workdir>/user-state.json"
        ```
     4. 重新校验并构建新版单文件 HTML：
        ```bash
        python3 "<DEEPBOOK_KIT>/cli/deepbook.py" validate "<workdir>/book.json"
        python3 "<DEEPBOOK_KIT>/cli/deepbook.py" build "<workdir>/book.json" \
          --state "<workdir>/user-state.json" -o "<output-path>"
        ```
     5. 交付新版 `.html` 链接与本版改动摘要。

---

## 模式三：阅读器无损升级（Upgrade Mode）

当在 `deepbook-kit` 中迭代了新功能或修了前端 Bug，希望把以前生成的旧书一键更新到新版阅读器时，**无需重跑 AI**：

```bash
# 单本升级
python3 "<DEEPBOOK_KIT>/cli/deepbook.py" upgrade old-book.html -o new-book.html

# 批量原地升级（保留全部正文、图表与用户评论/AI 答复）
python3 "<DEEPBOOK_KIT>/cli/deepbook.py" upgrade /path/to/books/*.html --in-place
```
