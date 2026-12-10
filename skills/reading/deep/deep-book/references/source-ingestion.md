# 多源资料摄取指南（代码仓库 / 电子书 / 大量文档 / 文本语料）

在动手写 `book.json` 之前，先把不同格式的原始资料**只读、无损、带精确出处定位**地读进来。

---

## 1. 代码仓库 (`source.kind = "repo"`)

1. 记录基线元信息：
   ```bash
   git branch --show-current
   git rev-parse --short HEAD
   ```
2. 若仓库存在 `.codegraph/`，优先用 `codegraph explore` / `codegraph node` 定位核心符号与调用图。
3. 否则从入口文件（`main` / CLI / HTTP Router / Service Bootstrap / Manifest）出发，结合 `rg --files` 和 `rg -n` 顺着真实调用链与数据流向下阅读。
4. 证据出处统一写 `相对路径:L起-L止`（如 `pkg/sched/dag.go:L42-L67`）。

---

## 2. 电子书 (`source.kind = "ebook"`)

支持本地 PDF、EPUB、DOCX、HTML、Markdown、TXT 等格式。**绝不把 500 页全文一次性硬塞进上下文**，采用**「目录摸底 → 分章抽取要点 → 跨章聚类分层」**的 Map-Reduce 流程：

### 2.1 按格式抽取纯文本与章节定位（写入 `/tmp/deepbook-ingest/` 临时目录）

- **Markdown / TXT**：直接按 `#` / `##` 标题或章节正则分段读取。
- **EPUB（标准 ZIP + XHTML，Python 标准库零依赖即可拆）**：
  ```python
  import zipfile, xml.etree.ElementTree as ET, re
  from pathlib import Path
  # 读取 META-INF/container.xml -> OPF spine 顺序 -> 逐章提取纯文本与标题
  ```
- **DOCX（标准 ZIP + `word/document.xml`，Python 标准库零依赖即可拆）**：
  读取 `word/document.xml`，按段落样式（`Heading1`/`Heading2`）还原章节层级与纯文本。
- **PDF**：
  - 优先用环境中的 `pdftotext`（poppler）或 Python `pypdf` / `pymupdf` 按页抽取（保留 `[p.12]` 页码标记！）；
  - 或用 `read_file` 对 PDF 分页分段阅读。
- **MOBI / AZW / RTF**：若本机安装了 Calibre (`ebook-convert`) 或 `textutil`（macOS 自带），先在临时目录转成 `.txt` / `.html` 再拆章。

### 2.2 长书 Map-Reduce 蒸馏法
1. **先建目录地图**：抽取全书目录、前言、结语，弄清作者的核心问题与全书主线。
2. **分块做带出处的笔记**：把全书按 3–6 个自然主题块（可用并行 subagent 分块阅读）提炼：核心概念、底层原理、关键案例、金句原文 + 精确出处（如 `第 3 章 §3.1 · p.79`）。
3. **跨章重构逻辑层**：打破原书线性章节顺序，按认知依赖重组成 3–6 个清晰逻辑层，写入 `book.json`。

---

## 3. 大量文档 / 知识库 / 飞书文档集合 (`source.kind = "docs"`)

适用场景：文件夹内数十篇 Markdown/PDF/Word、Obsidian Vault、团队 Wiki、RFC 目录、多篇飞书云文档等。

1. **文档清点（Inventory）**：
   - 本地文件夹：用 `rg --files` 或 Python 列出所有文档、标题、字数、修改时间；
   - 飞书文档 / 知识库：先调用已安装的 `lark-doc` / `lark-wiki` / `lark-drive` 技能读取正文与目录，保存到本地临时工作目录。
2. **去重、聚类与时间线校对**：
   - 识别哪些是核心主文档、哪些是过时旧稿或重复会议记录；
   - 把分散在多篇文档中的同一主题归拢到同一个知识层下。
3. **显式记录跨文档冲突**：
   - 多文档集合最常见的问题是“文档 A 说用方案 X，文档 B 说已切到方案 Y”。
   - 严禁自行抹平冲突！在相关章节用 `callout(warning)` 点出分歧，并在 `tradeoffs` 章集中列出冲突矩阵（标注两篇文档各自出处与日期），方便读者直接追问确认。
4. 证据出处统一写 `《文档名》§小节名` 或 `relative/path.md#heading`。

---

## 4. 播客/会议逐字稿、课程笔记、调研访谈、财报 (`source.kind = "corpus"`)

1. 先清洗口语噪声与寒暄，按议题/论点切分片段，保留时间戳（如 `[14:20]`）或发言人/文档页码。
2. 区分**客观事实/数据**（`verified`）、**嘉宾/作者观点**（注明归属）、与**尚待验证的假设**（`inferred`/`gap`）。
3. 用 `quote` 块保留最关键的原始数据句或核心发言原话，用 `table` 对比不同观点或指标趋势，用 `flow-walkthrough` 还原核心因果逻辑或决策过程。
