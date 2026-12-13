// ============================================================================
// 03-diagrams.js — Deterministic SVG Engines (layered-stack, layer-arch, flow)
// ============================================================================
function charUnits(ch) {
  const code = ch.charCodeAt(0);
  return code > 255 ? 1.0 : 0.56;
}

function wrapSvgText(text, maxUnits, maxLines) {
  const s = String(text || "").trim();
  if (!s) return [];
  const tokens = [];
  let buf = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\n") {
      if (buf) { tokens.push(buf); buf = ""; }
      tokens.push("\n");
    } else if (/\s/.test(ch)) {
      if (buf) { tokens.push(buf); buf = ""; }
      tokens.push(" ");
    } else if (ch.charCodeAt(0) > 255) {
      if (buf) { tokens.push(buf); buf = ""; }
      tokens.push(ch);
    } else if (ch === "/" || ch === "-" || ch === "·" || ch === "→") {
      buf += ch;
      tokens.push(buf);
      buf = "";
    } else {
      buf += ch;
    }
  }
  if (buf) tokens.push(buf);

  function strUnits(str) {
    let u = 0;
    for (let k = 0; k < str.length; k++) u += charUnits(str[k]);
    return u;
  }

  function truncateToUnits(str, limit) {
    let out = "";
    let u = 0;
    for (let k = 0; k < str.length; k++) {
      const cu = charUnits(str[k]);
      if (u + cu > limit - 1) return out.trimEnd() + "…";
      out += str[k];
      u += cu;
    }
    return out;
  }

  const lines = [];
  let cur = "";
  let curU = 0;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === "\n") {
      lines.push(cur.trimEnd());
      cur = "";
      curU = 0;
      if (lines.length >= maxLines) break;
      continue;
    }
    if (tok === " " && !cur) continue;
    const tu = strUnits(tok);
    if (curU + tu <= maxUnits) {
      cur += tok;
      curU += tu;
    } else if (!cur) {
      lines.push(truncateToUnits(tok, maxUnits));
      if (lines.length >= maxLines) { cur = ""; break; }
    } else {
      if (lines.length + 1 >= maxLines) {
        const rest = (cur + tokens.slice(i).join("")).replace(/\s+/g, " ").trim();
        lines.push(truncateToUnits(rest, maxUnits));
        cur = "";
        break;
      }
      lines.push(cur.trimEnd());
      if (tok === " ") {
        cur = "";
        curU = 0;
      } else {
        cur = tok;
        curU = tu;
      }
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur.trimEnd());
  return lines;
}

function estimatePillWidth(text, fontSize) {
  let units = 0;
  const s = String(text || "");
  for (let i = 0; i < s.length; i++) units += charUnits(s[i]);
  return Math.ceil(units * (fontSize || 11.5) + 16);
}

function renderSvgCommentBadge(x, y, count) {
  if (!count) return "";
  const txt = String(count);
  const w = Math.max(20, txt.length * 7 + 10);
  return (
    '<g class="db-svg-badge" pointer-events="none">' +
    '<rect x="' + (x - w / 2) + '" y="' + (y - 9) + '" width="' + w + '" height="18" rx="9" fill="var(--ochre)" stroke="var(--paper)" stroke-width="1.5"/>' +
    '<text x="' + x + '" y="' + (y + 3.5) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#ffffff">' + escHtml(txt) + "</text>" +
    "</g>"
  );
}

function getNodeRefs(node) {
  if (!node) return [];
  if (Array.isArray(node.refs) && node.refs.length) return node.refs;
  if (Array.isArray(node.files) && node.files.length) return node.files;
  return [];
}

function confMeta(conf) {
  const c = conf || "verified";
  if (c === "blackbox" || c === "gap") return { cls: "gap", label: COPY.confGap };
  if (c === "inferred") return { cls: "inferred", label: COPY.confInferred };
  return { cls: "verified", label: COPY.confVerified };
}

