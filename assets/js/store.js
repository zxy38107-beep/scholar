/* ============================================================
   Scholar — store
   All data lives in this browser (localStorage). One key, one
   versioned object, plus derived statistics used by every view.
   ============================================================ */
(function (global) {
  "use strict";

  var KEY = "scholar.state.v1";
  var THEME_KEY = "scholar.theme";

  var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

  var GRADES = [
    { min: 90, label: "A+", tone: "good" },
    { min: 80, label: "A",  tone: "good" },
    { min: 70, label: "B",  tone: "good" },
    { min: 60, label: "C",  tone: "warn" },
    { min: 50, label: "D",  tone: "warn" },
    { min: -1, label: "F",  tone: "bad"  }
  ];

  var state = null;

  /* ---------- small utilities ---------- */

  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function iso(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function today() { return iso(new Date()); }

  function shift(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return iso(d);
  }

  function parseISO(s) {
    if (!s) return null;
    var p = String(s).split("-");
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }

  function daysUntil(s) {
    var d = parseISO(s);
    if (!d) return null;
    var now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.round((d - now) / 86400000);
  }

  function fmtDate(s, opts) {
    var d = parseISO(s);
    if (!d) return "—";
    return d.toLocaleDateString(undefined, opts || { day: "2-digit", month: "short", year: "numeric" });
  }

  function fmtDateShort(s) {
    return fmtDate(s, { day: "2-digit", month: "short" });
  }

  function round(n, places) {
    var f = Math.pow(10, places == null ? 1 : places);
    return Math.round(n * f) / f;
  }

  function pct(part, whole) {
    if (!whole) return null;
    return (part / whole) * 100;
  }

  function fmtPct(p, places) {
    if (p === null || p === undefined || isNaN(p)) return "—";
    return round(p, places == null ? 1 : places).toFixed(places == null ? 1 : places) + "%";
  }

  function gradeFor(p) {
    if (p === null || p === undefined || isNaN(p)) return { label: "—", tone: "mute" };
    for (var i = 0; i < GRADES.length; i++) {
      if (p >= GRADES[i].min) return GRADES[i];
    }
    return GRADES[GRADES.length - 1];
  }

  function toneFor(p) {
    if (p === null) return "mute";
    if (p >= 75) return "good";
    if (p >= 60) return "warn";
    return "bad";
  }

  /* ---------- persistence ---------- */

  function blank() {
    return {
      version: 1,
      profile: { name: "", term: "Current term", attendanceTarget: 75 },
      subjects: [],
      exams: [],
      attendance: [],
      assignments: [],
      timetable: [],
      sample: false
    };
  }

  function load() {
    var raw = null;
    try { raw = global.localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (!raw) {
      state = seedSample();
      save();
      return state;
    }
    try {
      var parsed = JSON.parse(raw);
      state = normalize(parsed);
    } catch (e) {
      state = blank();
    }
    return state;
  }

  function normalize(o) {
    var base = blank();
    if (!o || typeof o !== "object") return base;
    base.version = 1;
    if (o.profile && typeof o.profile === "object") {
      base.profile.name = String(o.profile.name || "");
      base.profile.term = String(o.profile.term || "Current term");
      var t = Number(o.profile.attendanceTarget);
      base.profile.attendanceTarget = isFinite(t) && t > 0 && t <= 100 ? t : 75;
    }
    ["subjects", "exams", "attendance", "assignments", "timetable"].forEach(function (k) {
      base[k] = Array.isArray(o[k]) ? o[k].filter(function (x) { return x && typeof x === "object"; }) : [];
    });
    base.sample = o.sample === true;
    return base;
  }

  function save() {
    try {
      global.localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- sample data ---------- */

  function seedSample() {
    var s = blank();
    s.sample = true;
    s.profile.name = "";
    s.profile.term = "Term 2 · 2026";

    var names = ["Mathematics", "Physics", "Chemistry", "Computer Science", "English"];
    var subs = names.map(function (n, i) { return { id: "sub_" + i, name: n }; });
    s.subjects = subs;

    // exams across the past three months, with a believable upward drift
    var plan = [
      [0, "Unit test 1", -84, 34, 50], [1, "Unit test 1", -82, 31, 50],
      [2, "Unit test 1", -80, 36, 50], [3, "Unit test 1", -78, 42, 50],
      [4, "Unit test 1", -76, 38, 50],
      [0, "Mid-term", -52, 71, 100], [1, "Mid-term", -50, 64, 100],
      [2, "Mid-term", -48, 69, 100], [3, "Mid-term", -46, 88, 100],
      [4, "Mid-term", -44, 76, 100],
      [0, "Unit test 2", -22, 41, 50], [1, "Unit test 2", -20, 38, 50],
      [3, "Unit test 2", -18, 46, 50], [4, "Unit test 2", -16, 40, 50],
      [0, "Pre-final", -6, 82, 100], [3, "Pre-final", -4, 94, 100],
      [2, "Pre-final", -3, 73, 100]
    ];
    s.exams = plan.map(function (p) {
      return {
        id: uid("ex"),
        subjectId: subs[p[0]].id,
        name: p[1],
        date: shift(p[2]),
        score: p[3],
        total: p[4]
      };
    });

    // attendance: weekdays over the last nine weeks, mostly present
    var records = [];
    var misses = { 0: [4, 19], 1: [2, 9, 26, 33], 2: [6, 13], 3: [11], 4: [1, 17, 24] };
    var lates = { 1: [16], 2: [23], 4: [8] };
    for (var back = 62; back >= 1; back--) {
      var d = new Date();
      d.setDate(d.getDate() - back);
      var dow = d.getDay();
      if (dow === 0 || dow === 6) continue;
      subs.forEach(function (sub, si) {
        // each subject meets four days a week
        if ((si + dow) % 5 === 0) return;
        var status = "present";
        if ((misses[si] || []).indexOf(back) !== -1) status = "absent";
        else if ((lates[si] || []).indexOf(back) !== -1) status = "late";
        records.push({ id: uid("at"), subjectId: sub.id, date: iso(d), status: status });
      });
    }
    s.attendance = records;

    s.assignments = [
      { id: uid("as"), subjectId: subs[3].id, title: "Build a sorting visualiser", due: shift(2),  status: "doing", priority: "high" },
      { id: uid("as"), subjectId: subs[0].id, title: "Integration problem set 7", due: shift(4),  status: "todo",  priority: "high" },
      { id: uid("as"), subjectId: subs[1].id, title: "Lab report — optics",       due: shift(-1), status: "todo",  priority: "medium" },
      { id: uid("as"), subjectId: subs[4].id, title: "Essay: narrative voice",    due: shift(9),  status: "todo",  priority: "low" },
      { id: uid("as"), subjectId: subs[2].id, title: "Organic reactions worksheet", due: shift(-5), status: "done", priority: "medium" },
      { id: uid("as"), subjectId: subs[3].id, title: "Database normalisation notes", due: shift(-9), status: "done", priority: "low" }
    ];

    var tt = [
      [0, "09:00", "10:00", 0, "Room 204"], [0, "10:15", "11:15", 1, "Lab 1"],
      [0, "12:00", "13:00", 3, "Lab 3"],    [0, "14:00", "15:00", 4, "Room 110"],
      [1, "09:00", "10:00", 2, "Lab 2"],    [1, "10:15", "11:15", 0, "Room 204"],
      [1, "12:00", "13:30", 3, "Lab 3"],
      [2, "09:00", "10:00", 1, "Lab 1"],    [2, "10:15", "11:15", 4, "Room 110"],
      [2, "11:30", "12:30", 0, "Room 204"], [2, "13:30", "14:30", 2, "Lab 2"],
      [3, "09:00", "10:30", 3, "Lab 3"],    [3, "10:45", "11:45", 0, "Room 204"],
      [3, "12:30", "13:30", 1, "Lab 1"],
      [4, "09:00", "10:00", 4, "Room 110"], [4, "10:15", "11:15", 2, "Lab 2"],
      [4, "11:30", "12:30", 3, "Lab 3"]
    ];
    s.timetable = tt.map(function (t) {
      return { id: uid("tt"), day: t[0], start: t[1], end: t[2], subjectId: subs[t[3]].id, room: t[4] };
    });

    return s;
  }

  /* ---------- subject helpers ---------- */

  function subjectById(id) {
    for (var i = 0; i < state.subjects.length; i++) {
      if (state.subjects[i].id === id) return state.subjects[i];
    }
    return null;
  }

  function subjectName(id) {
    var s = subjectById(id);
    return s ? s.name : "Unassigned";
  }

  function ensureSubject(name) {
    var clean = String(name || "").trim();
    if (!clean) return null;
    var found = null;
    state.subjects.forEach(function (s) {
      if (s.name.toLowerCase() === clean.toLowerCase()) found = s;
    });
    if (found) return found.id;
    var rec = { id: uid("sub"), name: clean };
    state.subjects.push(rec);
    return rec.id;
  }

  function pruneSubjects() {
    state.subjects = state.subjects.filter(function (s) {
      return used(s.id);
    });
  }

  function used(subjectId) {
    var hit = false;
    ["exams", "attendance", "assignments", "timetable"].forEach(function (k) {
      state[k].forEach(function (r) { if (r.subjectId === subjectId) hit = true; });
    });
    return hit;
  }

  /* ---------- CRUD ---------- */

  function list(kind) { return state[kind].slice(); }

  function put(kind, record) {
    var i = -1;
    state[kind].forEach(function (r, idx) { if (r.id === record.id) i = idx; });
    if (i === -1) {
      record.id = record.id || uid(kind.slice(0, 2));
      state[kind].push(record);
    } else {
      state[kind][i] = record;
    }
    state.sample = false;
    save();
    return record;
  }

  function remove(kind, id) {
    state[kind] = state[kind].filter(function (r) { return r.id !== id; });
    pruneSubjects();
    save();
  }

  function get(kind, id) {
    var found = null;
    state[kind].forEach(function (r) { if (r.id === id) found = r; });
    return found;
  }

  function clearAll() {
    state = blank();
    save();
  }

  function replaceAll(obj) {
    state = normalize(obj);
    save();
  }

  function setProfile(patch) {
    Object.keys(patch).forEach(function (k) { state.profile[k] = patch[k]; });
    save();
  }

  /* ---------- derived statistics ---------- */

  function examsSorted() {
    return state.exams.slice().sort(function (a, b) {
      if (a.date === b.date) return 0;
      return a.date < b.date ? 1 : -1;
    });
  }

  function overall() {
    var got = 0, out = 0;
    state.exams.forEach(function (e) {
      var sc = Number(e.score), to = Number(e.total);
      if (!isFinite(sc) || !isFinite(to) || to <= 0) return;
      got += sc; out += to;
    });
    return { score: got, total: out, pct: pct(got, out) };
  }

  function bySubjectExams() {
    var map = {};
    state.exams.forEach(function (e) {
      var to = Number(e.total), sc = Number(e.score);
      if (!isFinite(to) || to <= 0 || !isFinite(sc)) return;
      if (!map[e.subjectId]) map[e.subjectId] = { subjectId: e.subjectId, name: subjectName(e.subjectId), score: 0, total: 0, count: 0 };
      map[e.subjectId].score += sc;
      map[e.subjectId].total += to;
      map[e.subjectId].count++;
    });
    return Object.keys(map).map(function (k) {
      var r = map[k];
      r.pct = pct(r.score, r.total);
      return r;
    }).sort(function (a, b) { return b.pct - a.pct; });
  }

  function trend() {
    // chronological series of exam percentages, oldest first
    return state.exams.slice().sort(function (a, b) {
      if (a.date === b.date) return 0;
      return a.date < b.date ? -1 : 1;
    }).map(function (e) {
      return {
        date: e.date,
        label: subjectName(e.subjectId),
        name: e.name,
        pct: pct(Number(e.score), Number(e.total))
      };
    }).filter(function (p) { return p.pct !== null; });
  }

  function examDelta() {
    // last three exams against the three before them
    var t = trend();
    if (t.length < 4) return null;
    var tail = t.slice(-3), prev = t.slice(-6, -3);
    if (!prev.length) return null;
    var avg = function (arr) {
      return arr.reduce(function (a, b) { return a + b.pct; }, 0) / arr.length;
    };
    return avg(tail) - avg(prev);
  }

  function attendanceStats() {
    var present = 0, late = 0, absent = 0;
    state.attendance.forEach(function (r) {
      if (r.status === "absent") absent++;
      else if (r.status === "late") late++;
      else present++;
    });
    var held = present + late + absent;
    return {
      present: present, late: late, absent: absent, held: held,
      pct: pct(present + late, held)
    };
  }

  function bySubjectAttendance() {
    var map = {};
    state.attendance.forEach(function (r) {
      if (!map[r.subjectId]) map[r.subjectId] = { subjectId: r.subjectId, name: subjectName(r.subjectId), present: 0, late: 0, absent: 0 };
      if (r.status === "absent") map[r.subjectId].absent++;
      else if (r.status === "late") map[r.subjectId].late++;
      else map[r.subjectId].present++;
    });
    return Object.keys(map).map(function (k) {
      var r = map[k];
      r.held = r.present + r.late + r.absent;
      r.pct = pct(r.present + r.late, r.held);
      return r;
    }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  }

  function assignmentsSorted() {
    var rank = { todo: 0, doing: 0, done: 1 };
    return state.assignments.slice().sort(function (a, b) {
      var ra = rank[a.status] === undefined ? 0 : rank[a.status];
      var rb = rank[b.status] === undefined ? 0 : rank[b.status];
      if (ra !== rb) return ra - rb;
      var da = a.due || "9999-12-31", dbb = b.due || "9999-12-31";
      if (da !== dbb) return da < dbb ? -1 : 1;
      return 0;
    });
  }

  function assignmentStats() {
    var open = 0, overdue = 0, dueSoon = 0, done = 0;
    state.assignments.forEach(function (a) {
      if (a.status === "done") { done++; return; }
      open++;
      var d = daysUntil(a.due);
      if (d !== null && d < 0) overdue++;
      else if (d !== null && d <= 3) dueSoon++;
    });
    return { open: open, overdue: overdue, dueSoon: dueSoon, done: done, total: state.assignments.length };
  }

  function nextExam() {
    var up = state.exams.filter(function (e) {
      var d = daysUntil(e.date);
      return d !== null && d >= 0;
    }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    return up[0] || null;
  }

  function todaySlots() {
    var dow = new Date().getDay(); // 0 Sun … 6 Sat
    var idx = dow === 0 || dow === 6 ? -1 : dow - 1;
    if (idx === -1) return [];
    return slotsForDay(idx);
  }

  function slotsForDay(idx) {
    return state.timetable.filter(function (t) { return Number(t.day) === idx; })
      .sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
  }

  function fmtTime(hhmm) {
    var parts = String(hhmm || "").split(":");
    if (parts.length < 2) return hhmm || "";
    var h = Number(parts[0]), m = parts[1];
    if (!isFinite(h)) return hhmm;
    var suffix = h >= 12 ? "pm" : "am";
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ":" + m + " " + suffix;
  }

  /* ---------- theme ---------- */

  function getTheme() {
    try { return global.localStorage.getItem(THEME_KEY) || "system"; } catch (e) { return "system"; }
  }

  function setTheme(mode) {
    try { global.localStorage.setItem(THEME_KEY, mode); } catch (e) {}
    applyTheme(mode);
  }

  function applyTheme(mode) {
    var root = document.documentElement;
    if (mode === "light" || mode === "dark") root.setAttribute("data-theme", mode);
    else root.removeAttribute("data-theme");
  }

  function resolvedTheme() {
    var mode = getTheme();
    if (mode !== "system") return mode;
    return global.matchMedia && global.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  global.Store = {
    DAYS: DAYS,
    GRADES: GRADES,
    state: function () { return state; },
    load: load, save: save, clearAll: clearAll, replaceAll: replaceAll, seedSample: seedSample,
    setProfile: setProfile,
    list: list, get: get, put: put, remove: remove,
    subjectById: subjectById, subjectName: subjectName, ensureSubject: ensureSubject,
    uid: uid, iso: iso, today: today, shift: shift, parseISO: parseISO, daysUntil: daysUntil,
    fmtDate: fmtDate, fmtDateShort: fmtDateShort, fmtTime: fmtTime,
    round: round, pct: pct, fmtPct: fmtPct, gradeFor: gradeFor, toneFor: toneFor,
    examsSorted: examsSorted, overall: overall, bySubjectExams: bySubjectExams,
    trend: trend, examDelta: examDelta,
    attendanceStats: attendanceStats, bySubjectAttendance: bySubjectAttendance,
    assignmentsSorted: assignmentsSorted, assignmentStats: assignmentStats,
    nextExam: nextExam, todaySlots: todaySlots, slotsForDay: slotsForDay,
    getTheme: getTheme, setTheme: setTheme, applyTheme: applyTheme, resolvedTheme: resolvedTheme
  };
})(window);
