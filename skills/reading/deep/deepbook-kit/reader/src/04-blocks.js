// ============================================================================
// 04-blocks.js — Content Blocks (Markdown, Callout, Code, Quote, Table, KV)
// ============================================================================
function renderBlock(block, chapterTone) {
  if (!block || !block.type) return "";
  if (block.type === "markdown") {
    return renderMarkdown(block.content);
  }
  if (block.type === "callout") {
    const v = ["insight", "invariant", "warning", "blackbox", "gap", "qa"].indexOf(block.variant) >= 0 ? block.variant : "insight";
    const icon = { insight: "💡", invariant: "🔒", warning: "⚠️", blackbox: "🕶️", gap: "🧩", qa: "✨" }[v];
    return (
      '<div class="db-callout ' + v + '">' +
      '<div class="db-callout-title">' + icon + " " + escHtml(block.title || "") + "</div>" +
      '<div class="db-callout-body">' + renderMarkdown(block.content || "") + "</div>" +
      "</div>"
    );
  }
  if (block.type === "code") {
    const cm = confMeta(block.confidence);
    const loc = (block.file || "source") + (block.lines ? ":" + block.lines : "");
    return (
      '<div class="db-code-card">' +
      '<div class="db-code-head">' +
      '<div class="db-code-loc"><span>📄 ' + escHtml(loc) + "</span>" +
      '<span class="db-conf-chip db-conf-' + cm.cls + '">' + escHtml(cm.label) + "</span></div>" +
      '<button class="db-mini-btn" data-copy-snippet="' + escHtml(block.code || "") + '">复制片段</button>' +
      "</div>" +
      (block.caption ? '<div class="db-code-cap">' + escHtml(block.caption) + "</div>" : "") +
      '<pre class="db-code-pre"><code>' + escHtml(block.code || "") + "</code></pre>" +
      "</div>"
    );
  }
  if (block.type === "quote") {
    const cm = confMeta(block.confidence);
    const srcText = [block.source, block.location].filter(Boolean).join(" · ") || "一手原文引证";
    return (
      '<div class="db-quote-card">' +
      '<div class="db-quote-head">' +
      '<div class="db-quote-loc"><span>📖 ' + escHtml(srcText) + "</span>" +
      '<span class="db-conf-chip db-conf-' + cm.cls + '">' + escHtml(cm.label) + "</span></div>" +
      '<button class="db-mini-btn" data-copy-snippet="' + escHtml(block.text || "") + '">复制引文</button>' +
      "</div>" +
      (block.caption ? '<div class="db-code-cap">' + escHtml(block.caption) + "</div>" : "") +
      '<div class="db-quote-body">' + renderMarkdown(block.text || "") + "</div>" +
      "</div>"
    );
  }
  if (block.type === "table") {
    const headers = Array.isArray(block.headers) ? block.headers : [];
    const rows = Array.isArray(block.rows) ? block.rows : [];
    return (
      '<div class="db-table-wrap">' +
      (block.caption ? '<div class="db-table-cap">' + escHtml(block.caption) + "</div>" : "") +
      '<table class="db-table"><thead><tr>' +
      headers.map(function (h) { return "<th>" + renderInlineMd(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" +
      rows.map(function (r) {
        return "<tr>" + (Array.isArray(r) ? r : []).map(function (cell) {
          return "<td>" + renderInlineMd(cell) + "</td>";
        }).join("") + "</tr>";
      }).join("") +
      "</tbody></table></div>"
    );
  }
  if (block.type === "kv") {
    const items = Array.isArray(block.items) ? block.items : [];
    return (
      '<div class="db-kv-card">' +
      (block.title ? '<div class="db-kv-head">' + escHtml(block.title) + "</div>" : "") +
      '<div class="db-kv-grid">' +
      items.map(function (it) {
        return (
          '<div class="db-kv-item">' +
          '<div class="db-kv-k">' + escHtml(it.key || "") + "</div>" +
          '<div class="db-kv-v">' + renderInlineMd(it.value || "") + "</div>" +
          "</div>"
        );
      }).join("") +
      "</div></div>"
    );
  }
  if (block.type === "diagram" && block.diagram) {
    return renderDiagramCard(block.diagram, chapterTone, false);
  }
  return "";
}

function renderLayerStrip(currentCh) {
  if (layerChapters.length === 0) return "";
  const ov = BOOK.chapters.find(function (c) { return c.type === "overview"; });
  const pills = [];
  if (ov) {
    const cur = currentCh.id === ov.id;
    pills.push(
      '<button class="db-layer-pill' + (cur ? " current" : "") + '" data-jump-chapter="' + escHtml(ov.id) + '" style="' + (cur ? "border-color:var(--accent);color:var(--accent);background:var(--accent-soft);" : "") + '">🗺️ 全局分层</button>'
    );
    pills.push('<span class="db-layer-arrow">|</span>');
  }
  layerChapters.forEach(function (lc, idx) {
    const tone = getToneStyle(lc.tone);
    const cur = currentCh.id === lc.id;
    pills.push(
      '<button class="db-layer-pill' + (cur ? " current" : "") + '" data-jump-chapter="' + escHtml(lc.id) + '" style="' +
      (cur ? "background:" + tone.bg + ";color:" + tone.fg + ";border-color:" + tone.bd + ";" : "") + '">' +
      '<span class="mono" style="font-weight:700;color:' + tone.fg + '">' + escHtml(lc.badge || ("L" + (idx + 1))) + "</span> " +
      escHtml(lc.title) +
      "</button>"
    );
    if (idx < layerChapters.length - 1) pills.push('<span class="db-layer-arrow">→</span>');
  });
  return '<div class="db-layer-strip"><span class="db-layer-strip-label">' + escHtml(COPY.stripLabel) + "</span>" + pills.join("") + "</div>";
}

function renderMentalModelCard(ch) {
  if (ch.type === "overview" && BOOK.mentalModel) {
    const mm = BOOK.mentalModel;
    return (
      '<div class="db-mm-card">' +
      '<div class="db-mm-header"><span class="db-mm-tag">🧠 全书一分钟心智模型</span></div>' +
      '<p class="db-mm-oneliner">' + escHtml(mm.oneLiner || "") + "</p>" +
      (mm.analogy ? '<div class="db-mm-hook" style="margin-bottom:12px;"><strong>形象类比</strong><span>' + escHtml(mm.analogy) + "</span></div>" : "") +
      (Array.isArray(mm.invariants) && mm.invariants.length
        ? '<div class="db-mm-box"><h4>' + escHtml(COPY.invariantsTitle) + "</h4><ul>" +
          mm.invariants.map(function (inv) { return "<li>" + renderInlineMd(inv) + "</li>"; }).join("") +
          "</ul></div>"
        : "") +
      (mm.readingOrder ? '<p style="margin:10px 0 0;font-size:12.5px;color:var(--muted);">📖 推荐读法：' + escHtml(mm.readingOrder) + "</p>" : "") +
      "</div>"
    );
  }
  if (ch.mentalModel) {
    const mm = ch.mentalModel;
    const tone = getToneStyle(ch.tone);
    return (
      '<div class="db-mm-card" style="border-left-color:' + tone.fg + ';">' +
      '<div class="db-mm-header"><span class="db-mm-tag" style="color:' + tone.fg + ';">⚡ 30 秒记住这一层</span></div>' +
      '<p class="db-mm-oneliner">' + escHtml(mm.oneLiner || "") + "</p>" +
      '<div class="db-mm-grid">' +
      (Array.isArray(mm.responsibilities) && mm.responsibilities.length
        ? '<div class="db-mm-box"><h4>' + escHtml(COPY.respTitle) + "</h4><ul>" +
          mm.responsibilities.map(function (r) { return "<li>" + renderInlineMd(r) + "</li>"; }).join("") +
          "</ul></div>"
        : "") +
      (Array.isArray(mm.nonGoals) && mm.nonGoals.length
        ? '<div class="db-mm-box"><h4>' + escHtml(COPY.nonGoalTitle) + "</h4><ul>" +
          mm.nonGoals.map(function (r) { return "<li>" + renderInlineMd(r) + "</li>"; }).join("") +
          "</ul></div>"
        : "") +
      "</div>" +
      (mm.memoryHook ? '<div class="db-mm-hook"><strong>记忆钩子</strong><span>' + escHtml(mm.memoryHook) + "</span></div>" : "") +
      "</div>"
    );
  }
  return "";
}

function renderChapterContent(ch) {
  pageDiagrams = {};
  const tone = getToneStyle(ch.tone);
  const chIdx = BOOK.chapters.findIndex(function (c) { return c.id === ch.id; });
  const prevCh = chIdx > 0 ? BOOK.chapters[chIdx - 1] : null;
  const nextCh = chIdx >= 0 && chIdx < BOOK.chapters.length - 1 ? BOOK.chapters[chIdx + 1] : null;
  const isRead = userState.readChapters.indexOf(ch.id) >= 0;
  const chOpenCount = countOpenForChapter(ch.id);

  const sectionsHtml = (ch.sections || []).map(function (sec) {
    const secCount = countTotalForTarget("section", sec.id);
    return (
      '<section class="db-section" id="sec-' + escHtml(sec.id) + '" data-section-id="' + escHtml(sec.id) + '" data-section-title="' + escHtml(sec.title) + '">' +
      '<div class="db-section-head">' +
      '<div><h2>' + escHtml(sec.title) + "</h2>" +
      (sec.summary ? '<p class="db-section-summary">' + escHtml(sec.summary) + "</p>" : "") +
      "</div>" +
      '<button class="db-mini-btn' + (secCount ? " has-notes" : "") + '" data-ann-target="section" data-ann-id="' + escHtml(sec.id) + '" data-ann-label="小节：' + escHtml(sec.title) + '" data-ann-quote="' + escHtml(sec.summary || sec.title) + '" data-ann-kind="question">' +
      (secCount ? "💬 " + secCount : "+ 批注/追问") +
      "</button></div>" +
      (sec.blocks || []).map(function (b) { return renderBlock(b, ch.tone); }).join("") +
      "</section>"
    );
  }).join("");

  const suggestHtml = Array.isArray(ch.suggestedQuestions) && ch.suggestedQuestions.length
    ? '<div class="db-suggest-box">' +
      '<div class="db-suggest-head"><h3>🤔 本章延伸追问（一键攒进追问清单发给 AI）</h3></div>' +
      '<div class="db-suggest-list">' +
      ch.suggestedQuestions.map(function (q, idx) {
        return (
          '<div class="db-suggest-item">' +
          "<span>" + (idx + 1) + ". " + escHtml(q) + "</span>" +
          '<button class="db-mini-btn" data-quick-ask="' + escHtml(q) + '">+ 加入追问</button>' +
          "</div>"
        );
      }).join("") +
      "</div></div>"
    : "";

  const changelogHtml = ch.type === "overview" && Array.isArray(BOOK.changelog) && BOOK.changelog.length > 0
    ? '<section class="db-section" id="sec-changelog">' +
      '<div class="db-section-head"><div><h2>📜 本书修订记录</h2><p class="db-section-summary">每次把批注/追问发给 AI 修订后都会自动记录版本变更</p></div></div>' +
      BOOK.changelog.map(function (c) {
        return (
          '<div class="db-changelog-item">' +
          '<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">' +
          '<span class="db-ver-pill">v' + escHtml(c.version) + "</span>" +
          '<span style="font-size:12px;color:var(--muted);">' + escHtml(c.date || "") + "</span>" +
          "</div>" +
          '<div style="font-size:13.5px;color:var(--ink-2);">' + escHtml(c.summary || "") + "</div>" +
          "</div>"
        );
      }).join("") +
      "</section>"
    : "";

  const metaParts = [];
  if (ch.readingMinutes) metaParts.push("约 " + ch.readingMinutes + " 分钟");
  if (SOURCE_META.name) metaParts.push(SOURCE_META.name + (SOURCE_META.ref ? " (" + SOURCE_META.ref + ")" : ""));

  return (
    '<article class="db-article" id="book-article">' +
    renderLayerStrip(ch) +
    '<header class="db-hero">' +
    '<div class="db-hero-top">' +
    '<div class="db-hero-badges">' +
    '<span class="db-tone-badge" style="background:' + tone.bg + ";color:" + tone.fg + ";border-color:" + tone.bd + '">' + escHtml(ch.badge || "CH") + "</span>" +
    '<span class="db-hero-meta">' + escHtml(metaParts.join(" · ")) + "</span>" +
    "</div>" +
    '<div class="db-hero-actions">' +
    '<button class="db-mini-btn' + (isRead ? " active" : "") + '" data-toggle-read="' + escHtml(ch.id) + '">' + (isRead ? "✓ 已读本章" : "○ 标为已读") + "</button>" +
    '<button class="db-mini-btn' + (chOpenCount ? " has-notes" : "") + '" data-ann-target="chapter" data-ann-id="' + escHtml(ch.id) + '" data-ann-label="章节：' + escHtml(ch.title) + '" data-ann-quote="" data-ann-kind="question">' +
    (chOpenCount ? "💬 本章批注 " + chOpenCount : "+ 本章追问") +
    "</button>" +
    "</div></div>" +
    "<h1>" + escHtml(ch.title) + "</h1>" +
    (ch.subtitle ? '<p class="db-hero-sub">' + escHtml(ch.subtitle) + "</p>" : "") +
    "</header>" +
    renderMentalModelCard(ch) +
    (ch.diagram ? renderDiagramCard(ch.diagram, ch.tone, false) : "") +
    sectionsHtml +
    suggestHtml +
    changelogHtml +
    '<nav class="db-pager">' +
    (prevCh
      ? '<button class="db-pager-btn prev" data-jump-chapter="' + escHtml(prevCh.id) + '"><div class="db-pager-dir">← 上一章</div><div class="db-pager-title">' + escHtml((prevCh.badge ? prevCh.badge + " · " : "") + prevCh.title) + "</div></button>"
      : "<div></div>") +
    (nextCh
      ? '<button class="db-pager-btn next" data-jump-chapter="' + escHtml(nextCh.id) + '"><div class="db-pager-dir">下一章 →</div><div class="db-pager-title">' + escHtml((nextCh.badge ? nextCh.badge + " · " : "") + nextCh.title) + "</div></button>"
      : "<div></div>") +
    "</nav>" +
    "</article>"
  );
}