// --- 3A. Global Layered Stack Diagram (`layered-stack`) ---
function buildLayeredStackSvg(diag, diagKey) {
  const layers = Array.isArray(diag.layers) ? diag.layers : [];
  const cross = Array.isArray(diag.crossCutting) ? diag.crossCutting : [];
  const flows = Array.isArray(diag.flows) ? diag.flows : [];
  const hasCross = cross.length > 0;

  const padX = 20;
  const padY = 20;
  const crossW = hasCross ? 156 : 0;
  const crossGap = hasCross ? 18 : 0;
  const bandW = hasCross ? 812 : 960;
  const leftMetaW = 176;
  const rightJumpW = 86;
  const nodeAreaW = bandW - leftMetaW - rightJumpW - 24;
  const bandGap = 48;
  const nodeGapX = 12;
  const nodeGapY = 12;
  const nodeH = 66;

  const nodeRects = {};
  const bandLayouts = [];
  let curY = padY;

  layers.forEach(function (layer, lIdx) {
    const nodes = Array.isArray(layer.nodes) ? layer.nodes : [];
    const perRow = nodes.length <= 4 ? Math.max(1, nodes.length) : Math.ceil(nodes.length / 2);
    const rows = Math.max(1, Math.ceil(nodes.length / perRow));
    const bandH = Math.max(96, rows * nodeH + (rows - 1) * nodeGapY + 28);

    const placedNodes = [];
    nodes.forEach(function (n, idx) {
      const row = Math.floor(idx / perRow);
      const col = idx % perRow;
      const rowCount = row === rows - 1 ? nodes.length - row * perRow : perRow;
      const cardW = Math.floor((nodeAreaW - (rowCount - 1) * nodeGapX) / Math.max(1, rowCount));
      const nx = padX + leftMetaW + 12 + col * (cardW + nodeGapX);
      const ny = curY + 14 + row * (nodeH + nodeGapY);
      const rect = { x: nx, y: ny, w: cardW, h: nodeH, layerIdx: lIdx, layer: layer, node: n };
      nodeRects[n.id] = rect;
      placedNodes.push(rect);
    });

    bandLayouts.push({ layer: layer, x: padX, y: curY, w: bandW, h: bandH, nodes: placedNodes });
    curY += bandH + bandGap;
  });

  const stackBottom = Math.max(padY + 90, curY - bandGap);
  const totalH = stackBottom + padY;
  const totalW = padX * 2 + bandW + (hasCross ? crossGap + crossW : 0);

  const crossRects = [];
  if (hasCross) {
    const ccX = padX + bandW + crossGap;
    const ccGapY = 12;
    const ccH = Math.floor((stackBottom - padY - (cross.length - 1) * ccGapY) / cross.length);
    cross.forEach(function (cc, idx) {
      const cy = padY + idx * (ccH + ccGapY);
      const rect = { x: ccX, y: cy, w: crossW, h: ccH, node: cc, isCross: true };
      nodeRects[cc.id] = rect;
      crossRects.push(rect);
    });
  }

  const sel = ui.diagSelected[diagKey];
  const parts = [];
  parts.push(
    '<defs>' +
    '<marker id="db-arr-' + escHtml(diagKey) + '" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">' +
    '<path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--muted)"/>' +
    "</marker>" +
    '<marker id="db-arr-hi-' + escHtml(diagKey) + '" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">' +
    '<path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--accent)"/>' +
    "</marker>" +
    "</defs>"
  );

  // 1. Layer bands
  bandLayouts.forEach(function (b) {
    const tone = getToneStyle(b.layer.tone);
    const titleLines = wrapSvgText(b.layer.name, 9.5, 2);
    const tagLines = wrapSvgText(b.layer.tagline || "", 12, 2);
    parts.push('<g class="db-svg-band">');
    parts.push('<rect x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" rx="12" fill="' + tone.bg + '" stroke="' + tone.bd + '" stroke-width="1.2"/>');
    parts.push('<rect x="' + b.x + '" y="' + b.y + '" width="6" height="' + b.h + '" rx="3" fill="' + tone.fg + '"/>');
    parts.push(
      '<rect x="' + (b.x + 15) + '" y="' + (b.y + 14) + '" width="34" height="20" rx="5" fill="' + tone.fg + '"/>' +
      '<text x="' + (b.x + 32) + '" y="' + (b.y + 28) + '" text-anchor="middle" font-size="11" font-weight="700" font-family="var(--font-mono)" fill="#ffffff">' + escHtml(b.layer.badge || "L") + "</text>"
    );
    titleLines.forEach(function (ln, idx) {
      parts.push('<text x="' + (b.x + 54) + '" y="' + (b.y + 28 + idx * 17) + '" font-size="13.2" font-weight="700" fill="var(--ink)">' + escHtml(ln) + "</text>");
    });
    const tagStartY = b.y + 34 + titleLines.length * 16;
    tagLines.forEach(function (ln, idx) {
      parts.push('<text x="' + (b.x + 15) + '" y="' + (tagStartY + idx * 14) + '" font-size="11" fill="var(--muted)">' + escHtml(ln) + "</text>");
    });

    if (b.layer.chapterId && chapterById.has(b.layer.chapterId)) {
      const jx = b.x + b.w - rightJumpW + 2;
      const jy = b.y + b.h / 2 - 14;
      parts.push(
        '<g class="db-svg-jump" data-jump-chapter="' + escHtml(b.layer.chapterId) + '">' +
        '<rect x="' + jx + '" y="' + jy + '" width="74" height="28" rx="7" fill="var(--paper)" stroke="' + tone.bd + '" stroke-width="1"/>' +
        '<text x="' + (jx + 37) + '" y="' + (jy + 18) + '" text-anchor="middle" font-size="11.2" font-weight="600" fill="' + tone.fg + '">进本章 →</text>' +
        "</g>"
      );
    }
    parts.push("</g>");
  });

  // 2. Cross-cutting pillars
  crossRects.forEach(function (cr) {
    const isSel = sel && sel.type === "node" && sel.id === cr.node.id;
    const annCount = countTotalForTarget("node", cr.node.id);
    const lblLines = wrapSvgText(cr.node.label, 9.5, 2);
    const subLines = wrapSvgText(cr.node.sub || "", 11, 3);
    parts.push(
      '<g class="db-svg-node' + (isSel ? " selected" : "") + '" data-diag="' + escHtml(diagKey) + '" data-node-id="' + escHtml(cr.node.id) + '">' +
      '<rect class="db-node-rect" x="' + cr.x + '" y="' + cr.y + '" width="' + cr.w + '" height="' + cr.h + '" rx="12" fill="var(--paper)" stroke="var(--line-strong)" stroke-dasharray="5 4" stroke-width="1.4"/>' +
      '<text x="' + (cr.x + cr.w / 2) + '" y="' + (cr.y + 24) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--muted)">贯穿主线</text>'
    );
    const cyMid = cr.y + cr.h / 2 - (lblLines.length * 16 + subLines.length * 14) / 2 + 12;
    lblLines.forEach(function (ln, idx) {
      parts.push('<text x="' + (cr.x + cr.w / 2) + '" y="' + (cyMid + idx * 17) + '" text-anchor="middle" font-size="13.2" font-weight="700" fill="var(--ink)">' + escHtml(ln) + "</text>");
    });
    subLines.forEach(function (ln, idx) {
      parts.push('<text x="' + (cr.x + cr.w / 2) + '" y="' + (cyMid + lblLines.length * 17 + 6 + idx * 15) + '" text-anchor="middle" font-size="11.2" fill="var(--muted)">' + escHtml(ln) + "</text>");
    });
    parts.push(renderSvgCommentBadge(cr.x + cr.w - 10, cr.y + 10, annCount));
    parts.push("</g>");
  });

  // 3. Nodes inside bands
  bandLayouts.forEach(function (b) {
    const tone = getToneStyle(b.layer.tone);
    b.nodes.forEach(function (nr) {
      const isSel = sel && sel.type === "node" && sel.id === nr.node.id;
      const annCount = countTotalForTarget("node", nr.node.id);
      const maxU = Math.max(9, (nr.w - 22) / 12.2);
      const titleLines = wrapSvgText(nr.node.label, maxU, 1);
      const subLines = wrapSvgText(nr.node.sub || "", (nr.w - 22) / 10.6, 2);
      parts.push(
        '<g class="db-svg-node' + (isSel ? " selected" : "") + '" data-diag="' + escHtml(diagKey) + '" data-node-id="' + escHtml(nr.node.id) + '">' +
        '<rect class="db-node-rect" x="' + nr.x + '" y="' + nr.y + '" width="' + nr.w + '" height="' + nr.h + '" rx="9" fill="var(--paper)" stroke="' + tone.bd + '" stroke-width="1.3"/>' +
        '<text x="' + (nr.x + 11) + '" y="' + (nr.y + 23) + '" font-size="12.6" font-weight="700" fill="var(--ink)">' + escHtml(titleLines[0] || "") + "</text>"
      );
      subLines.forEach(function (ln, idx) {
        parts.push('<text x="' + (nr.x + 11) + '" y="' + (nr.y + 41 + idx * 13.5) + '" font-size="11" fill="var(--muted)">' + escHtml(ln) + "</text>");
      });
      parts.push(renderSvgCommentBadge(nr.x + nr.w - 8, nr.y + 6, annCount));
      parts.push("</g>");
    });
  });

  // 4. Inter-layer flows with collision-free gutter pills
  const placedLabelBoxes = [];
  flows.forEach(function (fl, fIdx) {
    const a = nodeRects[fl.from];
    const b = nodeRects[fl.to];
    if (!a || !b) return;
    const edgeId = fl.id || ("gf-" + fIdx);
    const isSel = sel && sel.type === "edge" && sel.id === edgeId;
    const annCount = countTotalForTarget("edge", edgeId);

    let x1, y1, x2, y2, pathD, lx, ly;
    const goingDown = b.y >= a.y + a.h - 4;
    const goingUp = a.y >= b.y + b.h - 4;

    if (goingDown) {
      x1 = a.x + a.w / 2;
      y1 = a.y + a.h;
      x2 = b.x + b.w / 2;
      y2 = b.y;
      const midY = (y1 + y2) / 2;
      pathD = "M " + x1 + " " + y1 + " C " + x1 + " " + midY + ", " + x2 + " " + midY + ", " + x2 + " " + y2;
      lx = (x1 + x2) / 2;
      const srcBand = bandLayouts[a.layerIdx];
      const dstBand = bandLayouts[b.layerIdx];
      if (dstBand && a.layerIdx != null && b.layerIdx != null && b.layerIdx - a.layerIdx > 1) {
        ly = dstBand.y - bandGap / 2;
        lx = x2;
      } else {
        ly = srcBand ? srcBand.y + srcBand.h + bandGap / 2 : midY;
      }
    } else if (goingUp) {
      x1 = a.x + a.w / 2;
      y1 = a.y;
      x2 = b.x + b.w / 2;
      y2 = b.y + b.h;
      const midY = (y1 + y2) / 2;
      pathD = "M " + x1 + " " + y1 + " C " + x1 + " " + midY + ", " + x2 + " " + midY + ", " + x2 + " " + y2;
      lx = (x1 + x2) / 2;
      ly = midY;
    } else {
      const right = b.x >= a.x;
      x1 = right ? a.x + a.w : a.x;
      y1 = a.y + a.h / 2;
      x2 = right ? b.x : b.x + b.w;
      y2 = b.y + b.h / 2;
      const midX = (x1 + x2) / 2;
      pathD = "M " + x1 + " " + y1 + " C " + midX + " " + y1 + ", " + midX + " " + y2 + ", " + x2 + " " + y2;
      lx = midX;
      ly = (y1 + y2) / 2 - 10;
    }

    const strokeCol = isSel ? "var(--accent)" : "var(--muted)";
    const dash = fl.style === "dashed" ? ' stroke-dasharray="5 4"' : "";
    const marker = isSel ? "url(#db-arr-hi-" + escHtml(diagKey) + ")" : "url(#db-arr-" + escHtml(diagKey) + ")";

    parts.push(
      '<g class="db-svg-edge" data-diag="' + escHtml(diagKey) + '" data-edge-id="' + escHtml(edgeId) + '">' +
      '<path d="' + pathD + '" fill="none" stroke="transparent" stroke-width="14"/>' +
      '<path d="' + pathD + '" fill="none" stroke="' + strokeCol + '" stroke-width="' + (isSel ? "2.4" : "1.6") + '"' + dash + ' marker-end="' + marker + '"/>'
    );

    if (fl.label) {
      const pw = estimatePillWidth(fl.label, 11);
      const ph = 20;
      const minLx = padX + leftMetaW + pw / 2 + 4;
      const maxLx = padX + bandW - pw / 2 - 4;
      lx = clamp(lx, minLx, maxLx);
      for (let pass = 0; pass < 10; pass++) {
        const hit = placedLabelBoxes.find(function (box) {
          return Math.abs(box.x - lx) < (box.w + pw) / 2 + 8 && Math.abs(box.y - ly) < (box.h + ph) / 2 + 2;
        });
        if (!hit) break;
        const shiftRight = hit.x + (hit.w + pw) / 2 + 10;
        const shiftLeft = hit.x - (hit.w + pw) / 2 - 10;
        if (shiftRight <= maxLx && (pass % 2 === 0 || shiftLeft < minLx)) {
          lx = shiftRight;
        } else if (shiftLeft >= minLx) {
          lx = shiftLeft;
        } else {
          ly += (pass % 2 === 0 ? -1 : 1) * 14;
        }
      }
      placedLabelBoxes.push({ x: lx, y: ly, w: pw, h: ph });
      parts.push(
        '<rect x="' + (lx - pw / 2) + '" y="' + (ly - ph / 2) + '" width="' + pw + '" height="' + ph + '" rx="6" fill="var(--paper)" stroke="' + (isSel ? "var(--accent)" : "var(--line-strong)") + '" stroke-width="1"/>' +
        '<text x="' + lx + '" y="' + (ly + 4) + '" text-anchor="middle" font-size="11" font-weight="600" fill="' + (isSel ? "var(--accent)" : "var(--ink-2)") + '">' + escHtml(fl.label) + "</text>"
      );
      if (annCount) parts.push(renderSvgCommentBadge(lx + pw / 2 + 2, ly - ph / 2, annCount));
    }
    parts.push("</g>");
  });

  return { width: totalW, height: totalH, innerSvg: parts.join("") };
}

