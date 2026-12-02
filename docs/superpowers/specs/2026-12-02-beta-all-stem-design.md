# Conquer beta: all STEM + health majors, tailored intro (approved Dec 1, 2026)

## Why
Claudio wants to send Conquer to testers in any STEM or health major, anywhere in the US, with the same depth of personalization he gets. No sign-up yet.

## Goals
- Intro questions adapt: the fields question is built from the chosen major; extras are built from the major.
- Any major can type its own keywords (always available; required path for "Other").
- Class year is asked and used in ranking.
- Job list covers every STEM + health major across major US metros (hundreds of postings), refreshed daily.

## Non-goals
- Accounts, backend, autonomous agent (later project).
- Changing Claudio's personal app.

## Anti-goals
- A BME/nursing/CS tester seeing a mechanical/motorsport-heavy deck.

## Approaches
- A (picked): collect a large nationwide list now (Indeed/ZipRecruiter), embed it in the app, and have the daily scheduled task write fresh jobs to the beta's db `feed/current`.
- B (rejected): daily task does all collection; GitHub Pages and signed-out viewers would never see new jobs.

## Design
- Steps: welcome → name/school → year → major (~23 + Other) → fields for that major (6–10 tiles + keyword box) → home → distance → terms → co-op → work setup → extras for that major → summary.
- `taxonomy.js`: majors with groups, title regex, fields (name, blurb, regex) and extras.
- Scoring (100): field/keyword goal 35 (order-weighted), major fit 20, distance 20, pay 10, term/co-op 5, freshness 10, plus class-year adjust (±), −30 outside range.
- Jobs classified client-side by regex, so new feed jobs need no tagging.

## Left to the builder
Exact field lists per major, regexes, search terms, visual tweaks.
