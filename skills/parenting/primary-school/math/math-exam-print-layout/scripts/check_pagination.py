#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""A4 试卷分页校验脚本。

用法：
    python3 scripts/check_pagination.py --html path/to/index.html [--pdf out.pdf]
                                        [--strict N]

功能：
1. 用 headless chromium 以「打印样式」打开本地 HTML，逐个测量 .sheet 的渲染高度，
   与 A4 单页可用内容高度（96dpi 下 1123px 减去上下页边距）比较；
   学生卷 sheet 一旦溢出即报警，给出超出像素数、该页答题框清单和具体调整建议。
2. 答案/解析类 sheet（带 class="flow" 或含 .exp / .ans-h1）允许自然跨页，
   只报告预计占用页数，不算失败。
3. 导出 A4 PDF（prefer_css_page_size，遵循 @page 的 size/margin）。
4. 打印「PDF 每页首行文字」映射，确认学生卷占前 N 页、答案解析从第 N+1 页开始。

参数：
    --html    必填，待检查的本地 HTML 路径
    --pdf     可选，PDF 输出路径，默认与 HTML 同目录同名
    --strict  可选，强制指定「前 N 个 sheet 为学生卷（必须单页）」，
              其余按可跨页处理；不给则按 class/内容自动判定

退出码：0 = 通过；1 = 学生卷有溢出或分页结构异常；2 = 环境/参数错误。
"""

import argparse
import math
import os
import re
import sys

# A4 @96dpi
A4_W_PX = 794.0
A4_H_PX = 1123.0
PX_PER_MM = 96.0 / 25.4  # ≈ 3.7795

INSTALL_HINT = """\
❌ 缺少 playwright 或其系统依赖。请按顺序安装：

  pip install playwright
  playwright install chromium

Debian/Ubuntu 还需要系统库：

  apt-get update && apt-get install -y libnspr4 libnss3 libasound2 \\
    libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 \\
    libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 \\
    libpango-1.0-0 libcairo2 fonts-noto-cjk

