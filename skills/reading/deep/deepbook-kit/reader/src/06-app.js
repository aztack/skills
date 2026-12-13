// ============================================================================
// 06-app.js — GitBook Shell, Search, Cheat Sheet, Drawer & Event Wiring
// ============================================================================
function renderSidebar() {
  const totalCh = BOOK.chapters.length;
  const readCount = userState.readChapters.filter(function (id) { return chapterById.has(id); }).length;
  const pct = totalCh ? Math.round((readCount / totalCh) * 100) : 0;

  function renderGroup(label, list) {
    if (!list.length) return "";
    return (
      '<div class="db-toc-group-label">' + escHtml(label) + "</div>" +
      list.map(function (ch) {
        const active = ch.id === ui.currentChapterId;
        const tone = getToneStyle(ch.tone);
        const openCnt = countOpenForChapter(ch.id);
        const isRead = userState.readChapters.indexOf(ch.id) >= 0;
        const subs = active && Array.isArray(ch.sections) && ch.sections.length
          ? '<div class="db-toc-sublist">' +
            ch.sections.map(function (s) {
              const sc = countTotalForTarget("section", s.id);
              return (
                '<button class="db-toc-sublink" data-jump-section="' + escHtml(s.id) + '">' +
                '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escHtml(s.title) + "</span>" +
                (sc ? '<span class="db-ann-dot">' + sc + "</span>" : "") +
                "</button>"
              );
            }).join("") +
            "</div>"
          : "";

        return (
          '<div class="db-toc-item">' +
          '<button class="db-toc-link' + (active ? " active" : "") + '" data-jump-chapter="' + escHtml(ch.id) + '">' +
          '<span class="db-tone-badge" style="background:' + tone.bg + ";color:" + tone.fg + ";border-color:" + tone.bd + '">' + escHtml(ch.badge || "CH") + "</span>" +
          '<span class="db-toc-title" title="' + escHtml(ch.title) + '">' + escHtml(ch.title) + "</span>" +
          (openCnt ? '<span class="db-ann-dot" title="待处理批注/追问">' + openCnt + "</span>" : "") +
          (isRead ? '<span class="db-toc-check" title="已读">✓</span>' : "") +
          "</button>" +
          subs +
          "</div>"
        );
      }).join("")
    );
  }

  const overviewChs = BOOK.chapters.filter(function (c) { return c.type === "overview"; });
  const layerChs = BOOK.chapters.filter(function (c) { return c.type === "layer"; });
  const otherChs = BOOK.chapters.filter(function (c) { return c.type !== "overview" && c.type !== "layer"; });

  return (
    '<aside class="db-sidebar' + (ui.sidebarCollapsed ? " collapsed" : "") + '">' +
    '<div class="db-brand">' +
    '<div class="db-brand-top">' +
    '<div class="db-book-title" title="' + escHtml(BOOK.title) + '">' + escHtml(BOOK.title) + "</div>" +
    '<span class="db-ver-pill">v' + escHtml(BOOK.version || 1) + "</span>" +
    "</div>" +
    '<div class="db-source-meta">' +
    '<span class="db-kind-pill">' + escHtml(COPY.kindBadge) + "</span>" +
    (SOURCE_META.name ? "<span>" + escHtml(SOURCE_META.name) + "</span>" : "") +
    (SOURCE_META.version ? "<code>" + escHtml(SOURCE_META.version) + "</code>" : "") +
    (SOURCE_META.ref ? "<code>" + escHtml(SOURCE_META.ref) + "</code>" : "") +
    "</div></div>" +
    '<div class="db-sidebar-tools">' +
    '<button class="db-search-btn" data-open-modal="search"><span>🔍 ' + escHtml(COPY.searchPlaceholder) + '</span><span class="db-kbd">⌘K</span></button>' +
    '<button class="db-cheat-btn" data-open-modal="cheat">🧠 ' + escHtml(COPY.cheatTitle) + ' <span class="db-kbd">M</span></button>' +
    "</div>" +
    '<nav class="db-toc">' +
    renderGroup("全局视图", overviewChs) +
    renderGroup(COPY.tocLayerGroup, layerChs) +
    renderGroup(COPY.tocOtherGroup, otherChs) +
    "</nav>" +
    '<div class="db-sidebar-foot">' +
    '<div class="db-prog-row"><span>阅读进度</span><span>' + readCount + " / " + totalCh + " 章 (" + pct + "%)</span></div>" +
    '<div class="db-prog-track"><div class="db-prog-fill" style="width:' + pct + '%"></div></div>' +
    '<div class="db-runtime-foot"><span>DeepBook Reader</span><span class="mono">v' + escHtml(RUNTIME_VERSION) + "</span></div>" +
    "</div></aside>"
  );
}

function renderTopbar(ch) {
  const openTotal = countAnns(function (a) { return a.status === "open"; });
  return (
    '<header class="db-topbar">' +
    '<div class="db-topbar-left">' +
    '<button class="db-icon-btn" data-toggle-sidebar title="展开/收起目录">☰</button>' +
    '<div class="db-breadcrumb">' +
    "<span>" + escHtml(BOOK.title) + "</span>" +
    "<span>/</span>" +
    "<strong>" + escHtml((ch.badge ? ch.badge + " · " : "") + ch.title) + "</strong>" +
    "</div></div>" +
    '<div class="db-topbar-right">' +
    '<span id="db-save-pill" class="db-save-pill' + (storageStatus.ok ? "" : " err") + '">' + escHtml(storageStatus.msg) + "</span>" +
    '<div class="db-font-grp">' +
    '<button data-font-delta="-1" title="缩小字号">A−</button>' +
    '<button data-font-delta="reset" title="恢复默认字号">' + (userState.prefs.fontSize || 15) + "</button>" +
    '<button data-font-delta="1" title="放大字号">A+</button>' +
    "</div>" +
    '<button class="db-icon-btn" data-toggle-theme title="切换浅色/深色主题">' + (userState.prefs.theme === "dark" ? "☀️" : "🌙") + "</button>" +
    '<button class="db-icon-btn' + (ui.drawerOpen ? " active" : "") + '" data-toggle-drawer>' +
    "💬 批注与追问" +
    (openTotal ? ' <span class="db-ann-dot">' + openTotal + "</span>" : "") +
    "</button>" +
    '<button class="db-btn-primary" data-open-modal="ai">✨ 发给 AI' + (openTotal ? " (" + openTotal + ")" : "") + "</button>" +
    '<div class="db-menu-wrap">' +
    '<button class="db-icon-btn" data-toggle-datamenu title="导出与数据管理">⋯</button>' +
    (ui.dataMenuOpen
      ? '<div class="db-dropdown">' +
        '<button data-action="export-html">📦 导出含批注的书 (.html)</button>' +
        '<button data-action="export-bundle">📄 导出书 + 批注 (.json)</button>' +
        '<button data-action="export-md">📝 导出纯 Markdown (.md)</button>' +
        '<div class="sep"></div>' +
        '<button data-action="import-state">📥 导入批注状态 (.json)</button>' +
        '<div class="sep"></div>' +
        '<button class="danger" data-action="clear-local">🗑️ 清空本机全部批注</button>' +
        "</div>"
      : "") +
    "</div></div></header>"
  );
}

