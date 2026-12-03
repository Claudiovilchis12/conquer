# Conquer — project notes for Claude

Conquer is a Tinder-style internship app. Swipe through internships ranked for you, save the ones you want, see where to apply and who to message, and track applications.

Owner: Claudio Vilchis. He's a first-year Mechanical Engineering + German student at the University of Arkansas, from The Woodlands, TX, and is on Formula SAE. He is not a professional developer, so explain changes in plain words and show results (screenshots, test output) rather than code.

## Two apps in this repo

| Folder | What it is | Live at |
|---|---|---|
| `/` (root) | Claudio's personal app. Motorsport look; ranking is tuned to him (motorsports > automotive > aerospace…). | GitHub Pages root, and Claude artifact `T7HrPCEpWzdPbGZcnyMgvh` |
| `beta/` | Tester app for anyone in STEM or health. It has an onboarding intro with major-specific fields, keywords and class year, a Settings tab, a file scan for stand-outs, and the Path logo. | https://claudiovilchis12.github.io/conquer/beta/ and Claude artifact `ead37859-22c7-41bd-b0a3-7f8ad5d5fc3e` |

Almost all active work is in `beta/`.

## Stack and constraints

- Plain HTML, CSS and JavaScript, with no framework and no npm build. Each file sets `window.CONQUER_*` globals, and `index.html` loads them in order: geo, jobs, feed_snapshot, lists_snapshot, logos, taxonomy, roles, docs, onboarding, app.
- **Claude artifact host:**
  - The Content Security Policy blocks every remote fetch, remote font and remote image. Anything the artifact needs must be inlined: logos are data URIs, and job data is bundled.
  - Blob downloads don't work there, so files open in the in-app viewer.
  - Data is stored with `claude_use("db")`:
    - `feed/current` is the shared daily feed. Keep each write under 64 KB.
    - `data/users/<id>/state` is each person's private state.
- **GitHub Pages:** normal static hosting. A remote fetch is fine there.
- **pdf.js:** pdf.js 4.10.38 (legacy build) lives in `beta/pdf/`. It loads lazily and only when someone adds a PDF.
- **Uploaded files:** they never leave the device. They are kept in IndexedDB (`conquer-files`).

## Where things are (beta/)

| File | Job |
|---|---|
| `app.js` | Loads the job feed, scores and ranks jobs (`score()`, `deckOrder()`), and runs the deck, Saved, Home tracker, About me, Settings and cloud sync. |
| `taxonomy.js` | 23 majors → the fields for each major, with regular expressions that match whole words. Watch for false matches (for example, "hospital" vs "hospitality", or "engine" vs "engineer"). |
| `roles.js` | Writes "What you'd do" and "Skills they look for" on each card, based on the title. |
| `onboarding.js` / `onboarding.css` | The intro steps. They are reused for editing answers from Settings. |
| `docs.js` | Reads resumes, portfolios and letters (PDF/DOCX/TXT) and pulls out stand-outs (about 90 patterns). |
| `geo.js` | City → coordinates and the miles between them. |
| `feed_snapshot.js` | About 240 hand-collected Indeed/ZipRecruiter jobs (built by `scripts/make_snapshot.py`). |
| `lists_snapshot.js` | About 3,500 jobs from the SimplifyJobs and vanshb03 Summer 2027 lists (built by `scripts/import_lists.py`). **Generated — don't edit by hand.** |
| `apply.js` | Apply for me. It builds the application profile from the intro answers and the contact info read from the resume (`ConquerDocs.contact`), and talks to the extension through `window.postMessage`. |
| `conquer-apply.zip` | The extension download (built by `scripts/build_extension.py`). |

## Apply for me + the Conquer Apply extension (`extension/`)
- **Flow in Saved:**
  1. Pick jobs.
  2. Check your info (prefilled).
  3. Review the "Why this role" answer (`{company}` and `{role}` are filled in per job).
  4. Start.
  5. The "Check each" list shows statuses.
- **The extension:**
  - It's a fork of AutoInternship (MIT).
  - `conquer-link.js` runs only on the Conquer site.
  - The queue opens each application and fills it, then shows a review box with **I submitted it**, **Skip** and **Next**.
  - Statuses flow back to Conquer's tracker.
- **Where it works:** only on GitHub Pages or localhost (not inside the Claude artifact), and only on a computer.
- **Never:** it never submits, never ticks consent boxes, and never fills sensitive IDs. Keep it that way.
- **Test:** `xvfb-run -a python3 tests/test_apply_e2e.py shots` must say ALL PASSED.

