// ============================================================================
// 05-ai-loop.js — AI Follow-up / Revision Prompt Builder & Portable Exporters
// ============================================================================
function getSelectedAnnotationsForAI() {
  const chId = ui.currentChapterId;
  return userState.annotations.filter(function (a) {
    if (a.status !== "open") return false;
    if (ui.aiOpt.onlyCurrentChapter && a.chapterId !== chId) return false;
    if (a.kind === "question" && ui.aiOpt.includeQuestions) return true;
    if (a.kind === "revision" && ui.aiOpt.includeRevisions) return true;
    if (a.kind === "comment" && ui.aiOpt.includeComments) return true;
    return false;
  });
}

function buildAIPrompt() {
  const isRev = ui.aiOpt.mode === "revision";
  const items = getSelectedAnnotationsForAI();
  const bookFileHint = (BOOK.bookId || "deepbook") + "-v" + (BOOK.version || 1) + "-annotated.html";

  const lines = [];
  lines.push(
    isRev
      ? "[DEEPBOOK-REVISION] 请使用 `deep-book` skill 的「追问与改书模式」处理以下对本书的追问与修订需求。"
      : "[DEEPBOOK-FOLLOWUP] 请使用 `deep-book` skill 的「追问答疑模式」结合" + COPY.aiSourceNoun + "逐条回答以下问题。"
  );
  lines.push("");
  lines.push("## 书本与原始资料元信息");
  lines.push("- 书名：《" + BOOK.title + "》");
  lines.push("- Book ID: `" + (BOOK.bookId || "") + "` | 书版本: `v" + (BOOK.version || 1) + "` | Reader Runtime: `v" + RUNTIME_VERSION + "`");
  lines.push(
    "- 资料类型: `" + SOURCE_META.kind + "` (" + COPY.kindBadge + ") | 来源: `" + (SOURCE_META.name || "-") + "`" +
    (SOURCE_META.version ? " | 版本/分支: `" + SOURCE_META.version + "`" : "") +
    (SOURCE_META.ref ? " | 定位/Commit: `" + SOURCE_META.ref + "`" : "") +
    (SOURCE_META.scope ? " | 范围: `" + SOURCE_META.scope + "`" : "")
  );
  if (isRev) {
    lines.push("- 随附书本文件: `" + bookFileHint + "`（或同步发给你的 `.json` 书稿包；请先用 `deepbook.py extract` 提取 `book.json` 与 `user-state.json`）");
  }
  lines.push("");
  lines.push("## 执行要求");
  if (isRev) {
    lines.push("1. 回到" + COPY.aiSourceNoun + "核验事实，先在对话中逐条清晰解答下面的【追问】，若我理解有误请直接指出并给出原文/代码出处。");
    lines.push("2. 根据解答与【改书建议】，增量修订 `book.json` 对应章节与结构图（将新洞见自然融入对应章节，保持简化好记、不堆砌流水账；保持 `bookId` 不变）。");
    lines.push("3. 用 `deepbook.py resolve-state` 将已处理条目按 ID 标为 `resolved` 并写入 `aiReply`，递增 `version` 与 `changelog`，再用 `deepbook.py build` 重新构建单文件 HTML 交付给我。");
  } else {
    lines.push("1. 结合" + COPY.aiSourceNoun + "逐条解答下列问题，每个结论尽量给出明确出处证据。");
    lines.push("2. 若我的批注或假设与原始资料有偏差，请直接纠偏。");
    lines.push("3. 解答完后可顺带询问我是否需要将新结论修订进本书。");
  }

  if (ui.aiOpt.extraNote && ui.aiOpt.extraNote.trim()) {
    lines.push("");
    lines.push("## 额外补充说明");
    lines.push(ui.aiOpt.extraNote.trim());
  }

  lines.push("");
  if (items.length === 0) {
    lines.push("## 待处理清单");
    lines.push("（当前未勾选到待处理条目标记；请结合上方额外补充说明处理。）");
  } else {
    lines.push("## 待处理清单（共 " + items.length + " 条）");
    const grouped = new Map();
    items.forEach(function (it) {
      const key = it.chapterId || "global";
      if (!grouped.has(key)) grouped.set(key, { title: it.chapterTitle || key, id: key, list: [] });
      grouped.get(key).list.push(it);
    });
    const kindMap = { question: "追问", revision: "改书建议", comment: "评论" };
    let seq = 1;
    grouped.forEach(function (g) {
      lines.push("");
      lines.push("### " + g.title + " (`chapterId: " + g.id + "`)");
      g.list.forEach(function (it) {
        lines.push(
          seq + ". **[" + (kindMap[it.kind] || it.kind) + "][id: " + it.id + "]** 定位：" +
          (it.targetLabel || it.targetType) + " (`" + it.targetType + ":" + it.targetId + "`)"
        );
        if (it.quote) lines.push("   > 原文/上下文：" + it.quote.replace(/\s+/g, " ").trim());
        lines.push("   - 内容：" + it.body.replace(/\n+/g, "\n     "));
        seq++;
      });
    });
  }
  return lines.join("\n") + "\n";
}