function renderDrawer() {
  const ch = chapterById.get(ui.currentChapterId) || BOOK.chapters[0];
  const kindLabels = { question: "❓ 追问", comment: "💬 评论", revision: "✏️ 改书" };

  const filtered = userState.annotations.filter(function (a) {
    if (ui.drawerScope === "chapter" && a.chapterId !== ch.id) return false;
    if (ui.drawerTab === "resolved") return a.status === "resolved";
    if (ui.drawerTab === "all") return true;
    return a.kind === ui.drawerTab && a.status === "open";
  });

  const openAll = countAnns(function (a) { return a.status === "open"; });
  const openQ = countAnns(function (a) { return a.status === "open" && a.kind === "question"; });
  const openC = countAnns(function (a) { return a.status === "open" && a.kind === "comment"; });
  const openR = countAnns(function (a) { return a.status === "open" && a.kind === "revision"; });
  const resolvedAll = countAnns(function (a) { return a.status === "resolved"; });

  const listHtml = filtered.length === 0
    ? '<div class="db-ann-empty">暂无记录。<br/>你可以直接在正文中<strong>划选文字</strong>、点击<strong>图中节点/连线</strong>，或在上方输入框添加评论、追问与改书建议。</div>'
    : filtered.map(function (a) {
        return (
          '<div class="db-ann-card' + (a.status === "resolved" ? " resolved" : "") + '">' +
          '<div class="db-ann-card-top">' +
          '<div style="display:flex;gap:5px;align-items:center;">' +
          '<span class="db-kind-tag db-kind-' + escHtml(a.kind) + '">' + (kindLabels[a.kind] || a.kind) + "</span>" +
          (a.status === "resolved"
            ? '<span class="db-status-resolved">✓ 已处理' + (a.resolvedInVersion ? " (v" + a.resolvedInVersion + ")" : "") + "</span>"
            : "") +
          "</div>" +
          '<span style="font-size:11px;color:var(--muted);">' + escHtml(formatShortTime(a.createdAt)) + "</span>" +
          "</div>" +
          '<button class="db-ann-loc" data-goto-ann="' + escHtml(a.id) + '">📍 ' + escHtml(a.chapterTitle || a.chapterId) + (a.targetLabel && a.targetLabel !== a.chapterTitle ? " · " + escHtml(a.targetLabel) : "") + "</button>" +
          (a.quote ? '<div class="db-ann-quote">“' + escHtml(a.quote.slice(0, 140)) + (a.quote.length > 140 ? "…" : "") + "”</div>" : "") +
          '<div class="db-ann-body">' + escHtml(a.body) + "</div>" +
          (a.aiReply
            ? '<div class="db-ann-reply"><div class="db-ann-reply-head">✨ AI 答复' + (a.resolvedInVersion ? " · 融入 v" + a.resolvedInVersion : "") + "</div><div>" + escHtml(a.aiReply) + "</div></div>"
            : "") +
          '<div class="db-ann-foot">' +
          '<span class="mono">' + escHtml(a.id.slice(0, 14)) + "</span>" +
          '<div class="db-ann-btns">' +
          '<button data-toggle-ann-status="' + escHtml(a.id) + '">' + (a.status === "resolved" ? "重开" : "标为已解决") + "</button>" +
          '<button data-delete-ann="' + escHtml(a.id) + '">删除</button>' +
          "</div></div></div>"
        );
      }).join("");

  return (
    '<div class="db-drawer-resizer' + (ui.drawerOpen ? "" : " hidden") + '" id="db-drawer-resizer" title="拖拽调整宽度"></div>' +
    '<aside class="db-drawer' + (ui.drawerOpen ? "" : " hidden") + '">' +
    '<div class="db-drawer-head"><h3>💬 批注与追问面板</h3><button class="db-mini-btn" data-toggle-drawer>收起 ×</button></div>' +
    '<div class="db-composer">' +
    '<div class="db-composer-anchor">' +
    '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">📍 ' + escHtml(ui.composer.targetLabel || ch.title) + "</span>" +
    '<button class="db-mini-btn" data-reset-anchor style="padding:2px 6px;font-size:11px;">重置到本章</button>' +
    "</div>" +
    (ui.composer.quote ? '<div class="db-composer-quote">“' + escHtml(ui.composer.quote.slice(0, 120)) + (ui.composer.quote.length > 120 ? "…" : "") + "”</div>" : "") +
    '<div class="db-kind-row">' +
    '<button class="db-kind-pill-btn' + (ui.composer.kind === "question" ? " active" : "") + '" data-composer-kind="question">❓ 追问</button>' +
    '<button class="db-kind-pill-btn' + (ui.composer.kind === "comment" ? " active" : "") + '" data-composer-kind="comment">💬 评论</button>' +
    '<button class="db-kind-pill-btn' + (ui.composer.kind === "revision" ? " active" : "") + '" data-composer-kind="revision">✏️ 建议改书</button>' +
    "</div>" +
    '<textarea id="db-composer-input" class="db-textarea" placeholder="记下你的追问、阅读批注或希望 AI 补充修改的地方…">' + escHtml(ui.composer.draftText) + "</textarea>" +
    '<div class="db-composer-foot">' +
    '<span class="db-hint">⌘/Ctrl + Enter 快速保存</span>' +
    '<button class="db-btn-primary" style="height:28px;font-size:12px;" data-submit-ann>保存到本地</button>' +
    "</div></div>" +
    '<div class="db-tabs">' +
    '<button class="db-tab' + (ui.drawerTab === "all" ? " active" : "") + '" data-drawer-tab="all">全部 (' + userState.annotations.length + ")</button>" +
    '<button class="db-tab' + (ui.drawerTab === "question" ? " active" : "") + '" data-drawer-tab="question">追问 (' + openQ + ")</button>" +
    '<button class="db-tab' + (ui.drawerTab === "revision" ? " active" : "") + '" data-drawer-tab="revision">改书 (' + openR + ")</button>" +
    '<button class="db-tab' + (ui.drawerTab === "comment" ? " active" : "") + '" data-drawer-tab="comment">评论 (' + openC + ")</button>" +
    '<button class="db-tab' + (ui.drawerTab === "resolved" ? " active" : "") + '" data-drawer-tab="resolved">已处理 (' + resolvedAll + ")</button>" +
    "</div>" +
    '<div class="db-scope-row">' +
    "<span>显示范围：<strong>" + (ui.drawerScope === "chapter" ? "仅当前章" : "全书") + "</strong></span>" +
    '<button class="db-mini-btn" data-toggle-scope>' + (ui.drawerScope === "chapter" ? "切到全书" : "只看本章") + "</button>" +
    "</div>" +
    '<div class="db-ann-list">' + listHtml + "</div>" +
    '<div class="db-drawer-foot">' +
    '<span style="font-size:12px;color:var(--muted);">待处理 ' + openAll + " 条</span>" +
    '<button class="db-btn-primary" style="height:30px;font-size:12px;" data-open-modal="ai">✨ 打包发给 AI</button>' +
    "</div></aside>"
  );
}

