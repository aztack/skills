// ============================================================================
// 01-utils.js — Utilities, Safe Markdown Renderer & Domain Label Adaptation
// ============================================================================
function escHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeJsonForScript(obj) {
  return JSON.stringify(obj, null, 2)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function readJsonScript(ids) {
  const list = Array.isArray(ids) ? ids : [ids];
  for (let i = 0; i < list.length; i++) {
    const el = document.getElementById(list[i]);
    if (!el) continue;
    const raw = (el.textContent || "").trim();
    if (!raw) continue;
    try {
      return JSON.parse(raw);
    } catch (err) {
      console.error("Failed to parse JSON script #" + list[i], err);
    }
  }
  return null;
}

function nowIso() {
  return new Date().toISOString();
}

function formatShortTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return mm + "-" + dd + " " + hh + ":" + mi;
}

function uid(prefix) {
  return (prefix || "ann") + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(function () {
      return fallbackCopy(text);
    });
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.top = "-9999px";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (_) {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

function renderInlineMd(raw) {
  let s = escHtml(raw);
  const codeSpans = [];
  s = s.replace(/`([^`]+)`/g, function (_, code) {
    const idx = codeSpans.length;
    codeSpans.push("<code>" + code + "</code>");
    return "\u0000CODE" + idx + "\u0000";
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  s = s.replace(/\u0000CODE(\d+)\u0000/g, function (_, idx) {
    return codeSpans[Number(idx)] || "";
  });
  return s;
}

function renderMarkdown(md) {
  if (!md) return "";
  const lines = String(md).replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const bq = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        bq.push(renderInlineMd(lines[i].replace(/^>\s?/, "")));
        i++;
      }
      out.push("<blockquote>" + bq.join("<br/>") + "</blockquote>");
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push("<li>" + renderInlineMd(lines[i].replace(/^\s*[-*]\s+/, "")) + "</li>");
        i++;
      }
      out.push("<ul>" + items.join("") + "</ul>");
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push("<li>" + renderInlineMd(lines[i].replace(/^\s*\d+\.\s+/, "")) + "</li>");
        i++;
      }
      out.push("<ol>" + items.join("") + "</ol>");
      continue;
    }
    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^>\s?/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      para.push(renderInlineMd(lines[i]));
      i++;
    }
    out.push("<p>" + para.join("<br/>") + "</p>");
  }
  return '<div class="db-md">' + out.join("") + "</div>";
}

function normalizeSourceMeta(book) {
  if (book.source && typeof book.source === "object") {
    return {
      kind: book.source.kind || "corpus",
      name: book.source.name || "",
      version: book.source.version || book.source.branch || "",
      ref: book.source.ref || book.source.commit || "",
      scope: book.source.scope || "",
      format: book.source.format || book.source.language || "",
      analyzedAt: book.source.analyzedAt || ""
    };
  }
  if (book.repo && typeof book.repo === "object") {
    return {
      kind: "repo",
      name: book.repo.name || "",
      version: book.repo.branch || "",
      ref: book.repo.commit || "",
      scope: book.repo.scope || "",
      format: book.repo.language || "",
      analyzedAt: book.repo.analyzedAt || ""
    };
  }
  return { kind: "corpus", name: "", version: "", ref: "", scope: "", format: "", analyzedAt: "" };
}

function getDomainCopy(book) {
  const src = normalizeSourceMeta(book);
  const presets = {
    repo: {
      kindBadge: "代码仓库",
      stripLabel: "架构定位",
      cheatTitle: "一页架构速记卡",
      tocLayerGroup: "逐层架构详解",
      tocOtherGroup: "串联与深度审视",
      searchPlaceholder: "搜索全书、模块、文件或概念…",
      diagramHint: "提示：点击图中任意组件或连线查看职责与源码位置，并可直接挂载评论或追问；土黄色角标表示已有批注。",
      respTitle: "✅ 核心职责（它管什么）",
      nonGoalTitle: "🚫 职责边界（它故意不管什么）",
      invariantsTitle: "全系统核心不变量（背下来就不容易踩坑）",
      confVerified: "源码实证",
      confInferred: "代码推断",
      confGap: "黑盒/未展开",
      aiSourceNoun: "代码仓库源码"
    },
    ebook: {
      kindBadge: "电子书精读",
      stripLabel: "知识分层",
      cheatTitle: "一页全书速记卡",
      tocLayerGroup: "逐层知识拆解",
      tocOtherGroup: "主线串联与批判审视",
      searchPlaceholder: "搜索全书概念、章节、引文出处…",
      diagramHint: "提示：点击图中任意概念节点或关系连线查看解读与原书出处，并可直接挂载评论或追问；土黄色角标表示已有批注。",
      respTitle: "✅ 核心命题（本层解决什么问题）",
      nonGoalTitle: "🚫 适用边界（本层不涵盖什么）",
      invariantsTitle: "全书核心原理与心法（记住这些就能举一反三）",
      confVerified: "原文实证",
      confInferred: "归纳推断",
      confGap: "待核实/延伸",
      aiSourceNoun: "原书原文"
    },
    docs: {
      kindBadge: "文档汇编",
      stripLabel: "主题分层",
      cheatTitle: "一页全局速记卡",
      tocLayerGroup: "逐层主题详解",
      tocOtherGroup: "流程串联与分歧缺口",
      searchPlaceholder: "搜索主题、结论、文档出处…",
      diagramHint: "提示：点击图中任意模块或关系查看摘要与文档出处，并可直接挂载评论或追问；土黄色角标表示已有批注。",
      respTitle: "✅ 核心范围（本层涵盖什么）",
      nonGoalTitle: "🚫 明确边界（本层不负责什么）",
      invariantsTitle: "全套文档核心共识与硬约束",
      confVerified: "文档实证",
      confInferred: "综合推断",
      confGap: "信息缺口/冲突",
      aiSourceNoun: "原始文档资料"
    },
    corpus: {
      kindBadge: "知识图谱书",
      stripLabel: "知识分层",
      cheatTitle: "一页全景速记卡",
      tocLayerGroup: "逐层深度拆解",
      tocOtherGroup: "主线串联与边界审视",
      searchPlaceholder: "搜索全书概念、章节、来源出处…",
      diagramHint: "提示：点击图中任意节点或连线查看解释与原始出处，并可直接挂载评论或追问；土黄色角标表示已有批注。",
      respTitle: "✅ 核心要点（本层讲清什么）",
      nonGoalTitle: "🚫 边界与前提（何时不适用）",
      invariantsTitle: "核心原则与关键不变量",
      confVerified: "原文实证",
      confInferred: "推理归纳",
      confGap: "信息缺口/黑盒",
      aiSourceNoun: "原始资料"
    }
  };
  const base = presets[src.kind] || presets.corpus;
  return Object.assign({}, base, book.labels || {});
}