function exportAnnotatedHtml() {
  const stylesEl = document.getElementById("deepbook-styles");
  const runtimeEl = document.getElementById("deepbook-runtime");
  const stylesText = stylesEl ? stylesEl.textContent : "";
  const runtimeText = runtimeEl ? runtimeEl.textContent : "";

  const htmlOut =
    "<!DOCTYPE html>\n" +
    '<html lang="zh-CN">\n' +
    "<head>\n" +
    '  <meta charset="UTF-8" />\n' +
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
    '  <meta name="deepbook-runtime" content="' + escHtml(RUNTIME_VERSION) + '" />\n' +
    "  <title>" + escHtml(BOOK.title) + "</title>\n" +
    '  <style id="deepbook-styles">\n' + stylesText + "\n  </style>\n" +
    "</head>\n" +
    "<body>\n" +
    '  <div id="app-root"></div>\n' +
    '  <script type="application/json" id="deepbook-source">' + safeJsonForScript(BOOK) + "<\/script>\n" +
    '  <script type="application/json" id="deepbook-user-state">' + safeJsonForScript(userState) + "<\/script>\n" +
    '  <script id="deepbook-runtime" data-runtime-version="' + escHtml(RUNTIME_VERSION) + '">\n' + runtimeText + "\n  <\/script>\n" +
    "</body>\n" +
    "</html>\n";

  const fname = (BOOK.bookId || "deepbook") + "-v" + (BOOK.version || 1) + "-annotated.html";
  downloadFile(fname, htmlOut, "text/html;charset=utf-8");
  showToast("已导出含批注的单文件 HTML：" + fname);
}

function exportJsonBundle() {
  const bundle = {
    schemaVersion: 1,
    runtimeVersion: RUNTIME_VERSION,
    exportedAt: nowIso(),
    book: BOOK,
    userState: userState
  };
  const fname = (BOOK.bookId || "deepbook") + "-v" + (BOOK.version || 1) + "-bundle.json";
  downloadFile(fname, JSON.stringify(bundle, null, 2), "application/json;charset=utf-8");
  showToast("已导出书源码 + 批注 JSON：" + fname);
}