function runFullTextSearch(query) {
  const q = String(query || "").trim().toLowerCase();
  const results = [];
  BOOK.chapters.forEach(function (ch) {
    if (!q || ch.title.toLowerCase().indexOf(q) >= 0 || (ch.subtitle || "").toLowerCase().indexOf(q) >= 0) {
      results.push({ chapterId: ch.id, sectionId: null, title: (ch.badge ? ch.badge + " · " : "") + ch.title, snippet: ch.subtitle || (ch.mentalModel && ch.mentalModel.oneLiner) || "" });
    }
    if (ch.diagram && q) {
      const dNodes = [];
      if (ch.diagram.kind === "layered-stack") {
        (ch.diagram.layers || []).forEach(function (l) { (l.nodes || []).forEach(function (n) { dNodes.push(n); }); });
        (ch.diagram.crossCutting || []).forEach(function (n) { dNodes.push(n); });
      } else if (ch.diagram.kind === "layer-arch") {
        (ch.diagram.columns || []).forEach(function (c) { (c.nodes || []).forEach(function (n) { dNodes.push(n); }); });
      }
      dNodes.forEach(function (n) {
        const blob = [n.label, n.sub, n.summary, getNodeRefs(n).join(" ")].join(" ").toLowerCase();
        if (blob.indexOf(q) >= 0) {
          results.push({ chapterId: ch.id, sectionId: n.sectionId || null, title: "🔷 图节点：" + n.label + "（" + ch.title + "）", snippet: n.summary || n.sub || getNodeRefs(n).join(", ") });
        }
      });
    }
    (ch.sections || []).forEach(function (s) {
      const textParts = [s.title, s.summary || ""];
      (s.blocks || []).forEach(function (b) {
        if (b.content) textParts.push(b.content);
        if (b.file) textParts.push(b.file);
        if (b.code) textParts.push(b.code);
        if (b.source) textParts.push(b.source);
        if (b.location) textParts.push(b.location);
        if (b.text) textParts.push(b.text);
      });
      const joined = textParts.join(" ");
      const pos = q ? joined.toLowerCase().indexOf(q) : -1;
      if (q && pos >= 0) {
        const start = Math.max(0, pos - 30);
        results.push({
          chapterId: ch.id,
          sectionId: s.id,
          title: ch.title + " › " + s.title,
          snippet: (start > 0 ? "…" : "") + joined.slice(start, start + 130).replace(/\s+/g, " ") + "…"
        });
      }
    });
  });
  return results.slice(0, 24);
}

