# `skills/reading/deep` — Deep Book 使用与迭代指南（面向 AI & 维护者）

本目录沉淀了一套**「内容提炼 Skill 与 GitBook 阅读器引擎解耦」**的深度精读系统，适用于**代码仓库、电子书（PDF/EPUB/DOCX/MD）、大量文档/知识库、论文与逐字稿**等一切可转文字资料。

阅读本指南后，AI 应能立刻做到两件事：
1. **正确使用**：用 `deep-book` 产出一本有高度、好记忆、可批注、可回流修订的离线 GitBook；
2. **安全迭代**：在 `deepbook-kit` 中独立新增功能、修复 Bug、编写测试并无损升级历史生成的旧书。

---

## 一、目录边界与架构总览

```text
skills/reading/deep/
├── README.md                  # 本文件：AI 使用与迭代总控手册
├── deep-book/                 # 【AI 方法论 Skill】只管“怎么读、怎么分层压缩、怎么写、怎么改书”
│   ├── SKILL.md               # 技能主入口（已登记到 .claude-plugin/marketplace.json）
│   ├── agents/openai.yaml     # Agent 展示元数据
│   ├── config.json            # 引擎默认相对路径（../deepbook-kit）
│   └── references/
│       ├── distillation-guide.md  # 通用认知压缩、白板测试与分层预算
│       └── source-ingestion.md    # 多源资料只读摄取（Repo / Ebook / Docs / Corpus）
└── deepbook-kit/              # 【独立 GitBook 阅读器与 CLI 引擎】只管“怎么校验、渲染、交互、升级”
    ├── VERSION                # SemVer 阅读器运行时版本号（写入生成的 HTML meta）
    ├── README.md              # 引擎独立说明
    ├── cli/deepbook.py        # 零第三方依赖 Python 3 CLI
    ├── reader/                # 模块化前端源码（构建时内联为单文件离线 HTML）
    │   ├── template.html      # HTML 外壳
    │   ├── styles/            # tokens.css / layout.css / components.css
    │   └── src/               # 01-utils.js ~ 06-app.js
    ├── schema/book-schema.md  # 书稿 JSON 数据契约（唯一真相源）
    ├── examples/              # 仓库示例 + 电子书示例
    └── tests/test_deepbook.py # 自动化单元测试与闭环回归测试
```

**核心解耦契约**：
- `deep-book/` **禁止手写 HTML/CSS/SVG**，只产出符合 `deepbook-kit/schema/book-schema.md` 的结构化 `book.json`，然后调用 `deepbook.py` 编译。
- `deepbook-kit/` **不绑定具体资料领域**，通过 `book.source.kind`（`repo` | `ebook` | `docs` | `corpus`）自动适配文案与证据展示。
- 生成的单文件 `.html` 同时内嵌只读书稿 `#deepbook-source` 与用户批注快照 `#deepbook-user-state`，因此**书本身既是阅读器，也是机器可编辑的源文件**。

---

## 二、给 AI 的使用指南（How to Use）

### 场景 A：对新资料生成一本 Deep Book

1. 阅读 [deep-book/SKILL.md](deep-book/SKILL.md)、[deep-book/references/source-ingestion.md](deep-book/references/source-ingestion.md) 与 [deep-book/references/distillation-guide.md](deep-book/references/distillation-guide.md)。
2. 查阅数据契约 [deepbook-kit/schema/book-schema.md](deepbook-kit/schema/book-schema.md)，必要时参考 [sample-repo-book.json](deepbook-kit/examples/sample-repo-book.json) 或 [sample-ebook-book.json](deepbook-kit/examples/sample-ebook-book.json)。
3. 只读分析目标资料，编写 `book.json`（切记：全局 3–6 层、每章开头必带 30 秒心智卡 + 本层结构图、所有出处真实核验）。
4. 校验并构建单文件 HTML：
   ```bash
   python3 skills/reading/deep/deepbook-kit/cli/deepbook.py validate /tmp/my-book.json
   python3 skills/reading/deep/deepbook-kit/cli/deepbook.py build /tmp/my-book.json -o /path/to/my-book.html
   ```

### 场景 B：处理用户发回的追问 / 改书请求

当用户粘贴 `[DEEPBOOK-REVISION]` / `[DEEPBOOK-FOLLOWUP]`（或旧版 `[ARCHBOOK-*]`）提示词并附上 `.html` 或 `.json` 时：

```bash
# 1. 一键抽书源码、用户批注与待处理反馈（严禁 AI 直接通读几百 KB 的 HTML！）
python3 skills/reading/deep/deepbook-kit/cli/deepbook.py extract <user-book.html> \
  --book-out /tmp/rev/book.json \
  --state-out /tmp/rev/state.json \
  --feedback-out /tmp/rev/feedback.md

# 2. 核验原始资料 → 对话答疑 → 增量修订 /tmp/rev/book.json（保持 bookId 不变、version+1、写 changelog）
# 3. 编写 /tmp/rev/replies.json 回填 AI 答复并标记 resolved
python3 skills/reading/deep/deepbook-kit/cli/deepbook.py resolve-state /tmp/rev/state.json \
  --replies /tmp/rev/replies.json --version 2 -o /tmp/rev/state.json

# 4. 校验并重建新版 HTML
python3 skills/reading/deep/deepbook-kit/cli/deepbook.py validate /tmp/rev/book.json
python3 skills/reading/deep/deepbook-kit/cli/deepbook.py build /tmp/rev/book.json \
  --state /tmp/rev/state.json -o <new-book.html>
```