// --- 3B. Layer Internal Diagram (`layer-arch`) ---
function buildLayerArchSvg(diag, diagKey, chapterTone) {
  const upstream = Array.isArray(diag.upstream) ? diag.upstream : [];
  const columns = Array.isArray(diag.columns) ? diag.columns : [];
  const downstream = Array.isArray(diag.downstream) ? diag.downstream : [];
  const edges = Array.isArray(diag.edges) ? diag.edges : [];

  const padX = 20;
  const padY = 20;
  const portalW = 156;
  const portalGap = 44;
  const colW = 216;
  const colGap = 54;
  const colPadX = 12;
  const colHeadH = 34;
  const nodeW = colW - colPadX * 2;
  const nodeH = 76;
  const nodeGapY = 32;
  const framePad = 14;

  const maxRows = Math.max(
    1,
    upstream.length,
    downstream.length,
    columns.reduce(function (m, c) { return Math.max(m, (c.nodes || []).length); }, 1)
  );
  const colInnerH = maxRows * nodeH + (maxRows - 1) * nodeGapY;
  const colBoxH = colHeadH + colInnerH + 16;
  const frameTop = padY;
  const frameH = colBoxH + framePad * 2;

  const nodeRects = {};
  let curX = padX;
  let colCounter = 0;

  const upRects = [];
  if (upstream.length > 0) {
    const totalUpH = upstream.length * 64 + (upstream.length - 1) * 16;
    const startY = frameTop + (frameH - totalUpH) / 2;
    upstream.forEach(function (u, idx) {
      const rect = { x: curX, y: startY + idx * 80, w: portalW, h: 64, colIdx: colCounter, rowIdx: idx, colCount: upstream.length, colLeft: curX, colRight: curX + portalW, node: u, isPortal: "upstream" };
      nodeRects[u.id] = rect;
      upRects.push(rect);
    });
    curX += portalW + portalGap;
    colCounter++;
  }

  const frameX = curX;
  const frameInnerW = columns.length * colW + Math.max(0, columns.length - 1) * colGap;
  const frameW = Math.max(240, frameInnerW + framePad * 2);

  const colLayouts = [];
  let colX = frameX + framePad;
  columns.forEach(function (col) {
    const nodes = Array.isArray(col.nodes) ? col.nodes : [];
    const colStartY = frameTop + framePad;
    const nodesBlockH = nodes.length * nodeH + Math.max(0, nodes.length - 1) * nodeGapY;
    const startNodeY = colStartY + colHeadH + Math.max(0, (colInnerH - nodesBlockH) / 2);

    const placed = [];
    nodes.forEach(function (n, idx) {
      const rect = {
        x: colX + colPadX,
        y: startNodeY + idx * (nodeH + nodeGapY),
        w: nodeW,
        h: nodeH,
        colIdx: colCounter,
        rowIdx: idx,
        colCount: nodes.length,
        colRight: colX + colW,
        colLeft: colX,
        node: n
      };
      nodeRects[n.id] = rect;
      placed.push(rect);
    });

    colLayouts.push({ col: col, x: colX, y: colStartY, w: colW, h: colBoxH, nodes: placed });
    colX += colW + colGap;
    colCounter++;
  });

  curX = frameX + frameW;

  const dnRects = [];
  if (downstream.length > 0) {
    curX += portalGap;
    const totalDnH = downstream.length * 64 + (downstream.length - 1) * 16;
    const startY = frameTop + (frameH - totalDnH) / 2;
    downstream.forEach(function (d, idx) {
      const rect = { x: curX, y: startY + idx * 80, w: portalW, h: 64, colIdx: colCounter, rowIdx: idx, colCount: downstream.length, colLeft: curX, colRight: curX + portalW, node: d, isPortal: "downstream" };
      nodeRects[d.id] = rect;
      dnRects.push(rect);
    });
    curX += portalW;
  }

  let skipLaneCount = 0;
  const edgeMeta = edges.map(function (e, idx) {
    const a = nodeRects[e.from];
    const b = nodeRects[e.to];
    let mode = "direct";
    let lane = -1;
    if (a && b) {
      const dc = b.colIdx - a.colIdx;
      if (dc === 0) mode = Math.abs(b.rowIdx - a.rowIdx) === 1 ? "same-col-adj" : "same-col-skip";
      else if (dc === 1) mode = "direct";
      else { mode = "highway"; lane = skipLaneCount++; }
    }
    return { edge: e, id: e.id || ("le-" + idx), a: a, b: b, mode: mode, lane: lane };
  });

  const highwayExtra = skipLaneCount > 0 ? 22 + skipLaneCount * 28 : 0;
  const totalW = curX + padX;
  const totalH = frameTop + frameH + highwayExtra + padY;

  const tone = getToneStyle(chapterTone || "teal");
  const sel = ui.diagSelected[diagKey];
  const roleNames = {
    entry: "入口", core: "核心", policy: "策略", store: "存储", external: "外部", blackbox: "黑盒",
    concept: "概念", principle: "原理", method: "方法", case: "案例", metric: "指标", evidence: "证据", gap: "缺口"
  };
  const roleColors = {
    entry: "var(--tone-teal-fg)", core: "var(--tone-blue-fg)", policy: "var(--tone-amber-fg)",
    store: "var(--tone-indigo-fg)", external: "var(--tone-slate-fg)", blackbox: "var(--danger)",
    concept: "var(--tone-teal-fg)", principle: "var(--tone-indigo-fg)", method: "var(--tone-blue-fg)",
    case: "var(--tone-emerald-fg)", metric: "var(--tone-amber-fg)", evidence: "var(--tone-slate-fg)", gap: "var(--danger)"
  };

  const parts = [];
  parts.push(
    '<defs>' +
    '<marker id="db-arr-' + escHtml(diagKey) + '" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">' +
    '<path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--muted)"/>' +
    "</marker>" +
    '<marker id="db-arr-hi-' + escHtml(diagKey) + '" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">' +
    '<path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--accent)"/>' +
    "</marker>" +
    "</defs>"
  );

  // 1. Frame & column swimlanes
  parts.push('<rect x="' + frameX + '" y="' + frameTop + '" width="' + frameW + '" height="' + frameH + '" rx="14" fill="' + tone.bg + '" fill-opacity="0.45" stroke="' + tone.bd + '" stroke-width="1.3"/>');
  colLayouts.forEach(function (cl) {
    parts.push(
      '<rect x="' + cl.x + '" y="' + cl.y + '" width="' + cl.w + '" height="' + cl.h + '" rx="10" fill="var(--paper)" fill-opacity="0.6" stroke="var(--line)" stroke-dasharray="4 3" stroke-width="1"/>' +
      '<text x="' + (cl.x + 12) + '" y="' + (cl.y + 22) + '" font-size="11.5" font-weight="700" fill="var(--muted)">' + escHtml(cl.col.title || "") + "</text>"
    );
  });

  // 2. Edges
  const labelDrawQueue = [];
  const placedLabels = [];
  edgeMeta.forEach(function (em) {
    if (!em.a || !em.b) return;
    const a = em.a;
    const b = em.b;
    const isSel = sel && sel.type === "edge" && sel.id === em.id;
    const annCount = countTotalForTarget("edge", em.id);

    let pathD = "";
    let lx = 0;
    let ly = 0;

    if (em.mode === "direct") {
      const x1 = a.x + a.w;
      const y1 = a.y + a.h / 2;
      const x2 = b.x;
      const y2 = b.y + b.h / 2;
      const mx = (x1 + x2) / 2;
      pathD = "M " + x1 + " " + y1 + " C " + mx + " " + y1 + ", " + mx + " " + y2 + ", " + x2 + " " + y2;
      lx = mx;
      ly = (y1 + y2) / 2;
    } else if (em.mode === "same-col-adj") {
      const down = b.y > a.y;
      const x1 = a.x + a.w / 2;
      const y1 = down ? a.y + a.h : a.y;
      const x2 = b.x + b.w / 2;
      const y2 = down ? b.y : b.y + b.h;
      pathD = "M " + x1 + " " + y1 + " L " + x2 + " " + y2;
      lx = x1;
      ly = (y1 + y2) / 2;
    } else if (em.mode === "same-col-skip") {
      const x1 = a.x + a.w;
      const y1 = a.y + a.h / 2;
      const x2 = b.x + b.w;
      const y2 = b.y + b.h / 2;
      const cx = x1 + 26;
      pathD = "M " + x1 + " " + y1 + " C " + cx + " " + y1 + ", " + cx + " " + y2 + ", " + x2 + " " + y2;
      lx = cx + 10;
      ly = (y1 + y2) / 2;
    } else {
      const hy = frameTop + frameH + 18 + em.lane * 28;
      const aIsBottom = !a.colCount || a.rowIdx === a.colCount - 1;
      const bIsBottom = !b.colCount || b.rowIdx === b.colCount - 1;
      const dirRight = b.x >= a.x;

      let startX, startY, dropX;
      if (aIsBottom) {
        startX = a.x + a.w / 2;
        startY = a.y + a.h;
        dropX = startX;
      } else {
        startX = dirRight ? a.x + a.w : a.x;
        startY = a.y + a.h / 2 + 12;
        dropX = dirRight ? (a.colRight || a.x + a.w) + 14 : (a.colLeft || a.x) - 14;
      }

      let endX, endY, riseX;
      if (bIsBottom) {
        endX = b.x + b.w / 2;
        endY = b.y + b.h;
        riseX = endX;
      } else {
        endX = dirRight ? b.x : b.x + b.w;
        endY = b.y + b.h / 2 + 12;
        riseX = dirRight ? (b.colLeft || b.x) - 14 : (b.colRight || b.x + b.w) + 14;
      }

      const segs = ["M " + startX + " " + startY];
      if (dropX !== startX) segs.push("L " + dropX + " " + startY);
      segs.push("L " + dropX + " " + (hy - 8));
      segs.push("Q " + dropX + " " + hy + ", " + (dropX + (riseX >= dropX ? 8 : -8)) + " " + hy);
      segs.push("L " + (riseX + (riseX >= dropX ? -8 : 8)) + " " + hy);
      segs.push("Q " + riseX + " " + hy + ", " + riseX + " " + (hy - 8));
      if (riseX !== endX) {
        segs.push("L " + riseX + " " + endY);
        segs.push("L " + endX + " " + endY);
      } else {
        segs.push("L " + endX + " " + endY);
      }
      pathD = segs.join(" ");
      lx = (dropX + riseX) / 2;
      ly = hy;
    }

    const strokeCol = isSel ? "var(--accent)" : "var(--muted)";
    const dash = em.edge.style === "dashed" ? ' stroke-dasharray="5 4"' : "";
    const marker = isSel ? "url(#db-arr-hi-" + escHtml(diagKey) + ")" : "url(#db-arr-" + escHtml(diagKey) + ")";

    parts.push(
      '<g class="db-svg-edge" data-diag="' + escHtml(diagKey) + '" data-edge-id="' + escHtml(em.id) + '">' +
      '<path d="' + pathD + '" fill="none" stroke="transparent" stroke-width="14"/>' +
      '<path d="' + pathD + '" fill="none" stroke="' + strokeCol + '" stroke-width="' + (isSel ? "2.4" : "1.6") + '"' + dash + ' marker-end="' + marker + '"/>' +
      "</g>"
    );

    if (em.edge.label) {
      const pw = estimatePillWidth(em.edge.label, 10.8);
      const ph = 19;
      let ty = ly;
      for (let tries = 0; tries < 6; tries++) {
        const hit = placedLabels.some(function (box) {
          return Math.abs(box.x - lx) < (box.w + pw) / 2 + 4 && Math.abs(box.y - ty) < ph + 2;
        });
        if (!hit) break;
        ty += (tries % 2 === 0 ? -1 : 1) * (ph + 3);
      }
      placedLabels.push({ x: lx, y: ty, w: pw, h: ph });
      labelDrawQueue.push({ em: em, lx: lx, ly: ty, pw: pw, ph: ph, isSel: isSel, annCount: annCount });
    }
  });

  // 3. Portals
  [].concat(upRects, dnRects).forEach(function (pr) {
    const ptone = getToneStyle(pr.node.tone || "slate");
    const isSel = sel && sel.type === "node" && sel.id === pr.node.id;
    const lbl = wrapSvgText(pr.node.label, 11.5, 1)[0] || "";
    const sub = wrapSvgText(pr.node.sub || "", 12.5, 1)[0] || "";
    const tag = pr.isPortal === "upstream" ? "上游关联" : "下游关联";
    parts.push(
      '<g class="db-svg-node' + (isSel ? " selected" : "") + '" data-diag="' + escHtml(diagKey) + '" data-node-id="' + escHtml(pr.node.id) + '">' +
      '<rect class="db-node-rect" x="' + pr.x + '" y="' + pr.y + '" width="' + pr.w + '" height="' + pr.h + '" rx="9" fill="' + ptone.bg + '" stroke="' + ptone.bd + '" stroke-dasharray="5 3" stroke-width="1.3"/>' +
      '<text x="' + (pr.x + 10) + '" y="' + (pr.y + 16) + '" font-size="10" font-weight="700" fill="' + ptone.fg + '">' + tag + (pr.node.chapterId ? " ↗" : "") + "</text>" +
      '<text x="' + (pr.x + 10) + '" y="' + (pr.y + 35) + '" font-size="12.5" font-weight="700" fill="var(--ink)">' + escHtml(lbl) + "</text>" +
      '<text x="' + (pr.x + 10) + '" y="' + (pr.y + 52) + '" font-size="11" fill="var(--muted)">' + escHtml(sub) + "</text>" +
      "</g>"
    );
  });

  // 4. Component / Concept Nodes
  colLayouts.forEach(function (cl) {
    cl.nodes.forEach(function (nr) {
      const n = nr.node;
      const isSel = sel && sel.type === "node" && sel.id === n.id;
      const annCount = countTotalForTarget("node", n.id);
      const rCol = roleColors[n.role] || tone.fg;
      const rName = roleNames[n.role] || (n.role || "节点");
      const cm = confMeta(n.confidence);
      const confCol = cm.cls === "gap" ? "var(--danger)" : (cm.cls === "inferred" ? "var(--ochre)" : "var(--ok)");
      const titleLines = wrapSvgText(n.label, (nr.w - 24) / 12.6, 1);
      const subLines = wrapSvgText(n.sub || "", (nr.w - 24) / 10.6, 2);

      parts.push(
        '<g class="db-svg-node' + (isSel ? " selected" : "") + '" data-diag="' + escHtml(diagKey) + '" data-node-id="' + escHtml(n.id) + '">' +
        '<rect class="db-node-rect" x="' + nr.x + '" y="' + nr.y + '" width="' + nr.w + '" height="' + nr.h + '" rx="9" fill="var(--paper)" stroke="var(--line-strong)" stroke-width="1.3"/>' +
        '<rect x="' + nr.x + '" y="' + nr.y + '" width="5" height="' + nr.h + '" rx="2.5" fill="' + rCol + '"/>' +
        '<circle cx="' + (nr.x + 15) + '" cy="' + (nr.y + 15) + '" r="3.5" fill="' + confCol + '"/>' +
        '<text x="' + (nr.x + 23) + '" y="' + (nr.y + 18.5) + '" font-size="10.2" font-weight="600" fill="var(--muted)">' + escHtml(rName) + "</text>"
      );
      if (n.sectionId) {
        parts.push('<text x="' + (nr.x + nr.w - 10) + '" y="' + (nr.y + 18.5) + '" text-anchor="end" font-size="10" fill="var(--accent)">详解 ↓</text>');
      }
      parts.push('<text x="' + (nr.x + 13) + '" y="' + (nr.y + 38) + '" font-size="13" font-weight="700" fill="var(--ink)">' + escHtml(titleLines[0] || "") + "</text>");
      subLines.forEach(function (ln, idx) {
        parts.push('<text x="' + (nr.x + 13) + '" y="' + (nr.y + 54 + idx * 13) + '" font-size="11" fill="var(--muted)">' + escHtml(ln) + "</text>");
      });
      parts.push(renderSvgCommentBadge(nr.x + nr.w - 6, nr.y + 4, annCount));
      parts.push("</g>");
    });
  });

  // 5. Edge labels on top
  labelDrawQueue.forEach(function (item) {
    parts.push(
      '<g class="db-svg-edge" data-diag="' + escHtml(diagKey) + '" data-edge-id="' + escHtml(item.em.id) + '">' +
      '<rect x="' + (item.lx - item.pw / 2) + '" y="' + (item.ly - item.ph / 2) + '" width="' + item.pw + '" height="' + item.ph + '" rx="6" fill="var(--paper)" stroke="' + (item.isSel ? "var(--accent)" : "var(--line-strong)") + '" stroke-width="1"/>' +
      '<text x="' + item.lx + '" y="' + (item.ly + 3.8) + '" text-anchor="middle" font-size="10.8" font-weight="600" fill="' + (item.isSel ? "var(--accent)" : "var(--ink-2)") + '">' + escHtml(item.em.edge.label) + "</text>" +
      (item.annCount ? renderSvgCommentBadge(item.lx + item.pw / 2 + 2, item.ly - item.ph / 2, item.annCount) : "") +
      "</g>"
    );
  });

  return { width: totalW, height: totalH, innerSvg: parts.join("") };
}