### Ranking (score out of 99)

**Base points:**

| Factor | Points |
|---|---|
| Fields and keywords | 35 |
| Major | 20 |
| Distance | 20 |
| Pay | 10 |
| Term / co-op | 5 |
| Freshness | 10 |

**Adjustments:**
- Class year:
  - +10 for a role open to first- and second-years
  - −14 for an upper-year-only role shown to an underclassman
  - +8 for a grad role shown to a grad student
- Up to +6 when the person's files show skills the job wants.
- −15 for a role that's off track.
- −30 for a job outside the person's distance.
- If a title names another discipline, it never counts as a field match.

**Distance and order:**
- For first- and second-years, the deck shows jobs inside their range first, closest and most relevant first.
- A job listed in several cities counts from its nearest city (`alts`).
- Remote jobs count as in range.

## Commands

```bash
python3 scripts/import_lists.py beta/lists_snapshot.js        # refresh the big lists (add --cache /tmp/lists to reuse downloads)
python3 scripts/build_beta.py beta dist/conquer-beta.html    # one-file build for the artifact (publish with beta/pdf/)
cd dist && python3 -m http.server 8765 &                     # serve the build
python3 scripts/test_beta.py http://localhost:8765/conquer-beta.html [shots]   # 5 tester personas (Playwright)
python3 build.py . dist/conquer.html                          # personal app build
python3 scripts/build_extension.py                            # Conquer Apply extension zip (copied to beta/)
xvfb-run -a python3 tests/test_apply_e2e.py shots              # apply flow, end to end
```

Run `scripts/test_beta.py` after any change to ranking or the intro. It should print no `errors: [...]`, and each persona's top 5 should make sense for that person.

## Automation already running

- **GitHub Action `refresh-lists.yml`:** rebuilds `beta/lists_snapshot.js` every day and pushes it. This keeps GitHub Pages current.
- **Claude scheduled tasks (claude.ai):**

| Task | ID | When | What it does |
|---|---|---|---|
| Tester feed refresh | `trig_01NoaAJN1a2b9jm8tKuJiGCN` | 4:23 AM CT | Indeed + ZipRecruiter → db `feed/current`, capped at 300 jobs |
| Personal feed | `trig_014wqpcY3oBZpwmTXuxwGG3s` | 5:47 AM daily | Refreshes Claudio's personal feed |
| Weekly report | `trig_015mEgmteaTbrBHGcPkHKjYg` | weekly | Weekly report |

## Skills in `.claude/skills`

| Skill | What it's for | License |
|---|---|---|
| `apple-design-review` | Apple-style design review of screens | MIT, Peilin Wu |
| `apple-motion` | Motion guidance | MIT, Emil Kowalski |
| `internship-application`, `internship-tracker` | From AutoInternshipClaude: find jobs, tailor the resume, write cover letters, track applications | MIT, Thang Phung |

The internship skills keep personal files in a job-search folder. Use `job-search/`, which is gitignored, and never commit Claudio's resume, profile.json or tracker. The repo is public.

## Rules from Claudio

- **Tell him before connecting anything new**, such as a connector, an outside service, a browser extension or an account. Research it first and explain it, then wait for his yes.
- **Don't rename the app yet.** "Conquer" has trademark conflicts (live CONQUER marks in classes 9, 35 and 41, plus the "Conquer Your Interview" app). This is noted in the project doc. He wants alternative names and logos as a list later, not a change now.
- **Logo = "Path":** a navy `#0E2240` tile, a white C arc, a yellow `#FFC72C` end dot and a small white start dot. Files: `beta/icon.svg` and the PNGs.
- **Keep it simple for testers.** Every step stays skippable, and copy uses plain words.
- **Paid features come later.** Resume advice and the file scan will be the paid tier, so keep that logic separate.
- **Do not auto-submit applications.** Conquer Apply fills; the person always checks and submits.

## Open items

- Design:
  - Barlow doesn't load inside the artifact, so a font decision is needed.
  - Type and radius tokens.
  - Outlined secondary buttons.
  - How "62% match" reads.
  - Rename "Find Out More" → "Saved".
- Research synthesis once testers reply.
- Name and logo alternatives (when he asks).
- Eventually: an autonomous agent that refreshes the feed and coaches each user.
- The list data (SimplifyJobs/vanshb03) has no license file. Credit the lists in the app, and check terms before a paid public launch.
