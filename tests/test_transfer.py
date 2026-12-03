#!/usr/bin/env python3
"""Setup transfer: copy a setup code in one Conquer, paste it on the first screen of a fresh one."""
import json, sys
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/conquer-beta.html"
STATE = {"decisions": {}, "apps": {}, "history": [], "extraJobs": [], "lastSearch": 0, "sort": "match", "picks": None,
         "profile": {"first": "Claudio", "school": "University of Arkansas", "year": "freshman", "major": "Mechanical Engineering",
                     "fields": ["Automotive & EVs"], "keywords": [], "home": {"label": "The Woodlands, TX", "ll": [30.17, -95.5]}, "maxMiles": 400,
                     "terms": ["summer 2027"], "coop": "", "workplace": [], "extras": [], "docs": [], "highlights": [], "apply": {"email": "c@example.com", "workAuthorized": "yes"}}}
fails = []
with sync_playwright() as p:
    b = p.chromium.launch()
    a = b.new_page(); a.goto(URL)
    a.evaluate("s => localStorage.setItem('conquer.beta.v1', s)", json.dumps(STATE)); a.reload(); a.wait_for_timeout(800)
    a.evaluate("""() => { const s = JSON.parse(localStorage.getItem('conquer.beta.v1'));
      window.CONQUER_LISTS.slice(0, 3).forEach(r => s.decisions[r[0]] = 'like'); s.decisions[window.CONQUER_LISTS[5][0]] = 'pass';
      localStorage.setItem('conquer.beta.v1', JSON.stringify(s)); }""")
    a.reload(); a.wait_for_timeout(600)
    code = a.evaluate("window.ConquerTransfer.code()")
    liked = a.evaluate("Object.values(JSON.parse(localStorage.getItem('conquer.beta.v1')).decisions).filter(v => v === 'like').length")
    c2 = b.new_context(); f = c2.new_page(); errs = []; f.on("pageerror", lambda e: errs.append(str(e)))
    f.goto(URL); f.wait_for_selector("#obScreen")
    f.click(".ob-import summary"); f.fill("#obImportCode", "garbage"); f.click("#obImportGo")
    msg = f.inner_text("#obImportMsg")
    f.fill("#obImportCode", code); f.click("#obImportGo"); f.wait_for_timeout(800)
    st = f.evaluate("JSON.parse(localStorage.getItem('conquer.beta.v1'))")
    got = sum(1 for v in st["decisions"].values() if v == "like")
    ok = [("bad code explained", "isn't a Conquer setup code" in msg, msg),
          ("profile moved", st["profile"]["first"] == "Claudio" and st["profile"].get("apply", {}).get("email") == "c@example.com", ""),
          ("saved jobs moved", got == liked and liked >= 3, f"{got}/{liked}"),
          ("intro closed", f.locator("#onboard[hidden]").count() == 1, ""), ("no errors", not errs, "; ".join(errs))]
    for n, v, d in ok:
        print(("PASS " if v else "FAIL ") + n + (f"  ({d})" if d else "")); fails += [] if v else [n]
    b.close()
print("ALL PASSED" if not fails else "FAILED"); sys.exit(1 if fails else 0)
