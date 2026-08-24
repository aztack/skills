---
name: math-exam-print-layout
description: 把中小学数学单元测验/练习卷排版成可直接 A4 打印的自包含单文件 HTML 与 PDF。提供经实测校准的打印 CSS 模板（@page A4、一个 .sheet = 一页、答题框高度分级、填空下划线、口算与竖式栅格、五段式家长解析、错因诊断表）、playwright 分页校验脚本（逐页测量高度、报溢出像素数与调整建议、导出 PDF 并打印每页首行）以及页面预算经验数据。适用于生成家长可打印的试卷/练习卷/单元测试卷、需要精确控制分页不溢出、需要给孩子留出竖式与解题空间、要求答案与解析另起新页排在学生卷之后、需要把已有题目内容套成打印版试卷等场景。
author: 王韦华
---

# 数学单元测验试卷 A4 打印排版

产出一份「学生卷占前 N 页且每页严丝合缝、答案与解析另起新页排在最后」的单文件 HTML，并导出同版式 PDF。

题目内容（题干、答案、解析文字）由出题/内容类 skill 或用户提供；本 skill 只负责版式、分页与可打印性。

## 执行流程

### 1. 复制模板

```bash
cp assets/paper-template.html <项目目录>/index.html
```

模板已包含全部打印相关 CSS（勿改这些数值，它们与 [layout-rules.md](references/layout-rules.md) 的实测数据一一对应）：

- `@page { size: A4; margin: 16mm 14mm 14mm 14mm; }`
- `.sheet { width: 210mm; min-height: 297mm; padding: 16mm 14mm 14mm 14mm; }`
- `@media print` 下 `.sheet` 去 padding、`page-break-after: always`，`.noprint` 隐藏
- `.pagebreak { page-break-before: always; }`，`.exp` 与 `tr` 的 `break-inside: avoid`

模板同时给出每种组件的骨架与中文注释：卷头、大题标题 h2、填空下划线 `.u/.u.s/.u.l`、选择题 `.opts`、口算 `.grid4`、列竖式 `.grid2c + .box.h4x`、脱式 `.grid2c + .box.h2x`、解决问题 `.box.h3x`、页脚、标准答案区、五段式解析 `.exp`、错因诊断表。

### 2. 填内容

把占位文字替换为真实题目，遵守三条硬约束：

- **一个 `.sheet` = 一页 A4**，内容高度控制在 920–1000px（可用上限 1010px）。按 [layout-rules.md](references/layout-rules.md) 第 2 节的组件高度经验值先估算再落笔，例如卷头 110px、h2 54px、两行填空 li 58px、选择题 60px、竖式两题一行 245px、解决问题一题 230px。
- **学生卷只有题目**：不出现答案、提示、方法名、知识点名称或任何解析（否则测试失去诊断价值）。
- **答案与解析整体排在学生卷之后并另起新页**：新开 `.sheet`（打印自带换页）。答案部分的 sheet 加 `class="sheet flow"` 表示允许自然跨页。

答题空间按题型给：竖式 ≥45mm（`h4x`），脱式 27mm（`h2x`），解决问题按小问数量 40–52mm（`h3x`/`h4x`）。循环小数用组合符 `&#775;` 写在循环节首尾数字后，如 `0.4&#775;5&#775;`、`1.5&#775;`。

### 3. 跑分页校验

```bash
python3 scripts/check_pagination.py --html <项目目录>/index.html --pdf <项目目录>/<卷名>.pdf
```

脚本会：

- 以打印样式逐个测量 `.sheet` 内容高度，与单页可用 1010px 比较，输出每页余量（px 与 mm）
- 学生卷 sheet 溢出时报「超出多少 px/mm」，列出该页所有答题框高度，并给出两条建议：均摊缩小答题框，或把尾块整题移到下一 sheet
- 导出 A4 PDF（`prefer_css_page_size`，遵循 `@page`）
- 打印「PDF 每页首行文字」映射，并判定学生卷占第 1–N 页、答案解析从第 N+1 页开始

退出码：0 通过 / 1 有溢出或分页结构异常 / 2 环境或参数错误。答案解析 sheet 默认允许跨页；需手动指定学生卷范围时加 `--strict N`。缺 playwright 或系统库时脚本会打印完整安装提示（`pip install playwright`、`playwright install chromium`、Debian 的 apt 依赖清单）。

### 4. 修溢出（不要缩字号）

按优先级处理，理由见 [layout-rules.md](references/layout-rules.md) 第 3 节：

1. 把该页最后一整道题移到下一 `.sheet`，用 `<ol class="qlist" start="N">` 续题号
2. 均摊微调答题框：h4x 52→48mm、h3x 40→36mm、h2x 27→24mm（竖式不低于 45mm）
3. 长选项从 `.opts` 改为 `<br>` 两行式，合并并列小问
4. 余量 > 150px 的半空页：从下一页借一题上来，或加大答题框/附加题留白

正文 10.5pt / line-height 1.75 是小学生可读下限，缩字号能"凑合过关"但会毁掉可用性，因此不作为消化溢出的手段。

改完重跑第 3 步，直到学生卷全部 ✅ 且页数映射符合预期。

### 5. 定稿与交付

- 统一各页页脚「第 X 页（共 Y 页）」，Y 取最终学生卷页数
- 校验通过的 PDF 与 HTML 一并交付；HTML 需自包含（内联 CSS、不引外链、不用 MathJax），家长本地双击即可 Ctrl+P 打印
- 需要在线访问时把 HTML 部署为静态页面，并同时给出 PDF 文件链接

## 版式速查

| 组件 | 写法 | 高度 |
|------|------|------|
| 卷头 | `h1` + `.subtitle` + `.info` | 110px |
| 大题 / 小题标题 | `h2` / `h3` | 54px / 45px |
| 填空空格 | `.u`（16mm）、`.u.s`（10mm）、`.u.l`（26mm） | 行内 |
| 选择题 | `li` + `.opts`（四选一） | 60px |
| 口算 | `.grid4` | 一行 4 题 ≈ 30px |
| 列竖式 | `.grid2c` + `.box.h4x` | 两题一行 245px |
| 脱式 | `.grid2c` + `.box.h2x` | 两题一行 150px |
| 解决问题 | `.box.h3x` / `.box.h4x` | 一题 ≈ 230px |
| 答题框分级 | h1x 20mm / h2x 27mm / h3x 40mm / h4x 52mm | — |
| 家长解析 | `.exp` 五段式：正确答案 / 考查知识 / 解题过程 / 快速检查方法 / 最容易犯的错误 | 130–180px |
| 错因诊断表 | `table` + 错误代码图例 | 每行 34px |

详细页面预算、字号行距表、符号写法、留白原则与故障排查见 [layout-rules.md](references/layout-rules.md)。