function renderModal() {
  if (!ui.modal) return '<div class="db-modal-mask hidden"></div>';

  if (ui.modal === "search") {
    const hits = runFullTextSearch(ui.searchQuery);
    return (
      '<div class="db-modal-mask" data-close-modal-mask>' +
      '<div class="db-modal">' +
      '<div class="db-modal-head"><h3>🔍 全书快速检索</h3><button class="db-mini-btn" data-close-modal>Esc 关闭</button></div>' +
      '<div class="db-modal-body">' +
      '<input id="db-search-input" class="db-search-input" type="text" placeholder="' + escHtml(COPY.searchPlaceholder) + '" value="' + escHtml(ui.searchQuery) + '" />' +
      (hits.length
        ? hits.map(function (h) {
            return (
              '<button class="db-search-item" data-search-jump-ch="' + escHtml(h.chapterId) + '" data-search-jump-sec="' + escHtml(h.sectionId || "") + '">' +
              '<div class="db-search-meta">' + escHtml(h.title) + "</div>" +
              '<div class="db-search-snippet">' + escHtml(h.snippet) + "</div>" +
              "</button>"
            );
          }).join("")
        : '<div style="text-align:center;color:var(--muted);padding:28px;">没有匹配内容</div>') +
      "</div></div></div>"
    );
  }

  if (ui.modal === "cheat") {
    const ov = BOOK.chapters.find(function (c) { return c.type === "overview"; });
    const mm = BOOK.mentalModel || {};
    return (
      '<div class="db-modal-mask" data-close-modal-mask>' +
      '<div class="db-modal wide">' +
      '<div class="db-modal-head"><h3>🧠 ' + escHtml(COPY.cheatTitle) + " · " + escHtml(BOOK.title) + '</h3><button class="db-mini-btn" data-close-modal>关闭 ×</button></div>' +
      '<div class="db-modal-body">' +
      '<div class="db-mm-card" style="margin-bottom:16px;">' +
      '<div class="db-mm-tag" style="margin-bottom:6px;">一句话记住全局</div>' +
      '<p class="db-mm-oneliner" style="margin-bottom:8px;">' + escHtml(mm.oneLiner || "") + "</p>" +
      (mm.analogy ? '<div class="db-mm-hook"><strong>类比</strong><span>' + escHtml(mm.analogy) + "</span></div>" : "") +
      "</div>" +
      (ov && ov.diagram ? renderDiagramCard(ov.diagram, "teal", true) : "") +
      '<h4 style="margin:18px 0 8px;">逐层记忆口诀（点任意卡片直达该层细节）</h4>' +
      '<div class="db-cheat-grid">' +
      layerChapters.map(function (lc) {
        const tone = getToneStyle(lc.tone);
        const lmm = lc.mentalModel || {};
        return (
          '<div class="db-cheat-layer" data-cheat-jump="' + escHtml(lc.id) + '" style="border-top:3px solid ' + tone.fg + ';">' +
          '<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">' +
          '<span class="db-tone-badge" style="background:' + tone.bg + ";color:" + tone.fg + ";border-color:" + tone.bd + '">' + escHtml(lc.badge || "L") + "</span>" +
          "<strong>" + escHtml(lc.title) + "</strong>" +
          "</div>" +
          '<div style="font-size:12.5px;color:var(--ink-2);margin-bottom:6px;">' + escHtml(lmm.oneLiner || lc.subtitle || "") + "</div>" +
          (lmm.memoryHook ? '<div style="font-size:12px;color:' + tone.fg + ';">💡 ' + escHtml(lmm.memoryHook) + "</div>" : "") +
          "</div>"
        );
      }).join("") +
      "</div>" +
      (Array.isArray(mm.invariants) && mm.invariants.length
        ? '<div class="db-callout invariant" style="margin-top:16px;"><div class="db-callout-title">🔒 ' + escHtml(COPY.invariantsTitle) + '</div><div class="db-callout-body"><ul>' +
          mm.invariants.map(function (inv) { return "<li>" + renderInlineMd(inv) + "</li>"; }).join("") +
          "</ul></div></div>"
        : "") +
      "</div></div></div>"
    );
  }

  if (ui.modal === "ai") {
    const openQ = countAnns(function (a) { return a.status === "open" && a.kind === "question"; });
    const openR = countAnns(function (a) { return a.status === "open" && a.kind === "revision"; });
    const openC = countAnns(function (a) { return a.status === "open" && a.kind === "comment"; });
    const promptText = buildAIPrompt();
    return (
      '<div class="db-modal-mask" data-close-modal-mask>' +
      '<div class="db-modal">' +
      '<div class="db-modal-head"><h3>✨ 发给 AI：继续追问 / 直接修订这本书</h3><button class="db-mini-btn" data-close-modal>关闭 ×</button></div>' +
      '<div class="db-modal-body">' +
      '<div class="db-ai-modes">' +
      '<button class="db-ai-mode' + (ui.aiOpt.mode === "revision" ? " active" : "") + '" data-ai-mode="revision">' +
      "<strong>🛠️ 追问并修改这本书（推荐）</strong>" +
      "<span>AI 核验原始资料解答问题，并把新理解与纠偏直接融进书稿与结构图，输出新版 HTML</span>" +
      "</button>" +
      '<button class="db-ai-mode' + (ui.aiOpt.mode === "followup" ? " active" : "") + '" data-ai-mode="followup">' +
      "<strong>❓ 仅追问答疑</strong>" +
      "<span>AI 结合原始资料逐条解答当前攒下的问题，不改动现有书文件</span>" +
      "</button>" +
      "</div>" +
      '<div class="db-ai-checks">' +
      '<label><input type="checkbox" data-ai-chk="includeQuestions"' + (ui.aiOpt.includeQuestions ? " checked" : "") + " /> 待处理追问 (" + openQ + ")</label>" +
      '<label><input type="checkbox" data-ai-chk="includeRevisions"' + (ui.aiOpt.includeRevisions ? " checked" : "") + " /> 改书建议 (" + openR + ")</label>" +
      '<label><input type="checkbox" data-ai-chk="includeComments"' + (ui.aiOpt.includeComments ? " checked" : "") + " /> 阅读评论 (" + openC + ")</label>" +
      '<label><input type="checkbox" data-ai-chk="onlyCurrentChapter"' + (ui.aiOpt.onlyCurrentChapter ? " checked" : "") + " /> 仅当前章</label>" +
      "</div>" +
      '<div style="margin-bottom:10px;">' +
      '<input id="db-ai-extra" class="db-search-input" style="margin-bottom:0;padding:8px 11px;font-size:13px;" type="text" placeholder="可选：追加一句总体指令（如“把第 2 层再写通俗些”或“补一张案例演练流程”）" value="' + escHtml(ui.aiOpt.extraNote) + '" />' +
      "</div>" +
      '<div style="font-size:12px;color:var(--muted);margin-bottom:6px;">生成的提示词（可直接微调后复制）：</div>' +
      '<textarea id="db-ai-prompt-out" class="db-prompt-box">' + escHtml(promptText) + "</textarea>" +
      '<div style="margin-top:10px;padding:10px 12px;border-radius:8px;background:var(--accent-soft);font-size:12.5px;color:var(--ink-2);">' +
      "<strong>使用方式：</strong>第 1 步复制上方提示词发给 AI；若选择「修改这本书」，第 2 步点击下方按钮导出带批注的书（<code>.html</code> 或更轻量的 <code>.json</code>），一并发给 AI 即可无缝修订。" +
      "</div></div>" +
      '<div class="db-modal-foot">' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="db-icon-btn" data-action="export-html">📦 导出带批注的书 (.html)</button>' +
      '<button class="db-icon-btn" data-action="export-bundle">📄 导出轻量书+批注 (.json)</button>' +
      "</div>" +
      '<button class="db-btn-primary" data-copy-ai-prompt>📋 一键复制提示词</button>' +
      "</div></div></div>"
    );
  }

  if (ui.modal === "fullscreen-diag" && ui.fullscreenDiag) {
    return (
      '<div class="db-modal-mask" data-close-modal-mask>' +
      '<div class="db-modal wide">' +
      '<div class="db-modal-head"><h3>🔍 结构图全景视图</h3><button class="db-mini-btn" data-close-modal>Esc 关闭</button></div>' +
      '<div class="db-modal-body">' +
      renderDiagramCard(ui.fullscreenDiag.diag, ui.fullscreenDiag.tone, true) +
      "</div></div></div>"
    );
  }

  return '<div class="db-modal-mask hidden"></div>';
}