（fonts-noto-cjk 用于正确渲染中文与循环小数组合符，缺失会导致测量结果偏差。）"""

MEASURE_JS = r"""
() => {
  const mm = 96 / 25.4;
  const sheets = Array.from(document.querySelectorAll('.sheet'));
  return sheets.map((s, i) => {
    const cs = getComputedStyle(s);
    const padTop = parseFloat(cs.paddingTop) || 0;
    const padBottom = parseFloat(cs.paddingBottom) || 0;
    // 内容自身高度：最靠下的非页脚子元素底边 - 内容区顶边
    const kids = Array.from(s.children).filter(
      e => !e.classList.contains('footer') && getComputedStyle(e).display !== 'none');
    const sTop = s.getBoundingClientRect().top;
    let contentBottom = padTop;
    const blocks = [];
    kids.forEach(e => {
      const r = e.getBoundingClientRect();
      const bottom = r.bottom - sTop;
      if (bottom > contentBottom) contentBottom = bottom;
      blocks.push({
        tag: e.tagName.toLowerCase(),
        cls: e.className || '',
        text: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50),
        top: Math.round(r.top - sTop),
        height: Math.round(r.height)
      });
    });
    const boxes = Array.from(s.querySelectorAll('.box, .calcbox')).map(b => {
      const h = b.getBoundingClientRect().height;
      return {
        cls: b.className || '',
        h_px: Math.round(h),
        h_mm: +(h / mm).toFixed(1),
        label: (b.previousElementSibling ? (b.previousElementSibling.textContent || '') : '')
                .replace(/\s+/g, ' ').trim().slice(0, 40)
      };
    });
    const head = kids.length
      ? (kids[0].textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) : '(空)';
    const footer = s.querySelector('.footer');
    return {
      index: i + 1,
      head: head,
      footer: footer ? (footer.textContent || '').replace(/\s+/g, ' ').trim() : '',
      // 是否允许跨页：显式 class="flow" / data-flow，或内容是答案讲解（.exp/.ans-h1）
      flow: s.classList.contains('flow') || s.hasAttribute('data-flow')
            || !!s.querySelector('.exp, .ans-h1'),
      sheet_h: Math.round(s.getBoundingClientRect().height),
      pad_top: Math.round(padTop),
      pad_bottom: Math.round(padBottom),
      content_h: Math.round(contentBottom - padTop),
      blocks: blocks,
      boxes: boxes
    };
  });
}
"""


def measure(html_path, pdf_path):
    """返回 (打印态测量, 屏幕态测量)；顺带导出 PDF。"""
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print(INSTALL_HINT)
        sys.exit(2)

    url = "file://" + os.path.abspath(html_path)
    try:
        pw = sync_playwright().start()
    except Exception as exc:  # noqa: BLE001
        print(INSTALL_HINT)
        print("\n原始错误：%s" % exc)
        sys.exit(2)
    try:
        try:
            browser = pw.chromium.launch()
        except Exception as exc:  # noqa: BLE001
            print(INSTALL_HINT)
            print("\n原始错误：%s" % exc)
            sys.exit(2)
        page = browser.new_page(viewport={"width": int(A4_W_PX), "height": int(A4_H_PX)})
        page.goto(url, wait_until="load")
        # 先在屏幕态取 .sheet 的 padding（模板约定 padding == @page margin）
        page.wait_for_timeout(300)
        screen_sheets = page.evaluate(MEASURE_JS)
        # 再切到打印态测量真实出纸时的内容高度
        page.emulate_media(media="print")
        page.wait_for_timeout(300)
        print_sheets = page.evaluate(MEASURE_JS)
        if pdf_path:
            # page.pdf 使用当前 media（保持 print），否则 .noprint 会被打印出来
            page.pdf(path=pdf_path, format="A4", print_background=True,
                     prefer_css_page_size=True)
        browser.close()
    finally:
        pw.stop()
    return print_sheets, screen_sheets


def report_sheets(print_sheets, screen_sheets, strict_n):
    print("=" * 78)
    print("① .sheet 高度测量（A4 满页 = %.0fpx @96dpi，打印样式下测量）" % A4_H_PX)
    print("=" * 78)
    overflow = []
    est_pages = 0
    for ps, ss in zip(print_sheets, screen_sheets):
        # 打印态 .sheet 已去掉 padding（页边距由 @page 提供），
        # 因此用屏幕态 padding 反推可用高度（模板为 16mm 上 / 14mm 下 ≈ 113px）。
        pad_t, pad_b = ss["pad_top"], ss["pad_bottom"]
        avail = A4_H_PX - pad_t - pad_b
        used = ps["content_h"]
        rest = avail - used
        strict = (ps["index"] <= strict_n) if strict_n is not None else (not ps["flow"])
        pages = max(1, int(math.ceil(used / avail)))
        est_pages += 1 if strict else pages
        if strict:
            flag = "✅ 单页" if rest >= 0 else "❌ 溢出"
        else:
            flag = "↕ 可跨页（预计 %d 页）" % pages
        print("\nsheet #%d  [%s]  %s" % (ps["index"], "学生卷" if strict else "答案/解析", flag))
        print("  首块内容 : %s" % ps["head"])
        if ps["footer"]:
            print("  页脚     : %s" % ps["footer"])
        print("  内容高度 : %dpx    可用 %dpx（A4 %.0f − 上边距 %d − 下边距 %d）"
              % (used, avail, A4_H_PX, pad_t, pad_b))
        print("  余量     : %+dpx （%+.1fmm）" % (rest, rest / PX_PER_MM))
        if strict and rest < 0:
            overflow.append((ps, -rest))
    return overflow, est_pages


def suggest(overflow):
    print("\n" + "=" * 78)
    print("② 溢出诊断与建议")
    print("=" * 78)
    if not overflow:
        print("✅ 学生卷各 sheet 均在 A4 单页可用高度内，无需调整。")
        return
    for ps, over in overflow:
        over_mm = over / PX_PER_MM
        print("\n❌ sheet #%d 超出 %dpx（约 %.1fmm）—— 打印时会溢到下一页。"
              % (ps["index"], over, over_mm))
        boxes = ps["boxes"]
        if boxes:
            total_mm = sum(b["h_mm"] for b in boxes)
            print("   该页答题框（共 %d 个，合计 %.1fmm）：" % (len(boxes), total_mm))
            for b in boxes:
                print("     - %-14s %5.1fmm  %s" % (b["cls"], b["h_mm"], b["label"]))
            per = over_mm / len(boxes)
            print("   建议 A（优先，均摊缩框）：每个答题框缩小约 %.1fmm —— 例如 "
                  "h4x 52→48mm、h3x 40→36mm、h2x 27→24mm；"
                  "列竖式框不要小于 45mm，否则孩子写不下。" % per)
        blocks = ps["blocks"]
        if blocks:
            tail = blocks[-1]
            print("   建议 B（结构调整）：把本页最后一块内容整体移到下一个 .sheet —— "
                  "尾块 <%s class=\"%s\"> 高 %dpx（%.1fmm）：%s"
                  % (tail["tag"], tail["cls"], tail["height"],
                     tail["height"] / PX_PER_MM, tail["text"]))
            print("      移动方式：在下一 sheet 用 <ol class=\"qlist\" start=\"N\"> 续号，"
                  "保持题号连续；随后更新各页页脚「第X页（共Y页）」。")
        print("   ⚠ 不要靠缩小字号消化溢出（正文 10.5pt / line-height 1.75 是可读下限），"
              "优先移动题目边界或微调答题框高度。")


def pdf_first_lines(pdf_path):
    """返回 [(页码, 首行文字), ...]。"""
    pages = []
    try:
        from pypdf import PdfReader
        reader = PdfReader(pdf_path)
        for i, pg in enumerate(reader.pages, 1):
            pages.append((i, pg.extract_text() or ""))
    except Exception:  # noqa: BLE001
        try:
            import fitz  # PyMuPDF
            doc = fitz.open(pdf_path)
            for i, pg in enumerate(doc, 1):
                pages.append((i, pg.get_text() or ""))
            doc.close()
        except Exception:  # noqa: BLE001
            print("⚠ 未能解析 PDF 文本（pip install pypdf 后重跑可获得每页首行映射）。")
            return []
    out = []
    for i, text in pages:
        first = ""
        for line in text.splitlines():
            line = re.sub(r"\s+", " ", line).strip()
            if line:
                first = line
                break
        out.append((i, first[:56]))
    return out


ANSWER_PAT = re.compile(r"(标准答案|参考答案|家长版|详细讲解|讲解|解析|错因|诊断)")


def report_pdf(pdf_path, strict_n):
    """打印每页首行映射；返回 (总页数, 答案起始页)。"""
    print("\n" + "=" * 78)
    print("③ PDF 每页首行文字（确认学生卷页数与答案起始页）")
    print("=" * 78)
    if not os.path.exists(pdf_path):
        print("⚠ 未生成 PDF：%s" % pdf_path)
        return None, None
    print("PDF: %s（%.0f KB）" % (pdf_path, os.path.getsize(pdf_path) / 1024.0))
    lines = pdf_first_lines(pdf_path)
    if not lines:
        return None, None
    first_answer = None
    for i, first in lines:
        mark = ""
        if first_answer is None and ANSWER_PAT.search(first):
            first_answer = i
            mark = "   ← 答案/解析部分起始页"
        print("  第 %2d 页 | %s%s" % (i, first or "(无文字)", mark))
    print("\n共 %d 页。" % len(lines))
    if first_answer:
        print("→ 学生卷：第 1–%d 页；答案与解析：第 %d 页起。"
              % (first_answer - 1, first_answer))
        if strict_n is not None and first_answer - 1 != strict_n:
            print("⚠ 学生卷实际占 %d 页，与学生卷 sheet 数 %d 不一致 —— "
                  "说明有学生卷 sheet 溢出或答案未另起新页。" % (first_answer - 1, strict_n))
    else:
        print("→ 未在任何页首行识别到答案/讲解字样：确认答案区标题（.ans-h1）"
              "是否位于独立 .sheet 顶部；若答案部分本来就不存在可忽略。")
    return len(lines), first_answer


def main():
    ap = argparse.ArgumentParser(description="A4 试卷分页校验（.sheet 高度 + PDF 页面映射）")
    ap.add_argument("--html", required=True, help="待检查的本地 HTML 路径")
    ap.add_argument("--pdf", help="导出 PDF 的路径，默认与 HTML 同目录同名 .pdf")
    ap.add_argument("--strict", type=int, default=None,
                    help="强制前 N 个 sheet 为学生卷（必须单页），其余允许跨页")
    args = ap.parse_args()

    if not os.path.exists(args.html):
        print("❌ 文件不存在：%s" % args.html)
        sys.exit(2)
    pdf_path = args.pdf or os.path.splitext(os.path.abspath(args.html))[0] + ".pdf"
    pdf_dir = os.path.dirname(pdf_path)
    if pdf_dir:
        os.makedirs(pdf_dir, exist_ok=True)

    print("检查文件：%s" % os.path.abspath(args.html))
    print_sheets, screen_sheets = measure(args.html, pdf_path)
    if not print_sheets:
        print("❌ 页面中没有找到 .sheet 元素，确认是否使用了本 skill 的模板结构。")
        sys.exit(2)
    strict_n = args.strict
    auto_strict = sum(1 for s in print_sheets if not s["flow"])
    print("共发现 %d 个 .sheet；学生卷（须单页）%d 个%s。"
          % (len(print_sheets), strict_n if strict_n is not None else auto_strict,
             "（--strict 指定）" if strict_n is not None else "（自动判定）"))

    overflow, est_pages = report_sheets(print_sheets, screen_sheets, strict_n)
    suggest(overflow)
    effective_strict = strict_n if strict_n is not None else auto_strict
    n_pages, first_answer = report_pdf(pdf_path, effective_strict)

    print("\n" + "=" * 78)
    ok = not overflow
    if n_pages is not None:
        print("学生卷 sheet 数 %d；PDF 总页数 %d；预计总页数 %d。"
              % (effective_strict, n_pages, est_pages))
        if first_answer is not None and first_answer - 1 != effective_strict:
            ok = False
    print("结论：%s" % ("✅ 分页校验通过。" if ok else "❌ 需按上面的建议调整后重跑。"))
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
