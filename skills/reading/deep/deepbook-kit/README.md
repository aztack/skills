# DeepBook Kit — 独立可迭代的离线 GitBook 知识/架构书引擎

`deepbook-kit` 是一个**完全独立、零第三方依赖、可按语义化版本持续迭代**的离线交互式 GitBook 构建与阅读器项目。

它把「阅读器前端 & 打包/升级工具链」与「AI 提炼方法论 Skill (`deep-book`)」彻底解耦：
- **内容层（`book.json`）**：支持**代码仓库、电子书（PDF/EPUB/DOCX/MD）、大量文档/知识库、论文/逐字稿**等任何可转文字的资料。
- **渲染与交互层（`reader/`）**：模块化 CSS/JS，支持即时开发调试（`deepbook dev`），修完 Bug 或新增功能后，一条命令即可**无损升级过去生成的所有 `.html` 书籍**（`deepbook upgrade`），保留全部正文、评论、追问与 AI 回复！

---

## 目录结构

```text
deepbook-kit/
├── VERSION                  # 阅读器运行时版本号（SemVer）
├── cli/
│   └── deepbook.py          # 零依赖 Python 3 CLI：validate / build / extract / upgrade / resolve-state / export-md / dev
├── reader/                  # 模块化前端源码（改功能/修 Bug 只需改这里）
│   ├── template.html        # 单文件 HTML 壳
│   ├── styles/
│   │   ├── tokens.css       # 浅/深色配色、字体与层色相变量
│   │   ├── layout.css       # GitBook 侧栏、顶栏、阅读列、可拖拽抽屉骨架
│   │   └── components.css   # 架构图、引证卡、代码块、表格、弹窗样式
│   └── src/
│       ├── 01-utils.js      # 安全渲染、剪贴板、按资料类型自适应文案
│       ├── 02-state.js      # localStorage 持久化与跨版本智能合并
│       ├── 03-diagrams.js   # 三大确定性防重叠 SVG 图表引擎
│       ├── 04-blocks.js     # 正文块（markdown / callout / code / quote / table / kv）
│       ├── 05-ai-loop.js    # 「发给 AI 追问/改书」提示词生成与多格式导出
│       └── 06-app.js        # GitBook 导航、全文检索、速记卡、划词批注与事件编排
├── schema/
│   └── book-schema.md       # 通用书籍数据契约（v1）
├── examples/
│   ├── sample-repo-book.json   # 代码仓库架构书示例
│   └── sample-ebook-book.json  # 电子书/文档知识精读书示例
└── tests/
    └── test_deepbook.py     # 自动化单元与闭环回归测试
```

---

## 常用开发与运维命令

### 1. 迭代前端功能 / 修 Bug（实时热重载）

```bash
python3 cli/deepbook.py dev examples/sample-ebook-book.json --port 8765
```

打开 `http://127.0.0.1:8765/`，修改 `reader/styles/*` 或 `reader/src/*` 后直接刷新浏览器即可立刻生效。

### 2. 运行自动化测试

```bash
python3 -m unittest discover -s tests -v
```

### 3. 升级历史生成的旧书（无损升级 UI / Bug 修复）

每次迭代完 `deepbook-kit`（并递增 `VERSION`）后，**无需重跑 AI**，一条命令把旧书升级到最新版阅读器：

```bash
# 单本另存升级
python3 cli/deepbook.py upgrade old-book.html -o upgraded-book.html

# 批量原地升级（原子替换，保留全部正文与评论/追问/AI 答复）
python3 cli/deepbook.py upgrade ~/Books/*.html --in-place
```

### 4. 其他核心 CLI 命令

```bash
python3 cli/deepbook.py validate book.json
python3 cli/deepbook.py build book.json -o my-book.html [--state user-state.json]
python3 cli/deepbook.py extract my-book.html --book-out book.json --state-out state.json --feedback-out feedback.md
python3 cli/deepbook.py resolve-state state.json --replies replies.json --version 2 -o state.json
python3 cli/deepbook.py export-md book.json -o my-book.md
```