function renderApp() {
  applyPrefs();
  const ch = chapterById.get(ui.currentChapterId) || BOOK.chapters[0];
  ui.currentChapterId = ch.id;

  const readerEl = document.getElementById("db-reader-scroll");
  const prevScroll = readerEl ? readerEl.scrollTop : 0;
  const tocEl = document.querySelector(".db-toc");
  const prevTocScroll = tocEl ? tocEl.scrollTop : 0;
  const annListEl = document.querySelector(".db-ann-list");
  const prevAnnScroll = annListEl ? annListEl.scrollTop : 0;
  const modalBodyEl = document.querySelector(".db-modal-body");
  const prevModalScroll = modalBodyEl ? modalBodyEl.scrollTop : 0;
  const prevDiagScrolls = {};
  document.querySelectorAll("[data-diag-card]").forEach(function (card) {
    const dk = card.getAttribute("data-diag-card");
    const vp = card.querySelector(".db-diag-viewport");
    if (dk && vp) prevDiagScrolls[dk] = { left: vp.scrollLeft, top: vp.scrollTop };
  });

  const root = document.getElementById("app-root");
  root.innerHTML =
    '<div class="db-shell">' +
    renderSidebar() +
    '<div class="db-main-wrap">' +
    renderTopbar(ch) +
    '<div class="db-body">' +
    '<main class="db-reader" id="db-reader-scroll">' +
    renderChapterContent(ch) +
    "</main>" +
    renderDrawer() +
    "</div></div></div>" +
    '<div id="db-sel-pop" class="db-sel-pop hidden">' +
    '<button data-sel-action="question">❓ 追问</button>' +
    '<button data-sel-action="comment">💬 评论</button>' +
    '<button data-sel-action="revision">✏️ 建议改书</button>' +
    "</div>" +
    renderModal();

  const newReader = document.getElementById("db-reader-scroll");
  if (newReader && renderApp._preserveScroll) {
    newReader.scrollTop = prevScroll;
    document.querySelectorAll("[data-diag-card]").forEach(function (card) {
      const dk = card.getAttribute("data-diag-card");
      const vp = card.querySelector(".db-diag-viewport");
      const saved = dk ? prevDiagScrolls[dk] : null;
      if (vp && saved) { vp.scrollLeft = saved.left; vp.scrollTop = saved.top; }
    });
  }
  const newToc = document.querySelector(".db-toc");
  if (newToc) newToc.scrollTop = prevTocScroll;
  const newAnnList = document.querySelector(".db-ann-list");
  if (newAnnList) newAnnList.scrollTop = prevAnnScroll;
  const newModalBody = document.querySelector(".db-modal-body");
  if (newModalBody && renderApp._preserveScroll) newModalBody.scrollTop = prevModalScroll;
  renderApp._preserveScroll = false;

  if (ui.modal === "search") {
    const si = document.getElementById("db-search-input");
    if (si) { si.focus({ preventScroll: true }); si.setSelectionRange(si.value.length, si.value.length); }
  }
  bindDrawerResizer();
}

function rerenderDiagramInPlace(diagKey) {
  const entry = diagKey ? pageDiagrams[diagKey] : null;
  if (!entry) {
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }
  let targetCard = null;
  document.querySelectorAll("[data-diag-card]").forEach(function (el) {
    if (el.getAttribute("data-diag-card") === diagKey) targetCard = el;
  });
  if (!targetCard) {
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }
  const oldVp = targetCard.querySelector(".db-diag-viewport");
  const prevLeft = oldVp ? oldVp.scrollLeft : 0;
  const prevTop = oldVp ? oldVp.scrollTop : 0;
  const isFs = diagKey.indexOf("fs-") === 0;
  const wrap = document.createElement("div");
  wrap.innerHTML = renderDiagramCard(entry.diag, entry.tone, isFs, diagKey);
  const nextCard = wrap.firstElementChild;
  if (!nextCard) return;
  targetCard.replaceWith(nextCard);
  const nextVp = nextCard.querySelector(".db-diag-viewport");
  if (nextVp) {
    nextVp.scrollLeft = prevLeft;
    nextVp.scrollTop = prevTop;
  }
}

function navigateToChapter(chId, sectionId) {
  if (!chapterById.has(chId)) return;
  const ch = chapterById.get(chId);
  ui.currentChapterId = chId;
  ui.dataMenuOpen = false;
  if (ui.composer.targetType === "chapter") syncComposerDefaultAnchor(ch);
  if (window.innerWidth <= 960) ui.sidebarCollapsed = true;
  try {
    const hash = "#" + chId + (sectionId ? "/" + sectionId : "");
    if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
  } catch (_) {}

  renderApp._preserveScroll = false;
  renderApp();
  const reader = document.getElementById("db-reader-scroll");
  if (sectionId) scrollToSection(sectionId);
  else if (reader) reader.scrollTop = 0;
}

function scrollToSection(sectionId) {
  const el = document.getElementById("sec-" + sectionId);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  el.classList.remove("flash");
  void el.offsetWidth;
  el.classList.add("flash");
}

function openComposerWithAnchor(opts) {
  const ch = chapterById.get(opts.chapterId || ui.currentChapterId) || BOOK.chapters[0];
  ui.composer.kind = opts.kind || "question";
  ui.composer.chapterId = ch.id;
  ui.composer.chapterTitle = (ch.badge ? ch.badge + " · " : "") + ch.title;
  ui.composer.targetType = opts.targetType || "chapter";
  ui.composer.targetId = opts.targetId || ch.id;
  ui.composer.targetLabel = opts.targetLabel || ch.title;
  ui.composer.quote = opts.quote || "";
  ui.drawerOpen = true;
  renderApp._preserveScroll = true;
  renderApp();
  const ta = document.getElementById("db-composer-input");
  if (ta) ta.focus({ preventScroll: true });
}

