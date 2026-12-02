# Beta all-STEM Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tester build where intro questions adapt to major and year, and the deck covers all STEM + health majors nationwide.
**Architecture:** New `taxonomy.js` (data) drives onboarding steps and scoring; `feed_snapshot.js` regenerated from a nationwide collection; app.js scoring reads taxonomy.
**Tech Stack:** Vanilla JS, Python build/test scripts, Playwright.
**Spec:** docs/superpowers/specs/2026-12-02-beta-all-stem-design.md

## Global Constraints
- No sign-up; data on device (`conquer.beta.v1`), profile schema gains `year`, `fields[]`, `keywords[]` (replacing `industries`).
- Score weights: goal 35, major 20, distance 20, pay 10, term/co-op 5, fresh 10, outside range −30, year ±.

## Review Focus
1. Old saved profile (has `industries`, no `fields`) → reopen intro at the major step, no crash.
2. "Other" major with only typed keywords → ranking still uses keywords.
3. Keyword with regex characters ("C++", "R&D") → escaped, no crash.
4. Freshman → postings requiring seniors/grad students drop below first-year programs.
5. Tester outside the feed's cities → state-center fallback; range count still shown.

### Task 1: Nationwide feed
- [ ] Run searches per major × metros; save rows to `data/raw/*.json`; `scripts/make_snapshot.py` dedupes and writes `feed_snapshot.js` (same row format + `posted` ISO).
- [ ] Verify: ≥400 jobs, ≥10 per major group, ≥15 states.

### Task 2: taxonomy.js + onboarding
- [ ] `window.CONQUER_TAX = { majors:[{name,short,blurb,group,re,fields:[[name,blurb,re]],extras:[[name,blurb]]}], years:[...] }`.
- [ ] Steps: you → year → major → fields(+keyword box) → home → dist → when → coop → work → extras → done. Old profiles without `fields` start at the major step.

### Task 3: scoring
- [ ] `fieldOf(j)`/`goalScore(j)` from profile fields (order-weighted) + escaped keyword regex; `yearAdjust(j)`; fitText and people searches use fields/major.
- [ ] Test: `scripts/test_beta.py` personas BME (Boston), CS freshman (Seattle), Nursing (Houston), ME (The Woodlands), Other+keywords → top-5 relevant and in range.

### Task 4: ship
- [ ] build.py inlines taxonomy.js; publish artifact; push /beta; update daily task.