// --- 3C. Cross-Layer Flow / Reasoning Walkthrough (`flow-walkthrough`) ---
function buildFlowWalkthroughSvg(diag, diagKey) {
  const lanes = Array.isArray(diag.lanes) ? diag.lanes : [];
  const steps = Array.isArray(diag.steps) ? diag.steps : [];
  const activeIdx = clamp(ui.flowStepIdx[diagKey] || 0, 0, Math.max(0, steps.length - 1));

  const padX = 18;
  const padY = 18;
  const laneHeaderW = 152;
  const laneH = 90;
  const laneGap = 10;
  const stepW = 186;
  const stepH = 66;
  const stepGapX = 32;

  const laneYMap = {};
  const laneMetaMap = {};
  lanes.forEach(function (ln, idx) {
    laneYMap[ln.id] = padY + idx * (laneH + laneGap);
    laneMetaMap[ln.id] = ln;
  });

  const totalW = Math.max(760, padX * 2 + laneHeaderW + 20 + steps.length * (stepW + stepGapX));
  const totalH = Math.max(140, padY * 2 + lanes.length * laneH + Math.max(0, lanes.length - 1) * laneGap);

  const parts = [];
  parts.push(
    '<defs>' +
    '<marker id="db-arr-' + escHtml(diagKey) + '" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">' +
    '<path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--muted)"/>' +
    "</marker>" +
    '<marker id="db-arr-hi-' + escHtml(diagKey) + '" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">' +
    '<path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--accent)"/>' +
    "</marker>" +
    "</defs>"
  );

  lanes.forEach(function (ln) {
    const y = laneYMap[ln.id];
    const tone = getToneStyle(ln.tone);
    parts.push(
      '<rect x="' + padX + '" y="' + y + '" width="' + (totalW - padX * 2) + '" height="' + laneH + '" rx="10" fill="' + tone.bg + '" fill-opacity="0.55" stroke="' + tone.bd + '" stroke-width="1"/>' +
      '<rect x="' + padX + '" y="' + y + '" width="5" height="' + laneH + '" rx="2.5" fill="' + tone.fg + '"/>'
    );
    const jumpAttr = ln.chapterId && chapterById.has(ln.chapterId) ? ' class="db-svg-jump" data-jump-chapter="' + escHtml(ln.chapterId) + '"' : "";
    parts.push("<g" + jumpAttr + ">");
    parts.push(
      '<rect x="' + (padX + 14) + '" y="' + (y + 16) + '" width="32" height="19" rx="5" fill="' + tone.fg + '"/>' +
      '<text x="' + (padX + 30) + '" y="' + (y + 29.5) + '" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="#ffffff">' + escHtml(ln.badge || "L") + "</text>" +
      '<text x="' + (padX + 14) + '" y="' + (y + 57) + '" font-size="12.5" font-weight="700" fill="var(--ink)">' + escHtml(wrapSvgText(ln.name, 10, 1)[0] || "") + "</text>" +
      (ln.chapterId ? '<text x="' + (padX + 14) + '" y="' + (y + 74) + '" font-size="10.5" fill="' + tone.fg + '">看本章 →</text>' : "")
    );
    parts.push("</g>");
  });

  const stepRects = steps.map(function (st, idx) {
    const ly = laneYMap[st.lane] != null ? laneYMap[st.lane] : padY;
    const sx = padX + laneHeaderW + 18 + idx * (stepW + stepGapX);
    const sy = ly + (laneH - stepH) / 2;
    return { x: sx, y: sy, w: stepW, h: stepH, step: st, idx: idx };
  });

  for (let i = 0; i < stepRects.length - 1; i++) {
    const a = stepRects[i];
    const b = stepRects[i + 1];
    const isActiveEdge = i === activeIdx - 1 || i === activeIdx;
    const x1 = a.x + a.w;
    const y1 = a.y + a.h / 2;
    const x2 = b.x;
    const y2 = b.y + b.h / 2;
    const mx = (x1 + x2) / 2;
    const pathD = "M " + x1 + " " + y1 + " C " + mx + " " + y1 + ", " + mx + " " + y2 + ", " + x2 + " " + y2;
    parts.push('<path d="' + pathD + '" fill="none" stroke="' + (isActiveEdge ? "var(--accent)" : "var(--muted)") + '" stroke-width="' + (isActiveEdge ? "2.4" : "1.5") + '" marker-end="url(#db-arr' + (isActiveEdge ? "-hi-" : "-") + escHtml(diagKey) + ')"/>');
  }

  stepRects.forEach(function (sr) {
    const isAct = sr.idx === activeIdx;
    const isPast = sr.idx < activeIdx;
    const annCount = countTotalForTarget("step", sr.step.id);
    const laneTone = getToneStyle((laneMetaMap[sr.step.lane] || {}).tone);
    const actLines = wrapSvgText(sr.step.action, (sr.w - 20) / 10.6, 2);

    parts.push(
      '<g class="db-svg-node' + (isAct ? " selected" : "") + '" data-diag="' + escHtml(diagKey) + '" data-step-idx="' + sr.idx + '">' +
      '<rect class="db-node-rect" x="' + sr.x + '" y="' + sr.y + '" width="' + sr.w + '" height="' + sr.h + '" rx="9" fill="var(--paper)" stroke="' + (isAct ? "var(--accent)" : (isPast ? laneTone.bd : "var(--line-strong)")) + '" stroke-width="' + (isAct ? "2.4" : "1.3") + '"/>' +
      '<rect x="' + (sr.x + 8) + '" y="' + (sr.y + 8) + '" width="22" height="17" rx="5" fill="' + (isAct ? "var(--accent)" : laneTone.fg) + '"/>' +
      '<text x="' + (sr.x + 19) + '" y="' + (sr.y + 20) + '" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="#ffffff">' + (sr.idx + 1) + "</text>" +
      '<text x="' + (sr.x + 36) + '" y="' + (sr.y + 20) + '" font-size="11.5" font-weight="700" fill="var(--ink)">' + escHtml(wrapSvgText(sr.step.actor, 10.5, 1)[0] || "") + "</text>"
    );
    actLines.forEach(function (ln, idx) {
      parts.push('<text x="' + (sr.x + 10) + '" y="' + (sr.y + 40 + idx * 13.5) + '" font-size="10.8" fill="var(--muted)">' + escHtml(ln) + "</text>");
    });
    parts.push(renderSvgCommentBadge(sr.x + sr.w - 6, sr.y + 4, annCount));
    parts.push("</g>");
  });

  return { width: totalW, height: totalH, innerSvg: parts.join("") };
}