function submitComposerAnnotation() {
  const ta = document.getElementById("db-composer-input");
  const body = (ta ? ta.value : ui.composer.draftText || "").trim();
  if (!body) { showToast("请先输入内容再保存"); return; }
  const ts = nowIso();
  userState.annotations.unshift({
    id: uid("ann"),
    kind: ui.composer.kind || "question",
    status: "open",
    chapterId: ui.composer.chapterId || ui.currentChapterId,
    chapterTitle: ui.composer.chapterTitle || "",
    targetType: ui.composer.targetType || "chapter",
    targetId: ui.composer.targetId || ui.currentChapterId,
    targetLabel: ui.composer.targetLabel || "",
    quote: ui.composer.quote || "",
    body: body,
    createdAt: ts,
    updatedAt: ts,
    aiReply: null,
    resolvedInVersion: null
  });
  ui.composer.draftText = "";
  ui.composer.quote = "";
  persistState();
  renderApp._preserveScroll = true;
  renderApp();
  showToast("已保存到本地");
}

let pendingSelection = null;

function hideSelPop() {
  const pop = document.getElementById("db-sel-pop");
  if (pop) pop.classList.add("hidden");
}

function handleSelectionChange() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed) { hideSelPop(); return; }
  const text = sel.toString().trim();
  if (text.length < 2) { hideSelPop(); return; }
  const article = document.getElementById("book-article");
  if (!article || !article.contains(sel.anchorNode)) { hideSelPop(); return; }
  const range = sel.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  if (!rect || (rect.width === 0 && rect.height === 0)) { hideSelPop(); return; }

  let node = sel.anchorNode;
  if (node.nodeType === 3) node = node.parentElement;
  const secEl = node && node.closest ? node.closest("section[data-section-id]") : null;
  const ch = chapterById.get(ui.currentChapterId) || BOOK.chapters[0];

  pendingSelection = {
    chapterId: ch.id,
    targetType: secEl ? "section" : "quote",
    targetId: secEl ? secEl.getAttribute("data-section-id") : ch.id,
    targetLabel: secEl ? "小节：" + secEl.getAttribute("data-section-title") : "正文划词",
    quote: text.slice(0, 260)
  };

  const pop = document.getElementById("db-sel-pop");
  if (pop) {
    pop.style.left = clamp(rect.left + rect.width / 2, 110, window.innerWidth - 110) + "px";
    pop.style.top = Math.max(58, rect.top - 8) + "px";
    pop.classList.remove("hidden");
  }
}