function exportMarkdownBook() {
  const out = [];
  out.push("# " + BOOK.title);
  if (BOOK.subtitle) out.push("\n> " + BOOK.subtitle);
  out.push(
    "\n- 类型：`" + COPY.kindBadge + "` | 来源：`" + (SOURCE_META.name || "-") + "`" +
    (SOURCE_META.ref ? " | 定位：`" + SOURCE_META.ref + "`" : "") +
    " | 版本：`v" + (BOOK.version || 1) + "`"
  );
  if (BOOK.mentalModel) {
    out.push("\n## 全局心智模型\n\n" + (BOOK.mentalModel.oneLiner || ""));
    if (BOOK.mentalModel.analogy) out.push("\n**类比**：" + BOOK.mentalModel.analogy);
    if (Array.isArray(BOOK.mentalModel.invariants) && BOOK.mentalModel.invariants.length) {
      out.push("\n**核心原则/不变量**：");
      BOOK.mentalModel.invariants.forEach(function (inv) { out.push("- " + inv); });
    }
  }
  BOOK.chapters.forEach(function (ch) {
    out.push("\n---\n\n## " + (ch.badge ? ch.badge + " · " : "") + ch.title);
    if (ch.subtitle) out.push("\n" + ch.subtitle);
    if (ch.mentalModel) {
      out.push("\n> **30 秒定位**：" + (ch.mentalModel.oneLiner || ""));
      if (ch.mentalModel.memoryHook) out.push("> **记忆钩子**：" + ch.mentalModel.memoryHook);
    }
    if (ch.diagram && ch.diagram.kind === "layered-stack") {
      out.push("\n```mermaid\nflowchart TB");
      (ch.diagram.layers || []).forEach(function (l) {
        out.push('  subgraph ' + l.id + '["' + (l.badge || "") + " " + l.name + '"]');
        (l.nodes || []).forEach(function (n) { out.push('    ' + n.id + '["' + n.label + '"]'); });
        out.push("  end");
      });
      (ch.diagram.flows || []).forEach(function (f) {
        out.push("  " + f.from + (f.label ? ' -->|"' + f.label + '"| ' : " --> ") + f.to);
      });
      out.push("```");
    } else if (ch.diagram && ch.diagram.kind === "layer-arch") {
      out.push("\n```mermaid\nflowchart LR");
      (ch.diagram.columns || []).forEach(function (col) {
        out.push('  subgraph ' + col.id + '["' + col.title + '"]');
        (col.nodes || []).forEach(function (n) { out.push('    ' + n.id + '["' + n.label + '"]'); });
        out.push("  end");
      });
      (ch.diagram.edges || []).forEach(function (e) {
        out.push("  " + e.from + (e.label ? ' -->|"' + e.label + '"| ' : " --> ") + e.to);
      });
      out.push("```");
    }
    (ch.sections || []).forEach(function (s) {
      out.push("\n### " + s.title);
      (s.blocks || []).forEach(function (b) {
        if (b.type === "markdown") out.push("\n" + b.content);
        else if (b.type === "callout") out.push("\n> **" + (b.title || "") + "**：" + (b.content || ""));
        else if (b.type === "code") out.push("\n`" + (b.file || "") + ":" + (b.lines || "") + "`\n```" + (b.lang || "") + "\n" + (b.code || "") + "\n```");
        else if (b.type === "quote") out.push("\n> **出处：" + [b.source, b.location].filter(Boolean).join(" · ") + "**\n> " + String(b.text || "").replace(/\n/g, "\n> "));
        else if (b.type === "table") {
          out.push("\n| " + (b.headers || []).join(" | ") + " |");
          out.push("| " + (b.headers || []).map(function () { return "---"; }).join(" | ") + " |");
          (b.rows || []).forEach(function (r) { out.push("| " + r.join(" | ") + " |"); });
        }
      });
    });
  });
  const fname = (BOOK.bookId || "deepbook") + "-v" + (BOOK.version || 1) + ".md";
  downloadFile(fname, out.join("\n") + "\n", "text/markdown;charset=utf-8");
  showToast("已导出纯 Markdown 书稿：" + fname);
}

function triggerImportState() {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = ".json,application/json";
  inp.onchange = function () {
    const file = inp.files && inp.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const rawState = parsed && parsed.userState ? parsed.userState : parsed;
        const norm = normalizeUserState(rawState);
        if (!norm) {
          showToast("导入失败：bookId 不匹配或 JSON 格式无效");
          return;
        }
        userState = mergeUserState(norm, userState);
        persistState();
        applyPrefs();
        renderApp();
        showToast("已合并导入 " + norm.annotations.length + " 条批注记录");
      } catch (err) {
        showToast("导入失败：无法解析 JSON 文件");
      }
    };
    reader.readAsText(file, "utf-8");
  };
  inp.click();
}