function findDiagramItem(diag, type, id) {
  if (!diag) return null;
  if (diag.kind === "layered-stack") {
    if (type === "node") {
      const layers = diag.layers || [];
      for (let i = 0; i < layers.length; i++) {
        const nodes = layers[i].nodes || [];
        for (let j = 0; j < nodes.length; j++) {
          if (nodes[j].id === id) {
            return Object.assign({ _layerChapterId: layers[i].chapterId, _layerName: (layers[i].badge || "") + " " + layers[i].name }, nodes[j]);
          }
        }
      }
      const cc = diag.crossCutting || [];
      for (let k = 0; k < cc.length; k++) {
        if (cc[k].id === id) return Object.assign({ _layerChapterId: cc[k].chapterId, _layerName: "贯穿主线" }, cc[k]);
      }
    } else if (type === "edge") {
      const flows = diag.flows || [];
      for (let i = 0; i < flows.length; i++) {
        const eid = flows[i].id || ("gf-" + i);
        if (eid === id) return Object.assign({ id: eid }, flows[i]);
      }
    }
  } else if (diag.kind === "layer-arch") {
    if (type === "node") {
      const pools = [].concat(diag.upstream || [], diag.downstream || []);
      for (let i = 0; i < pools.length; i++) {
        if (pools[i].id === id) return Object.assign({ _isPortal: true }, pools[i]);
      }
      const cols = diag.columns || [];
      for (let i = 0; i < cols.length; i++) {
        const nodes = cols[i].nodes || [];
        for (let j = 0; j < nodes.length; j++) {
          if (nodes[j].id === id) return nodes[j];
        }
      }
    } else if (type === "edge") {
      const edges = diag.edges || [];
      for (let i = 0; i < edges.length; i++) {
        const eid = edges[i].id || ("le-" + i);
        if (eid === id) return Object.assign({ id: eid }, edges[i]);
      }
    }
  }
  return null;
}