function bindDrawerResizer() {
  const resizer = document.getElementById("db-drawer-resizer");
  if (!resizer || resizer._bound) return;
  resizer._bound = true;
  resizer.addEventListener("mousedown", function (e) {
    e.preventDefault();
    resizer.classList.add("dragging");
    const startX = e.clientX;
    const startW = userState.prefs.drawerWidth || 392;
    function onMove(ev) {
      const nextW = clamp(startW + (startX - ev.clientX), 300, Math.min(680, Math.round(window.innerWidth * 0.52)));
      userState.prefs.drawerWidth = nextW;
      document.documentElement.style.setProperty("--drawer-w", nextW + "px");
    }
    function onUp() {
      resizer.classList.remove("dragging");
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      persistState();
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  });
}

// Global Click Delegation
document.addEventListener("click", function (e) {
  const target = e.target;
  if (ui.dataMenuOpen && !target.closest(".db-menu-wrap")) {
    ui.dataMenuOpen = false;
    renderApp._preserveScroll = true;
    renderApp();
  }

  const selBtn = target.closest("[data-sel-action]");
  if (selBtn && pendingSelection) {
    const kind = selBtn.getAttribute("data-sel-action");
    hideSelPop();
    try { window.getSelection().removeAllRanges(); } catch (_) {}
    openComposerWithAnchor(Object.assign({ kind: kind }, pendingSelection));
    return;
  }

  if (target.hasAttribute("data-close-modal-mask") || target.closest("[data-close-modal]")) {
    ui.modal = null;
    ui.fullscreenDiag = null;
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }

  const jumpChEl = target.closest("[data-jump-chapter]");
  if (jumpChEl) {
    ui.modal = null;
    navigateToChapter(jumpChEl.getAttribute("data-jump-chapter"), jumpChEl.getAttribute("data-jump-section-target") || null);
    return;
  }

  const cheatJump = target.closest("[data-cheat-jump]");
  if (cheatJump) {
    ui.modal = null;
    navigateToChapter(cheatJump.getAttribute("data-cheat-jump"));
    return;
  }

  const searchJump = target.closest("[data-search-jump-ch]");
  if (searchJump) {
    ui.modal = null;
    navigateToChapter(searchJump.getAttribute("data-search-jump-ch"), searchJump.getAttribute("data-search-jump-sec") || null);
    return;
  }

  const jumpSecEl = target.closest("[data-jump-section]");
  if (jumpSecEl) {
    scrollToSection(jumpSecEl.getAttribute("data-jump-section"));
    return;
  }

  const svgNode = target.closest(".db-svg-node");
  if (svgNode) {
    const diagKey = svgNode.getAttribute("data-diag");
    const entry = pageDiagrams[diagKey];
    if (!entry) return;
    const stepIdxAttr = svgNode.getAttribute("data-step-idx");
    if (stepIdxAttr != null) {
      ui.flowStepIdx[diagKey] = Number(stepIdxAttr);
      rerenderDiagramInPlace(diagKey);
      return;
    }
    const nodeId = svgNode.getAttribute("data-node-id");
    const data = findDiagramItem(entry.diag, "node", nodeId);
    if (data) {
      ui.diagSelected[diagKey] = { type: "node", id: nodeId, data: data };
      rerenderDiagramInPlace(diagKey);
    }
    return;
  }

  const svgEdge = target.closest(".db-svg-edge");
  if (svgEdge) {
    const diagKey = svgEdge.getAttribute("data-diag");
    const edgeId = svgEdge.getAttribute("data-edge-id");
    const entry = pageDiagrams[diagKey];
    if (!entry) return;
    const data = findDiagramItem(entry.diag, "edge", edgeId);
    if (data) {
      ui.diagSelected[diagKey] = { type: "edge", id: edgeId, data: data };
      rerenderDiagramInPlace(diagKey);
    }
    return;
  }

  const clearDiag = target.closest("[data-diag-clear]");
  if (clearDiag) {
    const dk = clearDiag.getAttribute("data-diag-clear");
    delete ui.diagSelected[dk];
    rerenderDiagramInPlace(dk);
    return;
  }

  const zoomBtn = target.closest("[data-diag-zoom]");
  if (zoomBtn) {
    const diagKey = zoomBtn.getAttribute("data-diag-zoom");
    const delta = zoomBtn.getAttribute("data-delta");
    const cur = ui.diagZoom[diagKey] || 1;
    ui.diagZoom[diagKey] = delta === "reset" ? 1 : clamp(Math.round((cur + Number(delta)) * 100) / 100, 0.55, 2.2);
    rerenderDiagramInPlace(diagKey);
    return;
  }

  const fsBtn = target.closest("[data-diag-fs]");
  if (fsBtn) {
    const entry = pageDiagrams[fsBtn.getAttribute("data-diag-fs")];
    if (entry) {
      ui.fullscreenDiag = entry;
      ui.modal = "fullscreen-diag";
      renderApp._preserveScroll = true;
      renderApp();
    }
    return;
  }

  const fPrev = target.closest("[data-flow-prev]");
  if (fPrev) {
    const dk = fPrev.getAttribute("data-flow-prev");
    ui.flowStepIdx[dk] = Math.max(0, (ui.flowStepIdx[dk] || 0) - 1);
    rerenderDiagramInPlace(dk);
    return;
  }
  const fNext = target.closest("[data-flow-next]");
  if (fNext) {
    const dk = fNext.getAttribute("data-flow-next");
    const entry = pageDiagrams[dk];
    const maxI = entry && entry.diag.steps ? entry.diag.steps.length - 1 : 0;
    ui.flowStepIdx[dk] = Math.min(maxI, (ui.flowStepIdx[dk] || 0) + 1);
    rerenderDiagramInPlace(dk);
    return;
  }
  const fGoto = target.closest("[data-flow-goto]");
  if (fGoto) {
    const dk = fGoto.getAttribute("data-flow-goto");
    ui.flowStepIdx[dk] = Number(fGoto.getAttribute("data-step"));
    rerenderDiagramInPlace(dk);
    return;
  }

  if (target.closest("[data-toggle-sidebar]")) {
    ui.sidebarCollapsed = !ui.sidebarCollapsed;
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }
  if (target.closest("[data-toggle-drawer]")) {
    ui.drawerOpen = !ui.drawerOpen;
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }
  if (target.closest("[data-toggle-theme]")) {
    userState.prefs.theme = userState.prefs.theme === "dark" ? "light" : "dark";
    persistState();
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }
  const fontBtn = target.closest("[data-font-delta]");
  if (fontBtn) {
    const d = fontBtn.getAttribute("data-font-delta");
    userState.prefs.fontSize = d === "reset" ? 15 : clamp((userState.prefs.fontSize || 15) + Number(d), 12, 20);
    persistState();
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }
  if (target.closest("[data-toggle-datamenu]")) {
    ui.dataMenuOpen = !ui.dataMenuOpen;
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }
  const openModalBtn = target.closest("[data-open-modal]");
  if (openModalBtn) {
    ui.modal = openModalBtn.getAttribute("data-open-modal");
    ui.dataMenuOpen = false;
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }

  const readBtn = target.closest("[data-toggle-read]");
  if (readBtn) {
    const chId = readBtn.getAttribute("data-toggle-read");
    const idx = userState.readChapters.indexOf(chId);
    if (idx >= 0) userState.readChapters.splice(idx, 1);
    else userState.readChapters.push(chId);
    persistState();
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }

  const copyBtn = target.closest("[data-copy-snippet]");
  if (copyBtn) {
    copyText(copyBtn.getAttribute("data-copy-snippet") || "").then(function () { showToast("已复制到剪贴板"); });
    return;
  }

  const annBtn = target.closest("[data-ann-target]");
  if (annBtn) {
    openComposerWithAnchor({
      chapterId: ui.currentChapterId,
      targetType: annBtn.getAttribute("data-ann-target"),
      targetId: annBtn.getAttribute("data-ann-id"),
      targetLabel: annBtn.getAttribute("data-ann-label"),
      quote: annBtn.getAttribute("data-ann-quote") || "",
      kind: annBtn.getAttribute("data-ann-kind") || "question"
    });
    return;
  }

  const quickAsk = target.closest("[data-quick-ask]");
  if (quickAsk) {
    const q = quickAsk.getAttribute("data-quick-ask");
    const ch = chapterById.get(ui.currentChapterId) || BOOK.chapters[0];
    if (userState.annotations.some(function (a) { return a.chapterId === ch.id && a.body === q && a.status === "open"; })) {
      showToast("该追问已在清单中");
      return;
    }
    const ts = nowIso();
    userState.annotations.unshift({
      id: uid("ann"), kind: "question", status: "open",
      chapterId: ch.id, chapterTitle: (ch.badge ? ch.badge + " · " : "") + ch.title,
      targetType: "chapter", targetId: ch.id, targetLabel: "延伸追问：" + ch.title,
      quote: "", body: q, createdAt: ts, updatedAt: ts, aiReply: null, resolvedInVersion: null
    });
    ui.drawerOpen = true;
    persistState();
    renderApp._preserveScroll = true;
    renderApp();
    showToast("已加入追问清单");
    return;
  }

  if (target.closest("[data-reset-anchor]")) {
    syncComposerDefaultAnchor(chapterById.get(ui.currentChapterId) || BOOK.chapters[0]);
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }
  const kindPill = target.closest("[data-composer-kind]");
  if (kindPill) {
    const ta = document.getElementById("db-composer-input");
    if (ta) ui.composer.draftText = ta.value;
    ui.composer.kind = kindPill.getAttribute("data-composer-kind");
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }
  if (target.closest("[data-submit-ann]")) { submitComposerAnnotation(); return; }
  const dTab = target.closest("[data-drawer-tab]");
  if (dTab) { ui.drawerTab = dTab.getAttribute("data-drawer-tab"); renderApp._preserveScroll = true; renderApp(); return; }
  if (target.closest("[data-toggle-scope]")) { ui.drawerScope = ui.drawerScope === "chapter" ? "book" : "chapter"; renderApp._preserveScroll = true; renderApp(); return; }
  const toggleStatus = target.closest("[data-toggle-ann-status]");
  if (toggleStatus) {
    const item = userState.annotations.find(function (a) { return a.id === toggleStatus.getAttribute("data-toggle-ann-status"); });
    if (item) {
      item.status = item.status === "resolved" ? "open" : "resolved";
      item.updatedAt = nowIso();
      persistState();
      renderApp._preserveScroll = true;
      renderApp();
    }
    return;
  }
  const delAnn = target.closest("[data-delete-ann]");
  if (delAnn) {
    const id = delAnn.getAttribute("data-delete-ann");
    userState.annotations = userState.annotations.filter(function (a) { return a.id !== id; });
    if (userState.deletedIds.indexOf(id) < 0) userState.deletedIds.push(id);
    persistState();
    renderApp._preserveScroll = true;
    renderApp();
    showToast("已删除");
    return;
  }
  const gotoAnn = target.closest("[data-goto-ann]");
  if (gotoAnn) {
    const ann = userState.annotations.find(function (a) { return a.id === gotoAnn.getAttribute("data-goto-ann"); });
    if (ann && chapterById.has(ann.chapterId)) {
      navigateToChapter(ann.chapterId, ann.targetType === "section" ? ann.targetId : null);
    }
    return;
  }

  const aiModeBtn = target.closest("[data-ai-mode]");
  if (aiModeBtn) { ui.aiOpt.mode = aiModeBtn.getAttribute("data-ai-mode"); renderApp._preserveScroll = true; renderApp(); return; }
  if (target.closest("[data-copy-ai-prompt]")) {
    const box = document.getElementById("db-ai-prompt-out");
    copyText(box ? box.value : buildAIPrompt()).then(function () { showToast("已复制发给 AI 的提示词！"); });
    return;
  }

  const actBtn = target.closest("[data-action]");
  if (actBtn) {
    const act = actBtn.getAttribute("data-action");
    ui.dataMenuOpen = false;
    if (act === "export-html") exportAnnotatedHtml();
    else if (act === "export-bundle") exportJsonBundle();
    else if (act === "export-md") exportMarkdownBook();
    else if (act === "import-state") triggerImportState();
    else if (act === "clear-local") {
      if (window.confirm("确定清空本机保存的所有批注与追问记录吗？（建议先导出备份）")) {
        userState.annotations.forEach(function (a) {
          if (userState.deletedIds.indexOf(a.id) < 0) userState.deletedIds.push(a.id);
        });
        userState.annotations = [];
        persistState();
        renderApp._preserveScroll = true;
        renderApp();
        showToast("已清空本机批注");
      }
    }
  }
});

document.addEventListener("input", function (e) {
  const t = e.target;
  if (t.id === "db-search-input") {
    ui.searchQuery = t.value;
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }
  if (t.id === "db-composer-input") { ui.composer.draftText = t.value; return; }
  if (t.id === "db-ai-extra") {
    ui.aiOpt.extraNote = t.value;
    const box = document.getElementById("db-ai-prompt-out");
    if (box) box.value = buildAIPrompt();
  }
});

document.addEventListener("change", function (e) {
  const chk = e.target.closest("[data-ai-chk]");
  if (chk) {
    ui.aiOpt[chk.getAttribute("data-ai-chk")] = chk.checked;
    const box = document.getElementById("db-ai-prompt-out");
    if (box) box.value = buildAIPrompt();
  }
});

document.addEventListener("mouseup", function (e) {
  if (e.target.closest("#db-sel-pop")) return;
  setTimeout(handleSelectionChange, 10);
});

document.addEventListener("keydown", function (e) {
  const inField = e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA");
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && e.target && e.target.id === "db-composer-input") {
    e.preventDefault();
    submitComposerAnnotation();
    return;
  }
  if (e.key === "Escape") {
    if (ui.modal) { ui.modal = null; ui.fullscreenDiag = null; renderApp._preserveScroll = true; renderApp(); return; }
    if (ui.dataMenuOpen) { ui.dataMenuOpen = false; renderApp._preserveScroll = true; renderApp(); return; }
    hideSelPop();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    ui.modal = ui.modal === "search" ? null : "search";
    renderApp._preserveScroll = true;
    renderApp();
    return;
  }
  if (!inField && !e.metaKey && !e.ctrlKey && !e.altKey) {
    if (e.key === "/") { e.preventDefault(); ui.modal = "search"; renderApp._preserveScroll = true; renderApp(); }
    else if (e.key.toLowerCase() === "m") { e.preventDefault(); ui.modal = ui.modal === "cheat" ? null : "cheat"; renderApp._preserveScroll = true; renderApp(); }
    else if (e.key === "[") {
      const idx = BOOK.chapters.findIndex(function (c) { return c.id === ui.currentChapterId; });
      if (idx > 0) navigateToChapter(BOOK.chapters[idx - 1].id);
    } else if (e.key === "]") {
      const idx = BOOK.chapters.findIndex(function (c) { return c.id === ui.currentChapterId; });
      if (idx >= 0 && idx < BOOK.chapters.length - 1) navigateToChapter(BOOK.chapters[idx + 1].id);
    }
  }
});

function initFromHash() {
  const h = (window.location.hash || "").replace(/^#/, "");
  if (h) {
    const parts = h.split("/");
    if (chapterById.has(parts[0])) {
      ui.currentChapterId = parts[0];
      syncComposerDefaultAnchor(chapterById.get(parts[0]));
      renderApp();
      if (parts[1]) scrollToSection(parts[1]);
      return;
    }
  }
  syncComposerDefaultAnchor(chapterById.get(ui.currentChapterId));
  renderApp();
}

window.addEventListener("hashchange", initFromHash);
initFromHash();
