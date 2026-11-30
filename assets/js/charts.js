/* ============================================================
   Scholar — charts
   Hand-built SVG. The viewBox matches the container's pixel size,
   so nothing is distorted and hover maps 1:1 to the cursor.
   Colours are read from CSS variables, so both themes stay right.
   ============================================================ */
(function (global) {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";

  function el(name, attrs) {
    var node = document.createElementNS(NS, name);
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    return node;
  }

  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function reduceMotion() {
    return global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  var uid = 0;
  function nextId(prefix) { uid += 1; return prefix + uid + "_" + Math.random().toString(36).slice(2, 7); }

  /**
   * Area + line chart of exam percentages over time, drawn into
   * `container` with a hover readout.
   * points: [{date, pct, label, name}] oldest first.
   */
  function renderTrend(container, points, opts) {
    opts = opts || {};
    container.textContent = "";
    if (!points.length) return;

    var W = Math.max(280, Math.round(opts.width || container.clientWidth || 720));
    var H = opts.height || 250;
    var padL = 32, padR = 16, padT = 18, padB = 30;
    var plotW = W - padL - padR, plotH = H - padT - padB;

    var accent = cssVar("--accent", "#7c6cff");
    var accent2 = cssVar("--accent-2", "#4aa3ff");
    var surface = cssVar("--surface", "#0e1014");
    var ink4 = cssVar("--ink-4", "#4d5565");

    var svg = el("svg", {
      class: "chart chart-trend",
      viewBox: "0 0 " + W + " " + H,
      role: "img",
      style: "height:" + H + "px"
    });
    svg.setAttribute("aria-label",
      "Exam percentage over time, " + points.length + " results, latest " + Math.round(points[points.length - 1].pct) + " percent");

    var x = function (i) { return points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW; };
    var y = function (v) { return padT + plotH - (v / 100) * plotH; };

    /* grid */
    [0, 25, 50, 75, 100].forEach(function (v) {
      var yy = y(v);
      svg.appendChild(el("line", { class: "grid-line", x1: padL, x2: W - padR, y1: yy, y2: yy }));
      var t = el("text", { x: padL - 8, y: yy + 3.5, "text-anchor": "end" });
      t.textContent = v;
      svg.appendChild(t);
    });

    /* defs: area gradient, line gradient, soft glow */
    var areaId = nextId("area"), lineId = nextId("line"), glowId = nextId("glow");
    var defs = el("defs");

    var ag = el("linearGradient", { id: areaId, x1: "0", y1: "0", x2: "0", y2: "1" });
    ag.appendChild(el("stop", { offset: "0%", "stop-color": accent, "stop-opacity": ".26" }));
    ag.appendChild(el("stop", { offset: "60%", "stop-color": accent, "stop-opacity": ".07" }));
    ag.appendChild(el("stop", { offset: "100%", "stop-color": accent, "stop-opacity": "0" }));
    defs.appendChild(ag);

    var lg = el("linearGradient", { id: lineId, x1: "0", y1: "0", x2: "1", y2: "0" });
    lg.appendChild(el("stop", { offset: "0%", "stop-color": accent2 }));
    lg.appendChild(el("stop", { offset: "100%", "stop-color": accent }));
    defs.appendChild(lg);

    /* the glow reads as depth on a dark ground and as blur on a light
       one, so it is only drawn in the dark theme */
    var dark = global.Store.resolvedTheme() === "dark";
    var filter = el("filter", { id: glowId, x: "-20%", y: "-40%", width: "140%", height: "180%" });
    filter.appendChild(el("feGaussianBlur", { stdDeviation: "3.4", result: "b" }));
    var merge = el("feMerge");
    merge.appendChild(el("feMergeNode", { in: "b" }));
    merge.appendChild(el("feMergeNode", { in: "SourceGraphic" }));
    filter.appendChild(merge);
    defs.appendChild(filter);
    svg.appendChild(defs);

    /* paths */
    var line = "";
    points.forEach(function (p, i) { line += (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.pct).toFixed(1) + " "; });
    var area = line + "L" + x(points.length - 1).toFixed(1) + " " + y(0).toFixed(1) +
               " L" + x(0).toFixed(1) + " " + y(0).toFixed(1) + " Z";

    svg.appendChild(el("path", { class: "trend-area", d: area, fill: "url(#" + areaId + ")" }));

    var linePath = el("path", {
      class: "trend-line", d: line.trim(), fill: "none",
      stroke: "url(#" + lineId + ")",
      "stroke-width": dark ? "2.2" : "2",
      "stroke-linejoin": "round", "stroke-linecap": "round"
    });
    if (dark) linePath.setAttribute("filter", "url(#" + glowId + ")");
    svg.appendChild(linePath);

    /* average marker */
    if (opts.average != null && isFinite(opts.average)) {
      var ay = y(opts.average);
      svg.appendChild(el("line", {
        x1: padL, x2: W - padR, y1: ay, y2: ay,
        stroke: ink4, "stroke-width": "1", "stroke-dasharray": "2 5", opacity: ".8"
      }));
      var at = el("text", { x: padL + 3, y: ay - 7, "text-anchor": "start", fill: ink4 });
      at.textContent = "avg " + Math.round(opts.average) + "%";
      svg.appendChild(at);
    }

    /* x labels */
    var marks = points.length <= 3
      ? points.map(function (_, i) { return i; })
      : [0, Math.floor((points.length - 1) / 2), points.length - 1];
    marks.forEach(function (i) {
      var anchor = i === 0 ? "start" : (i === points.length - 1 ? "end" : "middle");
      var t = el("text", { x: x(i), y: H - padB + 17, "text-anchor": anchor });
      t.textContent = global.Store.fmtDateShort(points[i].date);
      svg.appendChild(t);
    });

    /* the last point stays marked; the rest appear on hover */
    var lastX = x(points.length - 1), lastY = y(points[points.length - 1].pct);
    svg.appendChild(el("circle", { cx: lastX, cy: lastY, r: 7, fill: accent, opacity: ".16" }));
    svg.appendChild(el("circle", { cx: lastX, cy: lastY, r: 3.6, fill: accent, stroke: surface, "stroke-width": "2" }));

    /* hover layer */
    var cross = el("line", {
      y1: padT - 4, y2: padT + plotH,
      stroke: accent, "stroke-width": "1", "stroke-dasharray": "3 3", opacity: "0"
    });
    var dot = el("circle", { r: 4.2, fill: accent, stroke: surface, "stroke-width": "2", opacity: "0" });
    svg.appendChild(cross);
    svg.appendChild(dot);

    var hit = el("rect", { class: "hit", x: padL, y: padT - 6, width: plotW, height: plotH + 12 });
    svg.appendChild(hit);

    var tip = document.createElement("div");
    tip.className = "chart-tip";
    tip.hidden = true;
    container.appendChild(svg);
    container.appendChild(tip);

    function nearest(clientX) {
      var box = svg.getBoundingClientRect();
      var px = (clientX - box.left) * (W / box.width);
      var best = 0, bestD = Infinity;
      points.forEach(function (p, i) {
        var d = Math.abs(x(i) - px);
        if (d < bestD) { bestD = d; best = i; }
      });
      return best;
    }

    function show(ev) {
      var i = nearest(ev.clientX);
      var p = points[i];
      var px = x(i), py = y(p.pct);
      cross.setAttribute("x1", px); cross.setAttribute("x2", px); cross.setAttribute("opacity", ".55");
      dot.setAttribute("cx", px); dot.setAttribute("cy", py); dot.setAttribute("opacity", "1");

      var box = svg.getBoundingClientRect();
      var scale = box.width / W;
      tip.hidden = false;
      tip.textContent = "";
      var strong = document.createElement("strong");
      strong.textContent = Math.round(p.pct * 10) / 10 + "%";
      var sub = document.createElement("span");
      sub.textContent = p.label + " · " + (p.name || "exam") + " · " + global.Store.fmtDateShort(p.date);
      tip.appendChild(strong);
      tip.appendChild(sub);
      tip.style.left = (svg.offsetLeft + px * scale) + "px";
      tip.style.top = (svg.offsetTop + py * scale) + "px";
    }

    function hide() {
      cross.setAttribute("opacity", "0");
      dot.setAttribute("opacity", "0");
      tip.hidden = true;
    }

    hit.addEventListener("mousemove", show);
    hit.addEventListener("mouseleave", hide);
    hit.addEventListener("touchstart", function (ev) {
      if (ev.touches && ev.touches[0]) show(ev.touches[0]);
    }, { passive: true });
    hit.addEventListener("touchmove", function (ev) {
      if (ev.touches && ev.touches[0]) show(ev.touches[0]);
    }, { passive: true });
    hit.addEventListener("touchend", hide);

    /* draw-on animation, once, unless the viewer asked for less motion */
    if (!reduceMotion() && linePath.getTotalLength) {
      try {
        var len = linePath.getTotalLength();
        linePath.style.setProperty("--len", len);
        linePath.style.strokeDasharray = len;
        linePath.style.strokeDashoffset = 0;
      } catch (e) { /* older engines simply skip the animation */ }
    }
  }

  /** Compact sparkline for KPI tiles. */
  function sparkline(values, tone) {
    var W = 160, H = 32, pad = 3;
    var svg = el("svg", { class: "chart", viewBox: "0 0 " + W + " " + H, "aria-hidden": "true", preserveAspectRatio: "none" });
    if (!values.length) return svg;
    var colour = cssVar(tone === "good" ? "--good-fill" : tone === "bad" ? "--bad-fill" : "--accent", "#7c6cff");
    var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    var span = max - min || 1;
    var x = function (i) { return values.length === 1 ? W / 2 : pad + (i / (values.length - 1)) * (W - pad * 2); };
    var y = function (v) { return pad + (1 - (v - min) / span) * (H - pad * 2); };

    var gid = nextId("sp");
    var defs = el("defs");
    var g = el("linearGradient", { id: gid, x1: "0", y1: "0", x2: "0", y2: "1" });
    g.appendChild(el("stop", { offset: "0%", "stop-color": colour, "stop-opacity": ".22" }));
    g.appendChild(el("stop", { offset: "100%", "stop-color": colour, "stop-opacity": "0" }));
    defs.appendChild(g);
    svg.appendChild(defs);

    var d = "", i;
    for (i = 0; i < values.length; i++) d += (i ? "L" : "M") + x(i).toFixed(1) + " " + y(values[i]).toFixed(1) + " ";
    svg.appendChild(el("path", { d: d + "L" + x(values.length - 1) + " " + H + " L" + x(0) + " " + H + " Z", fill: "url(#" + gid + ")" }));
    svg.appendChild(el("path", { d: d.trim(), fill: "none", stroke: colour, "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round" }));
    svg.appendChild(el("circle", { cx: x(values.length - 1), cy: y(values[values.length - 1]), r: 2.6, fill: colour }));
    return svg;
  }

  /** Donut ring, 0–100. */
  function ring(percent, opts) {
    opts = opts || {};
    var size = opts.size || 44;
    var stroke = opts.stroke || 5;
    var r = (size - stroke) / 2;
    var c = size / 2;
    var circ = 2 * Math.PI * r;
    var p = percent === null || isNaN(percent) ? 0 : Math.max(0, Math.min(100, percent));
    var tone = opts.tone || global.Store.toneFor(percent);
    var colour = cssVar(tone === "good" ? "--good-fill" : tone === "warn" ? "--warn-fill" : tone === "bad" ? "--bad-fill" : "--accent", "#7c6cff");

    var svg = el("svg", { viewBox: "0 0 " + size + " " + size, width: size, height: size, "aria-hidden": "true" });
    svg.appendChild(el("circle", { cx: c, cy: c, r: r, fill: "none", stroke: cssVar("--line-2", "#2a2d38"), "stroke-width": stroke }));
    svg.appendChild(el("circle", {
      cx: c, cy: c, r: r, fill: "none",
      stroke: colour, "stroke-width": stroke, "stroke-linecap": "round",
      "stroke-dasharray": circ.toFixed(2),
      "stroke-dashoffset": (circ * (1 - p / 100)).toFixed(2),
      transform: "rotate(-90 " + c + " " + c + ")"
    }));
    if (opts.label !== false) {
      var t = el("text", {
        x: c, y: c + 3.4, "text-anchor": "middle",
        fill: cssVar("--ink", "#f1f2f6"),
        "font-family": cssVar("--font-display", "Inter"),
        "font-size": size > 70 ? 15 : 10.5,
        "font-weight": "650"
      });
      t.textContent = percent === null || isNaN(percent) ? "—" : Math.round(percent) + "%";
      svg.appendChild(t);
    }
    return svg;
  }

  global.Charts = { renderTrend: renderTrend, sparkline: sparkline, ring: ring };
})(window);
