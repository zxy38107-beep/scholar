/* ============================================================
   Scholar — charts
   Hand-built SVG: no library, theme colours taken from CSS
   variables so both themes stay legible.
   ============================================================ */
(function (global) {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";

  function el(name, attrs) {
    var node = document.createElementNS(NS, name);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    }
    return node;
  }

  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  /**
   * Area + line chart of exam percentages over time.
   * points: [{date, pct, label, name}] oldest first.
   */
  function trendChart(points, opts) {
    opts = opts || {};
    var W = Math.max(320, Math.round(opts.width || 760));
    var H = opts.height || 260;
    var padL = 34, padR = 14, padT = 16, padB = 34;
    var plotW = W - padL - padR, plotH = H - padT - padB;

    var svg = el("svg", {
      class: "chart chart-trend",
      viewBox: "0 0 " + W + " " + H,
      role: "img",
      style: "height:" + H + "px"
    });
    svg.setAttribute("aria-label", "Exam percentage over time");

    var accent = cssVar("--accent", "#5b5bd6");
    var ink4 = cssVar("--ink-4", "#a3a9bf");

    if (!points.length) return svg;

    var lo = 0, hi = 100;
    var x = function (i) {
      return points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
    };
    var y = function (v) {
      var t = (v - lo) / (hi - lo);
      return padT + plotH - t * plotH;
    };

    // horizontal grid + y labels
    [0, 25, 50, 75, 100].forEach(function (v) {
      var yy = y(v);
      svg.appendChild(el("line", { class: "grid-line", x1: padL, x2: W - padR, y1: yy, y2: yy }));
      var t = el("text", { x: padL - 7, y: yy + 3.5, "text-anchor": "end" });
      t.textContent = v;
      svg.appendChild(t);
    });

    // gradient fill
    var gradId = "grad_" + Math.random().toString(36).slice(2, 8);
    var defs = el("defs");
    var lg = el("linearGradient", { id: gradId, x1: "0", y1: "0", x2: "0", y2: "1" });
    lg.appendChild(el("stop", { offset: "0%", "stop-color": accent, "stop-opacity": ".30" }));
    lg.appendChild(el("stop", { offset: "100%", "stop-color": accent, "stop-opacity": "0" }));
    defs.appendChild(lg);
    svg.appendChild(defs);

    var linePath = "", areaPath = "";
    points.forEach(function (p, i) {
      var cmd = i === 0 ? "M" : "L";
      linePath += cmd + x(i).toFixed(1) + " " + y(p.pct).toFixed(1) + " ";
    });
    areaPath = linePath + "L" + x(points.length - 1).toFixed(1) + " " + y(0).toFixed(1) +
               " L" + x(0).toFixed(1) + " " + y(0).toFixed(1) + " Z";

    svg.appendChild(el("path", { d: areaPath, fill: "url(#" + gradId + ")", stroke: "none" }));
    svg.appendChild(el("path", {
      d: linePath.trim(), fill: "none", stroke: accent,
      "stroke-width": "2.4", "stroke-linejoin": "round", "stroke-linecap": "round"
    }));

    // points, with the last one emphasised
    points.forEach(function (p, i) {
      var last = i === points.length - 1;
      var c = el("circle", {
        cx: x(i), cy: y(p.pct),
        r: last ? 5 : 3,
        fill: last ? accent : cssVar("--surface", "#fff"),
        stroke: accent,
        "stroke-width": last ? 2.5 : 1.8
      });
      var title = el("title");
      title.textContent = p.label + " · " + p.name + " · " + Math.round(p.pct) + "% · " + p.date;
      c.appendChild(title);
      svg.appendChild(c);
    });

    // x labels: first, middle, last (dates)
    var marks = points.length <= 3
      ? points.map(function (_, i) { return i; })
      : [0, Math.floor((points.length - 1) / 2), points.length - 1];
    marks.forEach(function (i) {
      var anchor = i === 0 ? "start" : (i === points.length - 1 ? "end" : "middle");
      var t = el("text", { x: x(i), y: H - padB + 18, "text-anchor": anchor });
      t.textContent = global.Store.fmtDateShort(points[i].date);
      svg.appendChild(t);
    });

    svg.appendChild(el("line", { class: "axis-line", x1: padL, x2: W - padR, y1: y(0), y2: y(0) }));

    // average marker
    if (opts.average != null && isFinite(opts.average)) {
      var ay = y(opts.average);
      svg.appendChild(el("line", {
        x1: padL, x2: W - padR, y1: ay, y2: ay,
        stroke: ink4, "stroke-width": "1.2", "stroke-dasharray": "5 4"
      }));
      var at = el("text", { x: padL + 4, y: ay - 6, "text-anchor": "start", fill: ink4 });
      at.textContent = "avg " + Math.round(opts.average) + "%";
      svg.appendChild(at);
    }

    return svg;
  }

  /** Compact sparkline for KPI tiles. */
  function sparkline(values, tone) {
    var W = 160, H = 34, pad = 3;
    var svg = el("svg", { class: "chart", viewBox: "0 0 " + W + " " + H, "aria-hidden": "true", preserveAspectRatio: "none" });
    if (!values.length) return svg;
    var colour = cssVar(tone === "good" ? "--good" : tone === "bad" ? "--bad" : "--accent", "#5b5bd6");
    var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    var span = max - min || 1;
    var x = function (i) { return values.length === 1 ? W / 2 : pad + (i / (values.length - 1)) * (W - pad * 2); };
    var y = function (v) { return pad + (1 - (v - min) / span) * (H - pad * 2); };
    var d = "";
    values.forEach(function (v, i) { d += (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1) + " "; });
    svg.appendChild(el("path", { d: d.trim(), fill: "none", stroke: colour, "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", opacity: ".85" }));
    svg.appendChild(el("circle", { cx: x(values.length - 1), cy: y(values[values.length - 1]), r: 2.8, fill: colour }));
    return svg;
  }

  /** Donut ring, 0–100. */
  function ring(percent, opts) {
    opts = opts || {};
    var size = opts.size || 46;
    var stroke = opts.stroke || 6;
    var r = (size - stroke) / 2;
    var c = size / 2;
    var circ = 2 * Math.PI * r;
    var p = percent === null || isNaN(percent) ? 0 : Math.max(0, Math.min(100, percent));
    var tone = opts.tone || global.Store.toneFor(percent);
    var colour = cssVar(tone === "good" ? "--good" : tone === "warn" ? "--warn" : tone === "bad" ? "--bad" : "--accent", "#5b5bd6");

    var svg = el("svg", { viewBox: "0 0 " + size + " " + size, width: size, height: size, "aria-hidden": "true" });
    svg.appendChild(el("circle", {
      cx: c, cy: c, r: r, fill: "none",
      stroke: cssVar("--line", "#e2e4ee"), "stroke-width": stroke
    }));
    var arc = el("circle", {
      cx: c, cy: c, r: r, fill: "none",
      stroke: colour, "stroke-width": stroke, "stroke-linecap": "round",
      "stroke-dasharray": circ.toFixed(2),
      "stroke-dashoffset": (circ * (1 - p / 100)).toFixed(2),
      transform: "rotate(-90 " + c + " " + c + ")"
    });
    svg.appendChild(arc);
    if (opts.label !== false) {
      var t = el("text", {
        x: c, y: c + 3.4, "text-anchor": "middle",
        fill: cssVar("--ink", "#14161f"),
        "font-size": size > 70 ? 15 : 11,
        "font-weight": "700"
      });
      t.textContent = percent === null || isNaN(percent) ? "—" : Math.round(percent) + "%";
      svg.appendChild(t);
    }
    return svg;
  }

  /** Stacked horizontal bar: present / late / absent. */
  function stackBar(parts) {
    var W = 300, H = 10;
    var svg = el("svg", { class: "chart", viewBox: "0 0 " + W + " " + H, "aria-hidden": "true", preserveAspectRatio: "none" });
    var total = parts.reduce(function (a, b) { return a + b.value; }, 0);
    if (!total) return svg;
    var x = 0;
    parts.forEach(function (p) {
      var w = (p.value / total) * W;
      if (w <= 0) return;
      svg.appendChild(el("rect", { x: x.toFixed(2), y: 0, width: Math.max(1.5, w).toFixed(2), height: H, fill: cssVar(p.varName, "#999"), rx: 2 }));
      x += w;
    });
    return svg;
  }

  global.Charts = {
    trendChart: trendChart,
    sparkline: sparkline,
    ring: ring,
    stackBar: stackBar
  };
})(window);