### 场景 C：无需 AI，批量升级旧书到最新版阅读器

```bash
python3 skills/reading/deep/deepbook-kit/cli/deepbook.py upgrade old-book.html -o new-book.html
# 或批量原地升级
python3 skills/reading/deep/deepbook-kit/cli/deepbook.py upgrade ~/Books/*.html --in-place
```

---

## 三、给 AI 的迭代指南（How to Iterate & Fix Bugs）

当用户要求“给 GitBook 加新功能”“修图表/抽屉/导出 Bug”“优化某类资料的展示效果”时，严格按下面分工与流程改代码：

### 3.1 模块修改定位表（改什么去哪找）

| 需求 / Bug 类型 | 修改目标文件 | 同步更新项 |
|---|---|---|
| 配色、字体、暗黑模式、层色相 | `deepbook-kit/reader/styles/tokens.css` | — |
| 侧栏、顶栏、阅读列、抽屉宽度与响应式 | `deepbook-kit/reader/styles/layout.css` | — |
| 卡片、表格、引证块、弹窗、图表外框样式 | `deepbook-kit/reader/styles/components.css` | — |
| Markdown 解析、按资料类型自适应文案 | `deepbook-kit/reader/src/01-utils.js` | 如新增 `source.kind`，同步更新 `cli/deepbook.py` 与 `schema/book-schema.md` |
| `localStorage` 读写、跨版本状态合并、已读进度 | `deepbook-kit/reader/src/02-state.js` | 严禁破坏旧版 `userState` 向后兼容 |
| SVG 分层图 / 本层图 / 步进图排版与连线路由 | `deepbook-kit/reader/src/03-diagrams.js` | 改完务必做浏览器几何防重叠检查 |
| 正文新内容块（如新增 `timeline` / `diff` / `math`） | `deepbook-kit/reader/src/04-blocks.js` | 同步更新 `VALID_BLOCK_TYPES`、`export-md`、`schema/book-schema.md` |
| AI 追问/改书提示词、HTML/JSON/MD 导出与导入 | `deepbook-kit/reader/src/05-ai-loop.js` | 导出 HTML 必须用 `safeJsonForScript` 转义 `</script>` |
| 导航、全文检索、速记卡、划词浮条、快捷键 | `deepbook-kit/reader/src/06-app.js` | — |
| 校验规则、打包、抽取、旧书升级、热重载 dev 服务 | `deepbook-kit/cli/deepbook.py` | 补对应单元测试到 `tests/test_deepbook.py` |
| AI 提炼策略、分层原则、摄取方式、写作约束 | `deep-book/SKILL.md` 及 `deep-book/references/*` | — |

### 3.2 标准迭代闭环（每次改动必跑）

1. **开启本地热重载预览**：
   ```bash
   python3 skills/reading/deep/deepbook-kit/cli/deepbook.py dev \
     skills/reading/deep/deepbook-kit/examples/sample-ebook-book.json --port 8765
   ```
   编辑 `reader/styles/*` 或 `reader/src/*` 后，浏览器直接刷新 `http://localhost:8765/` 即可实时看到改动。
2. **语法与自动化回归检查**：
   ```bash
   cd skills/reading/deep/deepbook-kit
   # 1) 跑全部 Python 单元与闭环测试（validate / build / extract / resolve-state / upgrade / export-md）
   python3 -m unittest discover -s tests -v

   # 2) 若修改了 reader/src/*.js，额外验证拼接后的完整 JS 语法（如有 node）
   python3 -c 'import sys; sys.path.insert(0, "cli"); import deepbook; open("/tmp/db_chk.js","w").write(deepbook.bundle_runtime_js())' \
     && node --check /tmp/db_chk.js && rm -f /tmp/db_chk.js
   ```
3. **浏览器实测验收（涉及 UI / SVG / 交互改动时必做）**：
   - 验证 `sample-repo-book.json` 与 `sample-ebook-book.json` 两种类型；
   - 确认 0 控制台报错、0 SVG 节点/连线标签重叠、划词与节点批注刷新不丢、`✨ 发给 AI` 导出与深色模式正常。
4. **版本号与向后兼容铁律**：
   - 每次给 `deepbook-kit` 合入可见功能或 Bug 修复，按 SemVer 递增 [deepbook-kit/VERSION](deepbook-kit/VERSION)（修 Bug 升 patch 如 `1.0.1`，加向后兼容功能升 minor 如 `1.1.0`）。
   - **绝对红线**：
     - 保持 `deepbook-kit` 零第三方依赖（仅 Python 3 标准库 + 零外部 CDN 的离线 HTML）；
     - 新增字段一律可选并提供安全默认值，保证旧版 `book.json` 和旧版 `.html` 永远能通过 `deepbook.py upgrade` 无损升级；
     - `book.json` 与 `userState` 内嵌进 HTML 时必须经过 `<` / `>` / `&` 转义，防止源码片段里的 `</script>` 破坏页面；
     - 改完后提醒用户可用 `deepbook.py upgrade` 一键升级已生成的历史书籍。

### 3.3 发布与本机安装说明

- `deep-book` 已在仓库根目录 `.claude-plugin/marketplace.json` 的 `reading` 插件组中注册（`./skills/reading/deep/deep-book`）。
- 若在其他机器单独拷贝 `deep-book` 而未带同级 `deepbook-kit`，只需将环境变量 `DEEPBOOK_KIT_DIR` 或 `deep-book/config.json` 指向本机的 `deepbook-kit` 路径即可。