let pageDiagrams = {};

function renderDiagramCard(diag, chapterTone, isFullscreen, explicitKey) {
  if (!diag || !diag.kind) return "";
  const diagKey = explicitKey || ((isFullscreen ? "fs-" : "") + (diag.id || ("d-" + Math.random().toString(36).slice(2, 6))));
  pageDiagrams[diagKey] = { diag: diag, tone: chapterTone };

  const scale = ui.diagZoom[diagKey] || 1;
  let built;
  if (diag.kind === "layered-stack") built = buildLayeredStackSvg(diag, diagKey);
  else if (diag.kind === "layer-arch") built = buildLayerArchSvg(diag, diagKey, chapterTone);
  else if (diag.kind === "flow-walkthrough") built = buildFlowWalkthroughSvg(diag, diagKey);
  else return "";

  const svgW = Math.round(built.width * scale);
  const svgH = Math.round(built.height * scale);

  let footerHtml = "";
  if (diag.kind === "flow-walkthrough") {
    const steps = diag.steps || [];
    const idx = clamp(ui.flowStepIdx[diagKey] || 0, 0, Math.max(0, steps.length - 1));
    const cur = steps[idx];
    const laneMap = {};
    (diag.lanes || []).forEach(function (l) { laneMap[l.id] = l; });
    const lane = cur ? laneMap[cur.lane] : null;
    const tone = getToneStyle(lane ? lane.tone : "slate");
    const refs = getNodeRefs(cur);
    footerHtml =
      '<div class="db-flow-bar">' +
      '<div class="db-flow-nav">' +
      '<div style="display:flex;gap:6px;align-items:center;">' +
      '<button class="db-mini-btn" data-flow-prev="' + escHtml(diagKey) + '"' + (idx <= 0 ? " disabled" : "") + ">← 上一步</button>" +
      '<span style="font-size:12.5px;font-weight:600;color:var(--ink);">步骤 ' + (idx + 1) + " / " + steps.length + "</span>" +
      '<button class="db-mini-btn" data-flow-next="' + escHtml(diagKey) + '"' + (idx >= steps.length - 1 ? " disabled" : "") + ">下一步 →</button>" +
      "</div>" +
      '<div class="db-flow-dots">' +
      steps.map(function (_, i) {
        return '<button class="db-flow-dot' + (i === idx ? " active" : "") + '" data-flow-goto="' + escHtml(diagKey) + '" data-step="' + i + '">' + (i + 1) + "</button>";
      }).join("") +
      "</div></div>" +
      (cur
        ? '<div class="db-flow-detail">' +
          '<div class="db-inspector-top">' +
          '<div class="db-inspector-title">' +
          (lane ? '<span class="db-tone-badge" style="background:' + tone.bg + ";color:" + tone.fg + ";border-color:" + tone.bd + '">' + escHtml(lane.badge) + "</span>" : "") +
          "<span>#" + (idx + 1) + " " + escHtml(cur.actor) + " · " + escHtml(cur.action) + "</span>" +
          (cur.payload ? '<span class="db-role-chip mono">' + escHtml(cur.payload) + "</span>" : "") +
          "</div>" +
          '<div class="db-inspector-actions">' +
          '<button class="db-mini-btn" data-ann-target="step" data-ann-id="' + escHtml(cur.id) + '" data-ann-label="步骤 #' + (idx + 1) + " " + escHtml(cur.actor) + '" data-ann-quote="' + escHtml(cur.action) + '" data-ann-kind="question">❓ 追问此步</button>' +
          '<button class="db-mini-btn" data-ann-target="step" data-ann-id="' + escHtml(cur.id) + '" data-ann-label="步骤 #' + (idx + 1) + " " + escHtml(cur.actor) + '" data-ann-quote="' + escHtml(cur.action) + '" data-ann-kind="comment">💬 评论</button>' +
          "</div></div>" +
          '<p class="db-inspector-body">' + escHtml(cur.detail || "") + "</p>" +
          (refs.length ? '<div class="db-file-chips">' + refs.map(function (f) { return '<span class="db-file-chip">' + escHtml(f) + "</span>"; }).join("") + "</div>" : "") +
          (cur.failureBranch ? '<div class="db-flow-fail"><strong>异常 / 边界分支：</strong>' + escHtml(cur.failureBranch) + "</div>" : "") +
          "</div>"
        : "") +
      "</div>";
  } else {
    const sel = ui.diagSelected[diagKey];
    if (sel && sel.data) {
      const d = sel.data;
      if (sel.type === "node") {
        const cm = confMeta(d.confidence);
        const refs = getNodeRefs(d);
        const jumpCh = d.chapterId || d._layerChapterId;
        footerHtml =
          '<div class="db-inspector">' +
          '<div class="db-inspector-top">' +
          '<div class="db-inspector-title">' +
          "<span>" + escHtml(d.label || d.id) + "</span>" +
          (d._layerName ? '<span class="db-role-chip">' + escHtml(d._layerName) + "</span>" : "") +
          (d.role ? '<span class="db-role-chip">' + escHtml(d.role) + "</span>" : "") +
          '<span class="db-conf-chip db-conf-' + cm.cls + '">' + escHtml(cm.label) + "</span>" +
          "</div>" +
          '<button class="db-mini-btn" data-diag-clear="' + escHtml(diagKey) + '">收起 ×</button>' +
          "</div>" +
          '<p class="db-inspector-body">' + escHtml(d.summary || d.detail || d.sub || "点击下方按钮对此节点发表评论或追问。") + "</p>" +
          (refs.length ? '<div class="db-file-chips">' + refs.map(function (f) { return '<span class="db-file-chip">' + escHtml(f) + "</span>"; }).join("") + "</div>" : "") +
          '<div class="db-inspector-actions">' +
          (d.sectionId && (!d._layerChapterId || d._layerChapterId === ui.currentChapterId)
            ? '<button class="db-mini-btn active" data-jump-section="' + escHtml(d.sectionId) + '">↓ 跳到本章详解</button>'
            : "") +
          (jumpCh && jumpCh !== ui.currentChapterId && chapterById.has(jumpCh)
            ? '<button class="db-mini-btn active" data-jump-chapter="' + escHtml(jumpCh) + '"' + (d.sectionId ? ' data-jump-section-target="' + escHtml(d.sectionId) + '"' : "") + ">→ 前往对应章节</button>"
            : "") +
          '<button class="db-mini-btn" data-ann-target="node" data-ann-id="' + escHtml(d.id) + '" data-ann-label="节点：' + escHtml(d.label || d.id) + '" data-ann-quote="' + escHtml(d.sub || d.summary || "") + '" data-ann-kind="question">❓ 追问</button>' +
          '<button class="db-mini-btn" data-ann-target="node" data-ann-id="' + escHtml(d.id) + '" data-ann-label="节点：' + escHtml(d.label || d.id) + '" data-ann-quote="' + escHtml(d.sub || d.summary || "") + '" data-ann-kind="comment">💬 评论</button>' +
          '<button class="db-mini-btn" data-ann-target="node" data-ann-id="' + escHtml(d.id) + '" data-ann-label="节点：' + escHtml(d.label || d.id) + '" data-ann-quote="' + escHtml(d.sub || d.summary || "") + '" data-ann-kind="revision">✏️ 建议改书</button>' +
          "</div></div>";
      } else if (sel.type === "edge") {
        const fromNode = findDiagramItem(diag, "node", d.from);
        const toNode = findDiagramItem(diag, "node", d.to);
        const edgeTitle = (fromNode ? fromNode.label : d.from) + " → " + (toNode ? toNode.label : d.to);
        footerHtml =
          '<div class="db-inspector">' +
          '<div class="db-inspector-top">' +
          '<div class="db-inspector-title"><span>关系：' + escHtml(edgeTitle) + "</span>" +
          (d.label ? '<span class="db-role-chip mono">' + escHtml(d.label) + "</span>" : "") +
          "</div>" +
          '<button class="db-mini-btn" data-diag-clear="' + escHtml(diagKey) + '">收起 ×</button>' +
          "</div>" +
          '<p class="db-inspector-body">' + escHtml(d.detail || "该连线表示两个节点之间的核心依赖、因果或流转关系。") + "</p>" +
          '<div class="db-inspector-actions">' +
          '<button class="db-mini-btn" data-ann-target="edge" data-ann-id="' + escHtml(d.id) + '" data-ann-label="连线：' + escHtml(edgeTitle) + '" data-ann-quote="' + escHtml(d.label || "") + '" data-ann-kind="question">❓ 追问此连线</button>' +
          '<button class="db-mini-btn" data-ann-target="edge" data-ann-id="' + escHtml(d.id) + '" data-ann-label="连线：' + escHtml(edgeTitle) + '" data-ann-quote="' + escHtml(d.label || "") + '" data-ann-kind="comment">💬 评论</button>' +
          '<button class="db-mini-btn" data-ann-target="edge" data-ann-id="' + escHtml(d.id) + '" data-ann-label="连线：' + escHtml(edgeTitle) + '" data-ann-quote="' + escHtml(d.label || "") + '" data-ann-kind="revision">✏️ 建议改书</button>' +
          "</div></div>";
      }
    } else {
      footerHtml = '<div class="db-inspector" style="padding:9px 16px;font-size:12px;color:var(--muted);">' + escHtml(COPY.diagramHint) + "</div>";
    }
  }

  return (
    '<div class="db-diag-card" data-diag-card="' + escHtml(diagKey) + '">' +
    '<div class="db-diag-head">' +
    '<div class="db-diag-title-wrap">' +
    '<h3 class="db-diag-title">' + escHtml(diag.title || "结构图") + "</h3>" +
    (diag.subtitle ? '<div class="db-diag-sub">' + escHtml(diag.subtitle) + "</div>" : "") +
    "</div>" +
    '<div class="db-diag-controls">' +
    '<button data-diag-zoom="' + escHtml(diagKey) + '" data-delta="-0.15" title="缩小">−</button>' +
    '<button data-diag-zoom="' + escHtml(diagKey) + '" data-delta="reset" title="重置缩放">' + Math.round(scale * 100) + "%</button>" +
    '<button data-diag-zoom="' + escHtml(diagKey) + '" data-delta="0.15" title="放大">+</button>' +
    (!isFullscreen ? '<button data-diag-fs="' + escHtml(diagKey) + '" title="放大查看">⤢ 放大</button>' : "") +
    "</div></div>" +
    '<div class="db-diag-viewport">' +
    '<div class="db-diag-stage">' +
    '<svg class="db-diag-svg" width="' + svgW + '" height="' + svgH + '" viewBox="0 0 ' + built.width + " " + built.height + '">' +
    built.innerSvg +
    "</svg>" +
    "</div></div>" +
    footerHtml +
    "</div>"
  );
}
