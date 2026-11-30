/* ============================================================
   Scholar — application
   Hash routing, view rendering, modal forms, local backups.
   ============================================================ */
(function (global) {
  "use strict";

  var S = global.Store;
  var C = global.Charts;

  /* ---------- tiny DOM helper ---------- */

  function h(tag, attrs, kids) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === "class") node.className = v;
        else if (k === "text") node.textContent = v;
        else if (k === "html") node.innerHTML = v;      // only ever called with literal markup below
        else if (k.slice(0, 2) === "on" && typeof v === "function") node.addEventListener(k.slice(2), v);
        else if (k === "dataset") Object.keys(v).forEach(function (d) { node.dataset[d] = v[d]; });
        else if (v === true) node.setAttribute(k, "");
        else node.setAttribute(k, v);
      });
    }
    (Array.isArray(kids) ? kids : kids ? [kids] : []).forEach(function (kid) {
      if (kid === null || kid === undefined || kid === false) return;
      node.appendChild(typeof kid === "string" || typeof kid === "number" ? document.createTextNode(String(kid)) : kid);
    });
    return node;
  }

  function icon(path, size) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    if (size) { svg.setAttribute("width", size); svg.setAttribute("height", size); }
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", path);
    svg.appendChild(p);
    return svg;
  }

  var ICON = {
    plus: "M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5Z",
    pencil: "M3 17.3 14.1 6.2l3.7 3.7L6.7 21H3v-3.7Zm12.5-12.5 1.8-1.8 3.7 3.7-1.8 1.8-3.7-3.7Z",
    trash: "M9 3h6l1 2h4v2H4V5h4l1-2ZM6 8h12l-1 13H7L6 8Z",
    check: "M9.6 17.4 4.2 12l1.4-1.4 4 4 8.8-8.8L19.8 7 9.6 17.4Z",
    chart: "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z",
    clock: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 5v5.3l4 2.4-.9 1.5-5.1-3V7h2Z",
    book: "M6 2h9l5 5v15H6V2Zm8 1.5V8h4.5L14 3.5Z",
    cal: "M7 2h2v2h6V2h2v2h3v18H4V4h3V2Zm13 7H4v11h16V9Z",
    target: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm0 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
    flame: "M12 2s5 4.5 5 9a5 5 0 0 1-10 0c0-1.6.7-3 1.5-4.2C9.9 8.6 12 7 12 4.5V2Z",
    x: "M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4 6.4 5Z",
    down: "M12 16 6 10l1.4-1.4L11 12.2V4h2v8.2l3.6-3.6L18 10l-6 6Zm-7 2h14v2H5v-2Z",
    up: "M12 4l6 6-1.4 1.4L13 7.8V16h-2V7.8L7.4 11.4 6 10l6-6Zm-7 14h14v2H5v-2Z"
  };

  /* ---------- toasts ---------- */

  function toast(message, kind) {
    var root = document.getElementById("toast-root");
    var node = h("div", { class: "toast" + (kind === "bad" ? " bad" : "") }, [
      icon(kind === "bad" ? ICON.x : ICON.check, 15),
      h("span", { text: message })
    ]);
    root.appendChild(node);
    setTimeout(function () {
      node.classList.add("out");
      setTimeout(function () { node.remove(); }, 220);
    }, 2600);
  }

  /* ---------- modal ---------- */

  var modal = {
    root: document.getElementById("modal-root"),
    form: document.getElementById("modal-form"),
    body: document.getElementById("modal-body"),
    title: document.getElementById("modal-title"),
    submit: document.getElementById("modal-submit"),
    error: document.getElementById("modal-error"),
    onSubmit: null,
    lastFocus: null
  };

  function openModal(opts) {
    modal.title.textContent = opts.title;
    modal.submit.textContent = opts.submitLabel || "Save";
    modal.body.textContent = "";
    modal.error.textContent = "";
    (opts.fields || []).forEach(function (f) { modal.body.appendChild(f); });
    modal.onSubmit = opts.onSubmit;
    modal.submit.hidden = opts.hideSubmit === true;
    modal.lastFocus = document.activeElement;
    modal.root.hidden = false;
    document.body.style.overflow = "hidden";
    var first = modal.body.querySelector("input, select, textarea, button");
    if (first) first.focus();
  }

  function closeModal() {
    modal.root.hidden = true;
    modal.submit.className = "btn btn-primary";
    modal.onSubmit = null;
    document.body.style.overflow = "";
    if (modal.lastFocus && modal.lastFocus.focus) modal.lastFocus.focus();
  }

  modal.root.addEventListener("click", function (ev) {
    if (ev.target.closest("[data-close]")) closeModal();
  });

  modal.form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!modal.onSubmit) return;
    var data = {};
    new FormData(modal.form).forEach(function (v, k) { data[k] = typeof v === "string" ? v.trim() : v; });
    var err = modal.onSubmit(data);
    if (err) { modal.error.textContent = err; return; }
    closeModal();
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") {
      if (palette.root && !palette.root.hidden) closePalette();
      else if (!modal.root.hidden) closeModal();
      else if (document.getElementById("app").classList.contains("nav-open")) setNav(false);
    }
  });

  /* ---------- form field builders ---------- */

  function field(label, control, hint) {
    return h("div", { class: "field" }, [
      h("label", { text: label, for: control.id || null }),
      control,
      hint ? h("span", { class: "hint", text: hint }) : null
    ]);
  }

  function input(name, attrs) {
    return h("input", Object.assign({ name: name, id: "f-" + name, autocomplete: "off" }, attrs || {}));
  }

  function subjectField(selectedId, labelText) {
    var listId = "subject-options";
    var box = h("div", { class: "field" }, [
      h("label", { text: labelText || "Subject", for: "f-subject" }),
      h("input", {
        name: "subject", id: "f-subject", list: listId, required: true,
        maxlength: "60", autocomplete: "off", placeholder: "e.g. Mathematics",
        value: selectedId ? S.subjectName(selectedId) : ""
      }),
      h("datalist", { id: listId }, S.state().subjects.map(function (s) {
        return h("option", { value: s.name });
      })),
      h("span", { class: "hint", text: "Type a new subject and it is created for you." })
    ]);
    return box;
  }

  function rowOf(children) { return h("div", { class: "field-row" }, children); }

  /* ---------- record forms ---------- */

  function examForm(existing) {
    var e = existing || {};
    openModal({
      title: existing ? "Edit exam result" : "Add exam result",
      submitLabel: existing ? "Update result" : "Save result",
      fields: [
        subjectField(e.subjectId),
        rowOf([
          field("Exam", input("name", { value: e.name || "", maxlength: "60", placeholder: "Mid-term" })),
          field("Date", input("date", { type: "date", value: e.date || S.today() }))
        ]),
        rowOf([
          field("Marks scored", input("score", { type: "number", min: "0", step: "0.25", value: e.score != null ? e.score : "", required: true })),
          field("Out of", input("total", { type: "number", min: "1", step: "0.25", value: e.total != null ? e.total : 100, required: true }))
        ])
      ],
      onSubmit: function (d) {
        var score = parseFloat(d.score), total = parseFloat(d.total);
        if (!d.subject) return "Enter the subject.";
        if (!isFinite(score) || score < 0) return "Marks scored must be 0 or more.";
        if (!isFinite(total) || total <= 0) return "The total must be greater than 0.";
        if (score > total) return "Marks scored can't be more than the total.";
        S.put("exams", {
          id: e.id,
          subjectId: S.ensureSubject(d.subject),
          name: d.name || "Exam",
          date: d.date || S.today(),
          score: score,
          total: total
        });
        toast((existing ? "Updated " : "Saved ") + d.subject + " · " + S.fmtPct(S.pct(score, total)));
        render();
      }
    });
  }

  function attendanceForm(existing) {
    var a = existing || {};
    var status = a.status || "present";
    openModal({
      title: existing ? "Edit attendance" : "Mark attendance",
      submitLabel: existing ? "Update" : "Save",
      fields: [
        subjectField(a.subjectId),
        field("Date", input("date", { type: "date", value: a.date || S.today() })),
        h("div", { class: "field" }, [
          h("label", { text: "Status" }),
          h("div", { class: "radio-row" }, ["present", "late", "absent"].map(function (opt) {
            return h("label", {}, [
              h("input", { type: "radio", name: "status", value: opt, checked: status === opt || null }),
              h("span", { text: opt.charAt(0).toUpperCase() + opt.slice(1) })
            ]);
          }))
        ])
      ],
      onSubmit: function (d) {
        if (!d.subject) return "Enter the subject.";
        S.put("attendance", {
          id: a.id,
          subjectId: S.ensureSubject(d.subject),
          date: d.date || S.today(),
          status: ["present", "late", "absent"].indexOf(d.status) === -1 ? "present" : d.status
        });
        toast("Attendance recorded");
        render();
      }
    });
  }

  function assignmentForm(existing) {
    var a = existing || {};
    openModal({
      title: existing ? "Edit assignment" : "Add assignment",
      submitLabel: existing ? "Update assignment" : "Save assignment",
      fields: [
        field("Title", input("title", { value: a.title || "", maxlength: "120", required: true, placeholder: "Lab report — optics" })),
        subjectField(a.subjectId),
        rowOf([
          field("Due", input("due", { type: "date", value: a.due || S.shift(3) })),
          h("div", { class: "field" }, [
            h("label", { text: "Priority", for: "f-priority" }),
            h("select", { name: "priority", id: "f-priority" }, ["high", "medium", "low"].map(function (p) {
              return h("option", { value: p, selected: (a.priority || "medium") === p || null, text: p.charAt(0).toUpperCase() + p.slice(1) });
            }))
          ])
        ]),
        h("div", { class: "field" }, [
          h("label", { text: "Status" }),
          h("div", { class: "radio-row" }, [["todo", "To do"], ["doing", "In progress"], ["done", "Done"]].map(function (opt) {
            return h("label", {}, [
              h("input", { type: "radio", name: "status", value: opt[0], checked: (a.status || "todo") === opt[0] || null }),
              h("span", { text: opt[1] })
            ]);
          }))
        ])
      ],
      onSubmit: function (d) {
        if (!d.title) return "Give the assignment a title.";
        if (!d.subject) return "Enter the subject.";
        S.put("assignments", {
          id: a.id,
          subjectId: S.ensureSubject(d.subject),
          title: d.title,
          due: d.due || "",
          priority: ["high", "medium", "low"].indexOf(d.priority) === -1 ? "medium" : d.priority,
          status: ["todo", "doing", "done"].indexOf(d.status) === -1 ? "todo" : d.status
        });
        toast(existing ? "Assignment updated" : "Assignment added");
        render();
      }
    });
  }

  function classForm(existing, presetDay) {
    var t = existing || {};
    openModal({
      title: existing ? "Edit class" : "Add class",
      submitLabel: existing ? "Update class" : "Add class",
      fields: [
        subjectField(t.subjectId),
        rowOf([
          h("div", { class: "field" }, [
            h("label", { text: "Day", for: "f-day" }),
            h("select", { name: "day", id: "f-day" }, S.DAYS.map(function (d, i) {
              var chosen = t.day != null ? Number(t.day) : (presetDay != null ? presetDay : 0);
              return h("option", { value: i, selected: chosen === i || null, text: d });
            }))
          ]),
          field("Room", input("room", { value: t.room || "", maxlength: "30", placeholder: "Room 204" }))
        ]),
        rowOf([
          field("Starts", input("start", { type: "time", value: t.start || "09:00", required: true })),
          field("Ends", input("end", { type: "time", value: t.end || "10:00", required: true }))
        ])
      ],
      onSubmit: function (d) {
        if (!d.subject) return "Enter the subject.";
        if (!d.start || !d.end) return "Set a start and end time.";
        if (d.end <= d.start) return "The end time must be after the start time.";
        S.put("timetable", {
          id: t.id,
          subjectId: S.ensureSubject(d.subject),
          day: Number(d.day) || 0,
          start: d.start,
          end: d.end,
          room: d.room || ""
        });
        toast(existing ? "Class updated" : "Class added");
        render();
      }
    });
  }

  function confirmDelete(what, onYes) {
    openModal({
      title: "Delete " + what + "?",
      submitLabel: "Delete",
      fields: [h("p", { class: "hint", text: "This removes the record from this browser. It can't be undone." })],
      onSubmit: function () { onYes(); }
    });
    modal.submit.className = "btn btn-danger";
  }

  function chooserModal() {
    var pick = function (fn) {
      return function () { closeModal(); setTimeout(fn, 60); };
    };
    openModal({
      title: "What are you adding?",
      hideSubmit: true,
      fields: [
        h("div", { class: "grid", style: "gap:10px" }, [
          chooserBtn("Exam result", "A score out of a total", ICON.book, pick(function () { examForm(null); })),
          chooserBtn("Attendance", "Mark a class present, late or absent", ICON.cal, pick(function () { attendanceForm(null); })),
          chooserBtn("Assignment", "Something with a deadline", ICON.check, pick(function () { assignmentForm(null); })),
          chooserBtn("Class", "A slot on your weekly timetable", ICON.clock, pick(function () { classForm(null, null); }))
        ])
      ],
      onSubmit: null
    });
  }

  function chooserBtn(title, sub, iconPath, onClick) {
    return h("button", { type: "button", class: "btn btn-ghost", style: "justify-content:flex-start;padding:12px 14px;text-align:left", onclick: onClick }, [
      icon(iconPath, 18),
      h("span", { style: "display:flex;flex-direction:column;line-height:1.25" }, [
        h("strong", { text: title }),
        h("small", { style: "font-weight:500;color:var(--ink-3)", text: sub })
      ])
    ]);
  }

  /* ---------- shared pieces ---------- */

  function card(headParts, bodyNode, bodyClass) {
    return h("section", { class: "card" }, [
      headParts ? h("header", { class: "card-head" }, headParts) : null,
      bodyNode ? h("div", { class: "card-body " + (bodyClass || "") }, bodyNode) : null
    ]);
  }

  function emptyState(title, text, actionLabel, onAction, iconPath) {
    return h("div", { class: "empty" }, [
      h("div", { class: "empty-art" }, icon(iconPath || ICON.plus, 24)),
      h("h3", { text: title }),
      h("p", { text: text }),
      actionLabel ? h("button", { class: "btn btn-primary", onclick: onAction }, [icon(ICON.plus, 16), h("span", { text: actionLabel })]) : null
    ]);
  }

  /* Numbers settle into place on first paint; anything that isn't a
     plain number (a date, "Today", "On track") is written straight out. */
  function countUp(value) {
    var span = h("span", { text: value });
    var m = /^(-?\d+(?:\.\d+)?)(%|d)?$/.exec(String(value));
    if (!m) return span;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return span;
    var target = parseFloat(m[1]);
    var suffix = m[2] || "";
    var places = (m[1].split(".")[1] || "").length;
    if (!isFinite(target) || Math.abs(target) > 1e6) return span;
    span.textContent = (0).toFixed(places) + suffix;
    var started = null, dur = 620;
    function step(now) {
      if (started === null) started = now;
      var t = Math.min(1, (now - started) / dur);
      var eased = 1 - Math.pow(1 - t, 3);
      span.textContent = (target * eased).toFixed(places) + suffix;
      if (t < 1) requestAnimationFrame(step);
      else span.textContent = target.toFixed(places) + suffix;
    }
    requestAnimationFrame(step);
    return span;
  }

  function kpi(opts) {
    return h("article", { class: "card kpi " + (opts.accent ? "kpi-accent" : "") }, [
      h("div", { class: "label" }, [icon(opts.icon, 14), h("span", { text: opts.label })]),
      h("div", { class: "value" }, [
        countUp(opts.value),
        opts.valueSmall ? h("small", { text: " " + opts.valueSmall }) : null
      ]),
      h("div", { class: "meta" }, [
        opts.delta !== undefined && opts.delta !== null
          ? h("span", { class: "delta " + (opts.delta > 0.5 ? "up" : opts.delta < -0.5 ? "down" : "flat") },
              [(opts.delta > 0.5 ? "▲ " : opts.delta < -0.5 ? "▼ " : "– ") + Math.abs(S.round(opts.delta, 1)).toFixed(1) + " pts"])
          : null,
        opts.delta !== undefined && opts.delta !== null ? " " : null,
        h("span", { text: opts.meta })
      ]),
      opts.spark ? h("div", { class: "spark" }, opts.spark) : null
    ]);
  }

  function gradePill(p) {
    var g = S.gradeFor(p);
    return h("span", { class: "pill grade-pill " + g.tone, text: g.label });
  }

  function dueBadge(due, status) {
    if (status === "done") return h("span", { class: "pill good", text: "Done" });
    var d = S.daysUntil(due);
    if (d === null) return h("span", { class: "due ok", text: "No date" });
    if (d < 0) return h("span", { class: "due late", text: Math.abs(d) + (Math.abs(d) === 1 ? " day late" : " days late") });
    if (d === 0) return h("span", { class: "due soon", text: "Due today" });
    if (d === 1) return h("span", { class: "due soon", text: "Due tomorrow" });
    if (d <= 3) return h("span", { class: "due soon", text: "in " + d + " days" });
    return h("span", { class: "due ok", text: "in " + d + " days" });
  }

  function actionButtons(onEdit, onDelete) {
    return h("div", { class: "row-actions" }, [
      h("button", { class: "icon-btn", title: "Edit", "aria-label": "Edit", onclick: onEdit }, icon(ICON.pencil, 15)),
      h("button", { class: "icon-btn del", title: "Delete", "aria-label": "Delete", onclick: onDelete }, icon(ICON.trash, 15))
    ]);
  }

  function subjectBars(rows, suffixFn) {
    return h("div", { class: "bars" }, rows.map(function (r) {
      var tone = S.toneFor(r.pct);
      return h("div", { class: "bar-row" }, [
        h("div", {}, [
          h("div", { class: "bar-label" }, [
            h("span", { text: r.name }),
            h("small", { text: suffixFn ? suffixFn(r) : r.count + (r.count === 1 ? " exam" : " exams") })
          ]),
          h("div", { class: "bar-track" }, h("div", {
            class: "bar-fill is-" + tone,
            style: "width:" + Math.max(0, Math.min(100, r.pct || 0)) + "%"
          }))
        ]),
        h("div", { class: "bar-value", text: S.fmtPct(r.pct) })
      ]);
    }));
  }

  /* ---------- views ---------- */

  var views = {};

  views.overview = function () {
    var st = S.state();
    var frag = document.createDocumentFragment();

    var ov = S.overall();
    var att = S.attendanceStats();
    var asg = S.assignmentStats();
    var tr = S.trend();
    var next = S.nextExam();
    var delta = S.examDelta();

    var hour = new Date().getHours();
    var greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    var who = st.profile.name ? st.profile.name.split(" ")[0] : null;

    frag.appendChild(h("div", { class: "greeting" }, [
      h("div", {}, [
        h("h2", {}, [greet + (who ? ", " : ""), who ? h("em", { text: who }) : null]),
        h("p", { text: st.exams.length
          ? st.exams.length + " results, " + att.held + " classes and " + asg.open + " open tasks on record · " + st.profile.term
          : "Add your first record and this dashboard fills in." })
      ]),
      h("div", { class: "filters" }, [
        h("button", { class: "btn btn-ghost btn-sm", onclick: function () { examForm(null); } }, [icon(ICON.plus, 14), h("span", { text: "Exam" })]),
        h("button", { class: "btn btn-ghost btn-sm", onclick: function () { assignmentForm(null); } }, [icon(ICON.plus, 14), h("span", { text: "Assignment" })])
      ])
    ]));

    frag.appendChild(h("div", { class: "grid grid-kpi stagger" }, [
      kpi({
        label: "Overall average", icon: ICON.chart, accent: true,
        value: S.fmtPct(ov.pct),
        meta: ov.total ? S.round(ov.score, 2) + " of " + S.round(ov.total, 2) + " marks" : "no results yet",
        delta: delta,
        spark: tr.length > 1 ? C.sparkline(tr.map(function (p) { return p.pct; })) : null
      }),
      kpi({
        label: "Attendance", icon: ICON.cal,
        value: S.fmtPct(att.pct, 0),
        meta: att.held ? att.present + " present · " + att.late + " late · " + att.absent + " absent" : "nothing marked yet",
        spark: null
      }),
      kpi({
        label: "Open assignments", icon: ICON.check,
        value: String(asg.open),
        valueSmall: asg.total ? "/ " + asg.total : "",
        meta: asg.overdue ? asg.overdue + " overdue · " + asg.dueSoon + " due within 3 days"
          : asg.dueSoon ? asg.dueSoon + " due within 3 days" : "nothing overdue"
      }),
      next
        ? kpi({
            label: "Next exam", icon: ICON.clock,
            value: S.daysUntil(next.date) === 0 ? "Today" : S.daysUntil(next.date) + "d",
            meta: S.subjectName(next.subjectId) + " · " + S.fmtDate(next.date)
          })
        : kpi({
            label: "Latest result", icon: ICON.clock,
            value: tr.length ? S.fmtPct(tr[tr.length - 1].pct, 0) : "—",
            meta: tr.length
              ? tr[tr.length - 1].label + " · " + S.fmtDate(tr[tr.length - 1].date)
              : "no results recorded yet"
          })
    ]));

    // trend + subject performance
    var chartSlot = h("div", { class: "chart-wrap", dataset: { chart: "trend" } });
    var trendCard = card([
      h("div", {}, [h("h2", { text: "Performance over time" }), h("p", { text: "Every exam as a percentage, oldest first" })]),
      h("span", { class: "spacer" }),
      ov.pct !== null ? h("span", { class: "pill accent", text: "avg " + S.fmtPct(ov.pct, 0) }) : null
    ], tr.length > 1
      ? chartSlot
      : emptyState("Not enough results yet", "Add at least two exam results and the trend line appears here.", "Add exam result", function () { examForm(null); }, ICON.chart),
      tr.length > 1 ? "flush" : "flush");

    var bySub = S.bySubjectExams();
    var subjectCard = card([
      h("div", {}, [h("h2", { text: "By subject" }), h("p", { text: "Weighted average across all exams" })])
    ], bySub.length
      ? subjectBars(bySub)
      : emptyState("No subjects yet", "Subjects appear here as soon as you record an exam.", null, null, ICON.book),
      bySub.length ? "tight" : "flush");

    frag.appendChild(h("div", { class: "split" }, [trendCard, subjectCard]));

    // deadlines + today's classes
    var open = S.assignmentsSorted().filter(function (a) { return a.status !== "done"; }).slice(0, 5);
    var deadlines = card([
      h("div", {}, [h("h2", { text: "Coming up" }), h("p", { text: "Open assignments, soonest first" })]),
      h("span", { class: "spacer" }),
      h("a", { href: "#assignments", class: "btn btn-ghost btn-sm", text: "All assignments" })
    ], open.length
      ? h("div", { class: "list" }, open.map(function (a) {
          return h("div", { class: "list-item" }, [
            h("span", { class: "pill " + (a.priority === "high" ? "bad" : a.priority === "low" ? "mute" : "warn") }, [
              h("i", { class: "dot-mark" }), a.priority
            ]),
            h("div", { class: "stack" }, [
              h("strong", { text: a.title }),
              h("small", { text: S.subjectName(a.subjectId) + " · " + (a.due ? S.fmtDate(a.due) : "no date") })
            ]),
            h("div", { class: "trail" }, dueBadge(a.due, a.status))
          ]);
        }))
      : emptyState("Nothing open", "Every assignment on record is done.", "Add assignment", function () { assignmentForm(null); }, ICON.check),
      "flush");

    var slots = S.todaySlots();
    var dayName = new Date().toLocaleDateString(undefined, { weekday: "long" });
    var todayCard = card([
      h("div", {}, [h("h2", { text: "Today's classes" }), h("p", { text: dayName })]),
      h("span", { class: "spacer" }),
      h("a", { href: "#timetable", class: "btn btn-ghost btn-sm", text: "Timetable" })
    ], slots.length
      ? h("div", { class: "list" }, slots.map(function (t) {
          return h("div", { class: "list-item" }, [
            h("div", { class: "stack" }, [
              h("strong", { text: S.subjectName(t.subjectId) }),
              h("small", { text: (t.room || "No room") })
            ]),
            h("div", { class: "trail" }, h("span", { class: "due ok", text: S.fmtTime(t.start) + " – " + S.fmtTime(t.end) }))
          ]);
        }))
      : emptyState("No classes today", "Weekends and free days show up empty. Add classes to your weekly timetable.", "Add class", function () { classForm(null, null); }, ICON.clock),
      "flush");

    frag.appendChild(h("div", { class: "split" }, [deadlines, todayCard]));
    return frag;
  };

  var examFilter = { subject: "all" };

  views.exams = function () {
    var frag = document.createDocumentFragment();
    var all = S.examsSorted();
    var subjects = S.state().subjects.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    var rows = examFilter.subject === "all" ? all : all.filter(function (e) { return e.subjectId === examFilter.subject; });

    var ov = S.overall();
    frag.appendChild(h("div", { class: "grid grid-kpi stagger" }, [
      kpi({ label: "Results recorded", icon: ICON.book, value: String(all.length), meta: subjects.length + (subjects.length === 1 ? " subject" : " subjects") }),
      kpi({ label: "Weighted average", icon: ICON.chart, accent: true, value: S.fmtPct(ov.pct), meta: ov.total ? S.round(ov.score, 2) + " / " + S.round(ov.total, 2) + " marks" : "—" }),
      kpi({ label: "Best result", icon: ICON.flame, value: bestOf(all, true), meta: labelOf(all, true) }),
      kpi({ label: "Weakest result", icon: ICON.target, value: bestOf(all, false), meta: labelOf(all, false) })
    ]));

    var head = [
      h("div", {}, [h("h2", { text: "All results" }), h("p", { text: rows.length + (rows.length === 1 ? " entry" : " entries") })]),
      h("span", { class: "spacer" }),
      h("div", { class: "filters" }, [
        h("select", {
          class: "mini", "aria-label": "Filter by subject",
          onchange: function (ev) { examFilter.subject = ev.target.value; render(); }
        }, [h("option", { value: "all", text: "All subjects", selected: examFilter.subject === "all" || null })].concat(
          subjects.map(function (s) { return h("option", { value: s.id, text: s.name, selected: examFilter.subject === s.id || null }); })
        )),
        h("button", { class: "btn btn-primary btn-sm", onclick: function () { examForm(null); } }, [icon(ICON.plus, 14), h("span", { text: "Add result" })])
      ])
    ];

    var body;
    if (!rows.length) {
      body = emptyState(
        all.length ? "No results for this subject" : "No exam results yet",
        all.length ? "Pick another subject, or add a result for this one." : "Record a score out of a total and Scholar works out the percentage, the grade and your averages.",
        "Add result", function () { examForm(null); }, ICON.book);
    } else {
      var table = h("table", {}, [
        h("thead", {}, h("tr", {}, [
          h("th", { text: "Subject" }),
          h("th", { text: "Exam" }),
          h("th", { text: "Date" }),
          h("th", { class: "right", text: "Score" }),
          h("th", { class: "right", text: "Percent" }),
          h("th", { class: "right", text: "Grade" }),
          h("th", { class: "right", text: "" })
        ])),
        h("tbody", {}, rows.map(function (e) {
          var p = S.pct(Number(e.score), Number(e.total));
          return h("tr", {}, [
            h("td", {}, h("span", { class: "cell-title", text: S.subjectName(e.subjectId) })),
            h("td", {}, h("span", { class: "cell-sub", text: e.name || "—" })),
            h("td", {}, h("span", { class: "cell-sub num", text: S.fmtDate(e.date) })),
            h("td", { class: "right num", text: S.round(Number(e.score), 2) + " / " + S.round(Number(e.total), 2) }),
            h("td", { class: "right num", text: S.fmtPct(p) }),
            h("td", { class: "right" }, gradePill(p)),
            h("td", { class: "right" }, actionButtons(
              function () { examForm(e); },
              function () {
                confirmDelete("this result", function () {
                  S.remove("exams", e.id); toast("Result deleted"); render();
                });
              }
            ))
          ]);
        }))
      ]);
      body = h("div", { class: "table-scroll" }, table);
    }

    frag.appendChild(card(head, body, "flush"));
    return frag;
  };

  function bestOf(all, best) {
    var withPct = all.map(function (e) { return { e: e, p: S.pct(Number(e.score), Number(e.total)) }; })
      .filter(function (x) { return x.p !== null; });
    if (!withPct.length) return "—";
    withPct.sort(function (a, b) { return best ? b.p - a.p : a.p - b.p; });
    return S.fmtPct(withPct[0].p, 0);
  }

  function labelOf(all, best) {
    var withPct = all.map(function (e) { return { e: e, p: S.pct(Number(e.score), Number(e.total)) }; })
      .filter(function (x) { return x.p !== null; });
    if (!withPct.length) return "no results yet";
    withPct.sort(function (a, b) { return best ? b.p - a.p : a.p - b.p; });
    var top = withPct[0].e;
    return S.subjectName(top.subjectId) + " · " + (top.name || "exam");
  }

  views.attendance = function () {
    var frag = document.createDocumentFragment();
    var stats = S.attendanceStats();
    var bySub = S.bySubjectAttendance();
    var target = S.state().profile.attendanceTarget;

    frag.appendChild(h("div", { class: "grid grid-kpi stagger" }, [
      kpi({ label: "Attendance", icon: ICON.cal, accent: true, value: S.fmtPct(stats.pct, 1), meta: stats.held + " classes recorded" }),
      kpi({ label: "Present", icon: ICON.check, value: String(stats.present), meta: stats.late + " marked late" }),
      kpi({ label: "Absent", icon: ICON.x, value: String(stats.absent), meta: stats.held ? S.fmtPct(S.pct(stats.absent, stats.held), 1) + " of classes" : "—" }),
      kpi({
        label: "Target " + target + "%", icon: ICON.target,
        value: stats.pct === null ? "—" : (stats.pct >= target ? "On track" : "Below"),
        meta: stats.pct === null ? "nothing marked yet" : (stats.pct >= target
          ? S.round(stats.pct - target, 1) + " pts above target"
          : classesNeeded(stats, target))
      })
    ]));

    var head = [
      h("div", {}, [h("h2", { text: "By subject" }), h("p", { text: "Mark a class with one tap — it is dated today" })]),
      h("span", { class: "spacer" }),
      h("button", { class: "btn btn-primary btn-sm", onclick: function () { attendanceForm(null); } }, [icon(ICON.plus, 14), h("span", { text: "Mark a class" })])
    ];

    var body = bySub.length
      ? h("div", { class: "att-grid" }, bySub.map(function (r) {
          return h("article", { class: "att-card" }, [
            h("div", { class: "top" }, [
              C.ring(r.pct, { size: 42, stroke: 5 }),
              h("strong", { text: r.name })
            ]),
            h("div", { class: "counts" }, [
              h("div", {}, [h("b", { class: "num", text: String(r.present) }), "present"]),
              h("div", {}, [h("b", { class: "num", text: String(r.late) }), "late"]),
              h("div", {}, [h("b", { class: "num", text: String(r.absent) }), "absent"]),
              h("div", {}, [h("b", { class: "num", text: String(r.held) }), "held"])
            ]),
            h("div", { class: "att-actions" }, [
              h("button", { class: "btn btn-ghost btn-sm", onclick: quickMark(r.subjectId, "present") }, "Present"),
              h("button", { class: "btn btn-ghost btn-sm", onclick: quickMark(r.subjectId, "late") }, "Late"),
              h("button", { class: "btn btn-ghost btn-sm", onclick: quickMark(r.subjectId, "absent") }, "Absent")
            ])
          ]);
        }))
      : emptyState("No attendance recorded", "Mark a class present, late or absent and each subject gets its own percentage here.", "Mark a class", function () { attendanceForm(null); }, ICON.cal);

    frag.appendChild(card(head, body, "flush"));

    // recent log
    var recent = S.list("attendance").sort(function (a, b) {
      if (a.date === b.date) return 0;
      return a.date < b.date ? 1 : -1;
    }).slice(0, 12);

    if (recent.length) {
      frag.appendChild(card([
        h("div", {}, [h("h2", { text: "Recent entries" }), h("p", { text: "Latest 12 of " + stats.held })])
      ], h("div", { class: "table-scroll" }, h("table", {}, [
        h("thead", {}, h("tr", {}, [
          h("th", { text: "Date" }), h("th", { text: "Subject" }), h("th", { text: "Status" }), h("th", { class: "right", text: "" })
        ])),
        h("tbody", {}, recent.map(function (r) {
          var tone = r.status === "absent" ? "bad" : r.status === "late" ? "warn" : "good";
          return h("tr", {}, [
            h("td", {}, h("span", { class: "cell-sub num", text: S.fmtDate(r.date) })),
            h("td", {}, h("span", { class: "cell-title", text: S.subjectName(r.subjectId) })),
            h("td", {}, h("span", { class: "pill " + tone }, [h("i", { class: "dot-mark" }), r.status])),
            h("td", { class: "right" }, actionButtons(
              function () { attendanceForm(r); },
              function () { S.remove("attendance", r.id); toast("Entry deleted"); render(); }
            ))
          ]);
        }))
      ])), "flush"));
    }

    return frag;
  };

  function classesNeeded(stats, target) {
    // how many consecutive present marks lift the percentage to target
    var attended = stats.present + stats.late, held = stats.held;
    if (!held) return "nothing marked yet";
    var n = 0;
    while (n < 400 && ((attended + n) / (held + n)) * 100 < target) n++;
    if (n >= 400) return "a long way below target";
    return n + (n === 1 ? " class in a row to reach it" : " classes in a row to reach it");
  }

  function quickMark(subjectId, status) {
    return function () {
      S.put("attendance", { subjectId: subjectId, date: S.today(), status: status });
      toast("Marked " + status + " · " + S.subjectName(subjectId));
      render();
    };
  }

  var asgFilter = { view: "open" };

  views.assignments = function () {
    var frag = document.createDocumentFragment();
    var all = S.assignmentsSorted();
    var stats = S.assignmentStats();
    var rows = all.filter(function (a) {
      if (asgFilter.view === "open") return a.status !== "done";
      if (asgFilter.view === "done") return a.status === "done";
      return true;
    });

    frag.appendChild(h("div", { class: "grid grid-kpi stagger" }, [
      kpi({ label: "Open", icon: ICON.check, accent: true, value: String(stats.open), valueSmall: stats.total ? "/ " + stats.total : "", meta: stats.done + " finished" }),
      kpi({ label: "Overdue", icon: ICON.flame, value: String(stats.overdue), meta: stats.overdue ? "needs attention first" : "nothing past its date" }),
      kpi({ label: "Due within 3 days", icon: ICON.clock, value: String(stats.dueSoon), meta: "including today" }),
      kpi({
        label: "Completed", icon: ICON.chart,
        value: stats.total ? S.fmtPct(S.pct(stats.done, stats.total), 0) : "—",
        meta: stats.total ? stats.done + " of " + stats.total + " on record" : "nothing on record"
      })
    ]));

    var head = [
      h("div", {}, [h("h2", { text: "Assignments" }), h("p", { text: rows.length + (rows.length === 1 ? " item" : " items") })]),
      h("span", { class: "spacer" }),
      h("div", { class: "filters" }, [
        h("div", { class: "seg" }, [["open", "Open"], ["done", "Done"], ["all", "All"]].map(function (o) {
          return h("button", {
            type: "button", "aria-pressed": asgFilter.view === o[0] ? "true" : "false",
            text: o[1], onclick: function () { asgFilter.view = o[0]; render(); }
          });
        })),
        h("button", { class: "btn btn-primary btn-sm", onclick: function () { assignmentForm(null); } }, [icon(ICON.plus, 14), h("span", { text: "Add" })])
      ])
    ];

    var body = rows.length
      ? h("div", { class: "list" }, rows.map(function (a) {
          var done = a.status === "done";
          return h("div", { class: "list-item" }, [
            h("button", {
              class: "check", "aria-pressed": done ? "true" : "false",
              "aria-label": done ? "Mark as not done" : "Mark as done",
              onclick: function () {
                var copy = Object.assign({}, a, { status: done ? "todo" : "done" });
                S.put("assignments", copy);
                toast(done ? "Moved back to open" : "Marked done · " + a.title);
                render();
              }
            }, icon(ICON.check, 13)),
            h("div", { class: "stack" }, [
              h("strong", { class: done ? "done-text" : "", text: a.title }),
              h("small", {}, [
                S.subjectName(a.subjectId),
                " · ",
                a.due ? S.fmtDate(a.due) : "no date",
                a.status === "doing" ? h("span", { class: "pill accent", style: "margin-left:8px", text: "in progress" }) : null
              ])
            ]),
            h("div", { class: "trail", style: "display:flex;align-items:center;gap:10px" }, [
              dueBadge(a.due, a.status),
              actionButtons(
                function () { assignmentForm(a); },
                function () {
                  confirmDelete("this assignment", function () {
                    S.remove("assignments", a.id); toast("Assignment deleted"); render();
                  });
                }
              )
            ])
          ]);
        }))
      : emptyState(
          asgFilter.view === "done" ? "Nothing finished yet" : asgFilter.view === "open" ? "No open assignments" : "No assignments yet",
          "Add something with a deadline and it shows up here, with overdue work called out first.",
          "Add assignment", function () { assignmentForm(null); }, ICON.check);

    frag.appendChild(card(head, body, "flush"));
    return frag;
  };

  views.timetable = function () {
    var frag = document.createDocumentFragment();
    var todayIdx = (function () {
      var d = new Date().getDay();
      return d === 0 || d === 6 ? -1 : d - 1;
    })();

    var total = S.state().timetable.length;
    var head = [
      h("div", {}, [h("h2", { text: "Weekly timetable" }), h("p", { text: total ? total + " classes a week" : "Monday to Friday" })]),
      h("span", { class: "spacer" }),
      h("button", { class: "btn btn-primary btn-sm", onclick: function () { classForm(null, todayIdx === -1 ? 0 : todayIdx); } }, [icon(ICON.plus, 14), h("span", { text: "Add class" })])
    ];

    var grid = h("div", { class: "tt" }, S.DAYS.map(function (day, idx) {
      var slots = S.slotsForDay(idx);
      return h("div", { class: "tt-day " + (idx === todayIdx ? "today" : "") }, [
        h("h3", { text: day.slice(0, 3) + (idx === todayIdx ? " · today" : "") })
      ].concat(
        slots.length
          ? slots.map(function (t) {
              return h("div", { class: "tt-slot" }, [
                h("button", {
                  class: "kill", title: "Remove class", "aria-label": "Remove " + S.subjectName(t.subjectId),
                  onclick: function () { S.remove("timetable", t.id); toast("Class removed"); render(); }
                }, icon(ICON.x, 13)),
                h("strong", { text: S.subjectName(t.subjectId) }),
                h("span", { class: "time", text: S.fmtTime(t.start) + " – " + S.fmtTime(t.end) }),
                t.room ? h("span", { class: "room", text: t.room }) : null,
                h("button", {
                  class: "btn btn-ghost btn-sm", style: "margin-top:8px;padding:3px 8px",
                  onclick: function () { classForm(t, null); }, text: "Edit"
                })
              ]);
            })
          : [h("p", { class: "tt-empty", text: "No classes" })]
      ).concat([
        h("button", {
          class: "btn btn-ghost btn-sm", style: "justify-content:center",
          onclick: function () { classForm(null, idx); }
        }, [icon(ICON.plus, 14), h("span", { text: "Add" })])
      ]));
    }));

    frag.appendChild(card(head, h("div", { class: "tt-scroll" }, grid), "flush"));
    return frag;
  };

  views.data = function () {
    var frag = document.createDocumentFragment();
    var st = S.state();

    // profile
    var nameInput = h("input", { id: "p-name", value: st.profile.name, maxlength: "60", placeholder: "Your name" });
    var termInput = h("input", { id: "p-term", value: st.profile.term, maxlength: "40", placeholder: "Term 2 · 2026" });
    var targetInput = h("input", { id: "p-target", type: "number", min: "1", max: "100", step: "1", value: st.profile.attendanceTarget });

    frag.appendChild(card(
      [h("div", {}, [h("h2", { text: "Your details" }), h("p", { text: "Used for the greeting and the attendance target" })])],
      h("div", { class: "grid", style: "gap:14px" }, [
        h("div", { class: "field-row" }, [
          field("Name", nameInput),
          field("Term label", termInput),
          field("Attendance target %", targetInput)
        ]),
        h("div", {}, h("button", {
          class: "btn btn-primary",
          onclick: function () {
            var t = parseInt(targetInput.value, 10);
            S.setProfile({
              name: nameInput.value.trim(),
              term: termInput.value.trim() || "Current term",
              attendanceTarget: isFinite(t) && t > 0 && t <= 100 ? t : 75
            });
            toast("Details saved");
            render();
          },
          text: "Save details"
        }))
      ])
    ));

    // counts
    var counts = [
      ["Exam results", st.exams.length],
      ["Attendance entries", st.attendance.length],
      ["Assignments", st.assignments.length],
      ["Timetable classes", st.timetable.length],
      ["Subjects", st.subjects.length]
    ];
    frag.appendChild(card(
      [h("div", {}, [h("h2", { text: "What's stored" }), h("p", { text: "Everything lives in this browser, on this device" })])],
      h("div", { class: "bars" }, counts.map(function (c) {
        return h("div", { class: "bar-row", style: "grid-template-columns:minmax(0,1fr) auto" }, [
          h("div", { class: "bar-label" }, h("span", { text: c[0] })),
          h("div", { class: "bar-value", text: String(c[1]) })
        ]);
      })),
      "tight"
    ));

    // backup
    var fileInput = h("input", { type: "file", accept: "application/json,.json", style: "display:none", onchange: onImport });

    frag.appendChild(card(
      [h("div", {}, [h("h2", { text: "Backup & reset" }), h("p", { text: "Export a JSON file you can import on another device" })])],
      h("div", { class: "filters" }, [
        h("button", { class: "btn btn-primary", onclick: onExport }, [icon(ICON.down, 16), h("span", { text: "Export backup" })]),
        h("button", { class: "btn btn-ghost", onclick: function () { fileInput.click(); } }, [icon(ICON.up, 16), h("span", { text: "Import backup" })]),
        h("button", {
          class: "btn btn-ghost",
          onclick: function () {
            openModal({
              title: "Load sample data?",
              submitLabel: "Load samples",
              fields: [h("p", { class: "hint", text: "This replaces everything currently stored with the example term used in the demo." })],
              onSubmit: function () {
                S.replaceAll(S.seedSample());
                toast("Sample data loaded");
                render();
              }
            });
          },
          text: "Load sample data"
        }),
        h("button", {
          class: "btn btn-danger",
          onclick: function () {
            openModal({
              title: "Delete everything?",
              submitLabel: "Delete all data",
              fields: [h("p", { class: "hint", text: "Every result, attendance entry, assignment and class is removed from this browser. Export a backup first if you want to keep it." })],
              onSubmit: function () {
                S.clearAll();
                toast("All data cleared");
                render();
              }
            });
          },
          text: "Delete all data"
        }),
        fileInput
      ])
    ));

    frag.appendChild(card(
      [h("div", {}, [h("h2", { text: "Good to know" })])],
      h("div", { class: "grid", style: "gap:10px" }, [
        h("p", { class: "hint", text: "Scholar has no server and no account. Your records are saved with this browser's local storage, so they stay on this device and nobody else can read them." }),
        h("p", { class: "hint", text: "Clearing your browser data, or using private browsing, removes them — keep a backup file if the term matters." }),
        h("p", { class: "hint", text: "Grades: A+ 90 and above, A 80, B 70, C 60, D 50, below that F." })
      ])
    ));

    return frag;
  };

  function onExport() {
    try {
      var data = JSON.stringify(S.state(), null, 2);
      var blob = new Blob([data], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = h("a", { href: url, download: "scholar-backup-" + S.today() + ".json" });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast("Backup downloaded");
    } catch (e) {
      toast("Couldn't create the backup file", "bad");
    }
  }

  function onImport(ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== "object") throw new Error("bad");
        S.replaceAll(parsed);
        toast("Backup imported");
        render();
      } catch (e) {
        toast("That file isn't a Scholar backup", "bad");
      }
    };
    reader.onerror = function () { toast("Couldn't read that file", "bad"); };
    reader.readAsText(file);
    ev.target.value = "";
  }

  /* ---------- command palette ---------- */

  var palette = {
    root: document.getElementById("cmdk-root"),
    input: document.getElementById("cmdk-input"),
    list: document.getElementById("cmdk-list"),
    items: [],
    index: 0,
    lastFocus: null
  };

  function commands() {
    var go = function (route) { return function () { global.location.hash = "#" + route; }; };
    var list = [
      { label: "Overview", hint: "Go to", keys: "home dashboard summary", icon: ICON.chart, run: go("overview") },
      { label: "Exams", hint: "Go to", keys: "results marks grades scores", icon: ICON.book, run: go("exams") },
      { label: "Attendance", hint: "Go to", keys: "present absent classes", icon: ICON.cal, run: go("attendance") },
      { label: "Assignments", hint: "Go to", keys: "homework deadlines tasks due", icon: ICON.check, run: go("assignments") },
      { label: "Timetable", hint: "Go to", keys: "schedule week classes", icon: ICON.clock, run: go("timetable") },
      { label: "Data & settings", hint: "Go to", keys: "backup export import reset profile", icon: ICON.target, run: go("data") },
      { label: "Add exam result", hint: "Create", keys: "new score marks test", icon: ICON.plus, run: function () { examForm(null); } },
      { label: "Mark attendance", hint: "Create", keys: "new present absent late", icon: ICON.plus, run: function () { attendanceForm(null); } },
      { label: "Add assignment", hint: "Create", keys: "new homework deadline task", icon: ICON.plus, run: function () { assignmentForm(null); } },
      { label: "Add class to timetable", hint: "Create", keys: "new schedule slot", icon: ICON.plus, run: function () { classForm(null, null); } },
      { label: "Switch theme", hint: "Action", keys: "dark light mode appearance", icon: ICON.flame, run: toggleTheme },
      { label: "Export backup", hint: "Action", keys: "download json save data", icon: ICON.down, run: onExport }
    ];
    return list;
  }

  function openPalette() {
    palette.lastFocus = document.activeElement;
    palette.root.hidden = false;
    palette.input.value = "";
    document.body.style.overflow = "hidden";
    fillPalette("");
    palette.input.focus();
  }

  function closePalette() {
    palette.root.hidden = true;
    if (!modal.root.hidden) return;
    document.body.style.overflow = "";
    if (palette.lastFocus && palette.lastFocus.focus) palette.lastFocus.focus();
  }

  function fillPalette(query) {
    var q = String(query || "").trim().toLowerCase();
    var all = commands();
    var matches = !q ? all : all.filter(function (c) {
      return (c.label + " " + c.hint + " " + c.keys).toLowerCase().indexOf(q) !== -1;
    });
    palette.items = matches;
    palette.index = 0;
    palette.list.textContent = "";

    if (!matches.length) {
      palette.list.appendChild(h("p", { class: "cmdk-empty", text: 'Nothing matches "' + query + '"' }));
      return;
    }
    matches.forEach(function (c, i) {
      var row = h("button", {
        type: "button", class: "cmdk-item", role: "option",
        "aria-selected": i === 0 ? "true" : "false",
        onmousemove: function () { select(i); },
        onclick: function () { runCommand(i); }
      }, [icon(c.icon, 15), h("span", { text: c.label }), h("small", { text: c.hint })]);
      palette.list.appendChild(row);
    });
  }

  function select(i) {
    var rows = palette.list.querySelectorAll(".cmdk-item");
    if (!rows.length) return;
    palette.index = Math.max(0, Math.min(rows.length - 1, i));
    Array.prototype.forEach.call(rows, function (r, n) {
      r.setAttribute("aria-selected", n === palette.index ? "true" : "false");
    });
    rows[palette.index].scrollIntoView({ block: "nearest" });
  }

  function runCommand(i) {
    var cmd = palette.items[i];
    if (!cmd) return;
    closePalette();
    setTimeout(cmd.run, 40);
  }

  function toggleTheme() {
    S.setTheme(S.resolvedTheme() === "dark" ? "light" : "dark");
    render();
  }

  function wirePalette() {
    if (!palette.root) return;
    palette.root.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-cmdk-close]")) closePalette();
    });
    palette.input.addEventListener("input", function () { fillPalette(palette.input.value); });
    palette.input.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowDown") { ev.preventDefault(); select(palette.index + 1); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); select(palette.index - 1); }
      else if (ev.key === "Enter") { ev.preventDefault(); runCommand(palette.index); }
    });
    var hint = document.getElementById("cmd-hint");
    if (hint) hint.addEventListener("click", openPalette);
    var mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    var key = document.getElementById("cmd-key");
    if (key) key.textContent = mac ? "\u2318 K" : "Ctrl K";

    document.addEventListener("keydown", function (ev) {
      var k = (ev.key || "").toLowerCase();
      if ((ev.metaKey || ev.ctrlKey) && k === "k") {
        ev.preventDefault();
        if (palette.root.hidden) openPalette(); else closePalette();
        return;
      }
      if (palette.root.hidden && modal.root.hidden && k === "/" &&
          !/^(input|textarea|select)$/i.test((ev.target.tagName || ""))) {
        ev.preventDefault();
        openPalette();
      }
    });
  }

  /* ---------- routing & chrome ---------- */

  var ROUTES = {
    overview:    { title: "Overview",    sub: "Where everything stands today" },
    exams:       { title: "Exams",       sub: "Every result, percentage and grade" },
    attendance:  { title: "Attendance",  sub: "Classes held against classes attended" },
    assignments: { title: "Assignments", sub: "Deadlines, priorities and progress" },
    timetable:   { title: "Timetable",   sub: "Your week, Monday to Friday" },
    data:        { title: "Data & settings", sub: "Your details, backups and reset" }
  };

  function currentRoute() {
    var hash = (global.location.hash || "").replace(/^#\/?/, "");
    return ROUTES[hash] ? hash : "overview";
  }

  function setNav(open) {
    var app = document.getElementById("app");
    app.classList.toggle("nav-open", !!open);
    document.getElementById("scrim").hidden = !open;
    document.getElementById("menu-btn").setAttribute("aria-expanded", open ? "true" : "false");
  }

  function render() {
    var route = currentRoute();
    var meta = ROUTES[route];

    document.getElementById("page-title").textContent = meta.title;
    document.getElementById("page-sub").textContent = meta.sub;
    document.title = "Scholar — " + meta.title;

    Array.prototype.forEach.call(document.querySelectorAll(".nav-item"), function (a) {
      if (a.dataset.route === route) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });

    var st = S.state();
    document.getElementById("brand-term").textContent = st.profile.term || "Current term";

    var examCount = document.querySelector('[data-count="exams"]');
    if (examCount) examCount.textContent = st.exams.length ? String(st.exams.length) : "";
    var asgCount = document.querySelector('[data-count="assignments"]');
    if (asgCount) {
      var open = S.assignmentStats().open;
      asgCount.textContent = open ? String(open) : "";
    }

    var att = S.attendanceStats();
    var ringSlot = document.getElementById("side-ring");
    ringSlot.textContent = "";
    ringSlot.appendChild(C.ring(att.pct, { size: 46, stroke: 6, label: false }));
    document.getElementById("side-ring-value").textContent = S.fmtPct(att.pct, 0);

    document.getElementById("sample-banner").hidden = !st.sample;

    var view = document.getElementById("view");
    view.textContent = "";
    view.appendChild(views[route]());
    view.scrollTop = 0;
    drawCharts();
  }

  /* Charts are drawn after layout so the SVG viewBox matches the real
     container width — no squashed text on narrow screens. */
  function drawCharts() {
    var slot = document.querySelector('[data-chart="trend"]');
    if (!slot) return;
    var width = slot.clientWidth;
    if (!width) return;
    var points = S.trend();
    if (points.length < 2) return;
    C.renderTrend(slot, points, {
      width: width,
      height: window.innerWidth < 560 ? 210 : 250,
      average: S.overall().pct
    });
  }

  /* ---------- wiring ---------- */

  function boot() {
    S.applyTheme(S.getTheme());
    S.load();

    // charts read CSS variables, so a theme change redraws the view
    document.getElementById("theme-btn").addEventListener("click", toggleTheme);
    wirePalette();

    document.getElementById("menu-btn").addEventListener("click", function () {
      setNav(!document.getElementById("app").classList.contains("nav-open"));
    });
    document.getElementById("scrim").addEventListener("click", function () { setNav(false); });

    document.getElementById("quick-add").addEventListener("click", function () {
      var route = currentRoute();
      if (route === "exams") examForm(null);
      else if (route === "attendance") attendanceForm(null);
      else if (route === "assignments") assignmentForm(null);
      else if (route === "timetable") classForm(null, null);
      else chooserModal();
    });

    document.getElementById("clear-sample").addEventListener("click", function () {
      S.clearAll();
      toast("Sample data cleared — the dashboard is yours now");
      render();
    });

    Array.prototype.forEach.call(document.querySelectorAll(".nav-item"), function (a) {
      a.addEventListener("click", function () { setNav(false); });
    });

    global.addEventListener("hashchange", function () { render(); });

    var resizeTimer = null;
    global.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(drawCharts, 160);
    });

    if (global.matchMedia) {
      var mq = global.matchMedia("(prefers-color-scheme: dark)");
      var onChange = function () { if (S.getTheme() === "system") render(); };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }

    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window);
