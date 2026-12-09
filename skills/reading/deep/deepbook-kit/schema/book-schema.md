# DeepBook 通用书籍数据契约（Schema v1）

本契约统一支持 **代码仓库 (`repo`)**、**电子书 (`ebook`)**、**大量文档/知识库 (`docs`)** 与 **任意可转文字资料 (`corpus`)**。

---

## 一、`book.json` 顶层字段

```json
{
  "schemaVersion": 1,
  "bookId": "ddia-core-distill",
  "version": 1,
  "updatedAt": "2026-12-09T22:40:00+08:00",
  "title": "数据密集型应用系统设计 · 分层精读本",
  "subtitle": "从单机存储引擎到分布式共识的四层底层心智模型",
  "source": {
    "kind": "ebook",
    "name": "《Designing Data-Intensive Applications》",
    "version": "1st Edition",
    "ref": "Ch1–Ch9",
    "scope": "Part I（单机底座）+ Part II（分布式协同）",
    "format": "EPUB / Markdown",
    "analyzedAt": "2026-12-09"
  },
  "labels": {},
  "mentalModel": {
    "oneLiner": "一切数据系统的本质，都是在“写入性能、读取延迟、容错一致性”三角约束下对日志、索引与复制协议的组合取舍。",
    "analogy": "像修建一座跨海图书馆：单机书架决定找书快不快（L1），多地分馆同步决定断电丢不丢（L2），借还台并发控制决定账本乱不乱（L3），全馆共识规则兜底极端脑裂（L4）。",
    "invariants": [
      "没有免费的读写双优：追加写（LSM）赢在写吞吐，原地更新（B-Tree）赢在点查稳定。",
      "网络分区必然发生，任何分布式协议只能选择在分区时牺牲可用性或牺牲强一致。"
    ],
    "readingOrder": "先读第 0 章全局分层图记住四层演进逻辑，再按 L1 → L4 逐层读每章开头的 30 秒心智卡与本层结构图。"
  },
  "changelog": [
    { "version": 1, "date": "2026-12-09", "summary": "初版成书：提炼全书四层核心架构、跨层演进链路与核心权衡。" }
  ],
  "chapters": []
}
```

### `source.kind` 自适应域文案
- `"repo"`：代码仓库（自动显示「架构定位」「源码实证」「一页架构速记卡」，兼容旧版 `book.repo` 字段）
- `"ebook"`：电子书/专著（自动显示「知识分层」「原文实证」「一页全书速记卡」）
- `"docs"`：大量文档/知识库/Wiki/RFC 合集（自动显示「主题分层」「文档实证」「一页全局速记卡」）
- `"corpus"`：播客逐字稿、课程、访谈、年报等通用文字资料（自动显示「知识分层」「原文实证」「一页全景速记卡」）
- 如需进一步自定义界面文案，可通过顶层 `labels` 对象覆盖任意字段（如 `kindBadge`、`stripLabel`、`cheatTitle`）。

---

## 二、章节结构（`chapters[]`）

- `type: "overview"`（必填 1 篇）：全局心智模型 + `diagram.kind = "layered-stack"`。
- `type: "layer"`（至少 1 篇，建议 3–6 篇）：逐层深度拆解。**每章必须包含 `mentalModel`（30 秒心智卡）与 `diagram.kind = "layer-arch"`（本层内部结构图）**。
- `type: "flows"`（推荐 1 篇）：跨层主链路 / 核心推导步骤 / 业务流程（`diagram.kind = "flow-walkthrough"`）。
- `type: "tradeoffs"`（推荐 1 篇）：核心取舍、跨文档冲突、黑盒与待核实缺口。

配色 `tone`：`"teal"` | `"blue"` | `"indigo"` | `"amber"` | `"rose"` | `"emerald"` | `"slate"`。

---

## 三、三种确定性图表 DSL（零手算坐标）

1. **`layered-stack`（全局分层图）**：`layers[]`（每层绑定 `chapterId`、`badge`、`tone`、`nodes[]`）+ 可选 `crossCutting[]`（贯穿主线/横切能力）+ `flows[]`。节点出处统一用 `refs: ["..."]`（兼容 `files: ["..."]`）。
2. **`layer-arch`（每章开头本层结构图）**：`upstream[]` + `columns[]`（2–4 列，每列 `nodes[]`）+ `downstream[]` + `edges[]`。
   - 节点 `role` 支持技术域（`entry`, `core`, `policy`, `store`, `external`, `blackbox`）与知识/文档域（`concept`, `principle`, `method`, `case`, `metric`, `evidence`, `gap`）。
   - 节点 `confidence`：`"verified"` | `"inferred"` | `"blackbox"` | `"gap"`。
   - 节点 `sectionId` 绑定本章正文小节，点击图节点可直接平滑跳转详解。
3. **`flow-walkthrough`（跨层主链路 / 推演步进图）**：`lanes[]`（复用各层 `id/badge/tone/chapterId`）+ `steps[]`（`actor`, `action`, `payload`, `detail`, `refs`, `failureBranch`）。

---

## 四、正文内容块（`sections[].blocks[]`）

- `markdown`: `{ "type": "markdown", "content": "..." }`
- `callout`: `{ "type": "callout", "variant": "insight|invariant|warning|blackbox|gap|qa", "title": "...", "content": "..." }`
- `code`（代码实证）: `{ "type": "code", "file": "pkg/a.go", "lines": "L10-L32", "lang": "go", "caption": "...", "confidence": "verified", "code": "..." }`
- `quote`（一手原文引证，电子书/文档核心块）:
  ```json
  {
    "type": "quote",
    "source": "《DDIA》第 3 章 · 存储与检索",
    "location": "§3.1 LSM-Tree · p.79",
    "caption": "为什么追加写日志配合 SSTable 能把随机写转为顺序写",
    "confidence": "verified",
    "text": "将随机写转化为磁盘顺序写，同时借助后台合并压缩控制空间放大，是现代写密集型存储引擎的共同基石。"
  }
  ```
- `table`: `{ "type": "table", "caption": "...", "headers": [...], "rows": [[...]] }`
- `kv`: `{ "type": "kv", "title": "...", "items": [{ "key": "...", "value": "..." }] }`
- `diagram`: `{ "type": "diagram", "diagram": { ... } }`

---

## 五、用户批注状态（`user-state.json`）与 AI 回填（`replies.json`）

- 浏览器自动存储在 `localStorage["deepbook:v1:" + bookId]`，导出 HTML 时写入 `<script type="application/json" id="deepbook-user-state">`。
- `replies.json` 格式：
  ```json
  [
    { "id": "ann-xxx", "status": "resolved", "aiReply": "已核对原书第 5 章 p.162……并将补充融入 L2 正文。" }
  ]
  ```
