# Scholar

A student dashboard for exam results, attendance, assignments and your weekly timetable.
No build step, no server, no account — one static site that keeps your records in your own browser.

**Live site:** https://zxy38107-beep.github.io/scholar/

## What it does

| Section | What it holds |
| --- | --- |
| **Overview** | Overall average, attendance, open assignments and your next exam, plus a performance trend line and subject averages |
| **Exams** | Every result with its percentage and grade, filterable by subject |
| **Attendance** | Per-subject present / late / absent counts, one-tap marking, and how many classes it takes to reach your target |
| **Assignments** | Deadlines with priority and status, overdue work called out first |
| **Timetable** | Your week, Monday to Friday |
| **Data & settings** | Your name and attendance target, JSON backup export/import, reset |

Grades: A+ 90 and above, A 80, B 70, C 60, D 50, below that F. Averages are weighted by total marks, so a 100-mark paper counts twice a 50-mark one.

## Where the data lives

Everything is saved in this browser's `localStorage`, on the device you use. It never leaves the machine — there is no backend and nothing is uploaded. That also means:

- clearing browser data or using a private window loses it,
- a different browser or phone starts empty.

Use **Data & settings → Export backup** to save a JSON file, and **Import backup** to load it elsewhere.

The site opens with a term of sample records so the dashboard isn't empty. **Clear sample data** in the banner removes them.

## Running it locally

No dependencies. Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Layout

```
index.html              markup and app shell
assets/css/style.css    design tokens, light + dark themes, layout
assets/js/store.js      state, localStorage, derived statistics
assets/js/charts.js     hand-built SVG charts (no chart library)
assets/js/app.js        routing, views, forms
```

Vanilla HTML, CSS and JavaScript — no framework, no bundler. Fonts come from Google Fonts; everything else is local.

## Licence

MIT — see [LICENSE](LICENSE).
