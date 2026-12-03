#!/usr/bin/env python3
"""End-to-end test of Apply for me with the Conquer Apply extension loaded in Chromium.

Serves beta/ on :8770 (Conquer) and tests/fixtures on :8771 (a mock application form), loads the test
build of the extension (localhost allowed), saves two internships, runs Apply for me and checks that:
  - the extension receives the info and resume from Conquer,
  - each application opens and is filled from that info, tailored to its company,
  - nothing is submitted, sensitive/consent boxes are left alone,
  - "I submitted it" in the page's Conquer box comes back to Conquer's list and tracker.

Run: xvfb-run -a python3 tests/test_apply_e2e.py [shots_dir]
"""
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
EXT = ROOT / "dist" / "conquer-apply-test"
subprocess.run([sys.executable, str(ROOT / "scripts/build_extension.py"), "--test"], check=True, capture_output=True)

servers = [subprocess.Popen([sys.executable, "-m", "http.server", port], cwd=cwd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
           for port, cwd in (("8770", ROOT / "beta"), ("8771", ROOT / "tests" / "fixtures"))]
time.sleep(1)

RESUME_TEXT = """Claudio Vilchis
Fayetteville, AR | (832) 555-0142 | claudio.test@example.com | linkedin.com/in/claudio-test
University of Arkansas, Bachelor of Science in Mechanical Engineering Expected: May 2031 GPA: 4.0
Formula SAE Suspension/ Brakes Team. SolidWorks, MATLAB."""

JOBS = [
    {"id": "t1", "title": "Mechanical Engineering Intern", "company": "Acme Robotics", "location": "Houston, TX",
     "url": "http://localhost:8771/mock-application.html?job=1", "pay": "$24/hr", "term": "Summer 2027", "source": "Company site",
     "posted": "Dec 1, 2026", "days": 1, "summary": "Design and test robot parts", "industry": ""},
    {"id": "t2", "title": "Vehicle Dynamics Intern", "company": "Beta Motors", "location": "Austin, TX",
     "url": "http://localhost:8771/mock-application.html?job=2", "pay": "", "term": "Summer 2027", "source": "Company site",
     "posted": "Dec 1, 2026", "days": 1, "summary": "Suspension testing", "industry": ""},
]
STATE = {
    "decisions": {"t1": "like", "t2": "like"}, "apps": {}, "history": [], "extraJobs": JOBS, "lastSearch": 0, "sort": "match", "picks": None,
    "profile": {"first": "Claudio", "school": "University of Arkansas", "year": "freshman", "major": "Mechanical Engineering",
                "fields": ["Automotive & EVs"], "keywords": [], "home": {"label": "The Woodlands, TX", "ll": [30.17, -95.5]}, "maxMiles": 400,
                "terms": ["summer 2027"], "coop": "", "workplace": ["On site"], "extras": [], "docs": [], "highlights": [
                    {"label": "Formula SAE", "kind": "team"}, {"label": "SolidWorks", "kind": "tool"}, {"label": "MATLAB", "kind": "tool"}]},
}

fails = []
def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""))
    if not ok:
        fails.append(name)

try:
    with sync_playwright() as p, tempfile.TemporaryDirectory() as prof:
        ctx = p.chromium.launch_persistent_context(prof, headless=False, viewport={"width": 1100, "height": 900},
                                                   args=[f"--disable-extensions-except={EXT}", f"--load-extension={EXT}"])
        errors = []
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://localhost:8770/index.html")
        page.evaluate("s => localStorage.setItem('conquer.beta.v1', s)", json.dumps(STATE))
        # A resume kept on this device, the way the intro's file step keeps it.
        page.evaluate("""async (text) => {
          const f = new File(["%PDF-1.4 test resume"], "Claudio_Resume.pdf", { type: "application/pdf" });
          await window.ConquerDocs.keep("r1", f);
          const s = JSON.parse(localStorage.getItem("conquer.beta.v1"));
          s.profile.docs = [{ id: "r1", slot: "resume", name: "Claudio_Resume.pdf", type: "application/pdf", local: true, found: [], info: window.ConquerDocs.contact(text, "Claudio") }];
          localStorage.setItem("conquer.beta.v1", JSON.stringify(s));
        }""", RESUME_TEXT)
        page.reload()
        page.wait_for_timeout(1200)
        check("extension answers Conquer", page.evaluate("window.ConquerApply.detect().then(e => !!e)"))

        page.click("[data-go=more]") if page.locator("[data-go=more]").count() else page.click("#tabbar [data-tab=more], [data-tab=more]")
        page.wait_for_timeout(300)
        page.click("[data-apply=pick]")
        page.click("[data-appick=t1]"); page.click("[data-appick=t2]")
        if SHOTS: page.screenshot(path=str(SHOTS / "a1-pick.png"))
        page.click("[data-apply=info]")
        vals = page.evaluate("Object.fromEntries([...document.querySelectorAll('[data-apinfo]')].map(i => [i.dataset.apinfo, i.value]))")
        check("info read from resume", vals.get("email") == "claudio.test@example.com" and vals.get("lastName") == "Vilchis" and vals.get("graduation") == "May 2031", str(vals))
        page.click("[data-apyn='workAuthorized:yes']"); page.click("[data-apyn='needsSponsorship:no']")
        check("nothing missing after yes/no", page.locator(".note.warn").count() == 0)
        if SHOTS: page.screenshot(path=str(SHOTS / "a2-info.png"), full_page=True)
        page.click("[data-apply=answers]")
        if SHOTS: page.screenshot(path=str(SHOTS / "a3-answers.png"))
        page.click("[data-apply=go]")
        page.wait_for_selector("text=Ready to apply to 2", timeout=4000)
        if SHOTS: page.screenshot(path=str(SHOTS / "a4-go.png"))

        with ctx.expect_page() as first:
            page.click("[data-apply=start]")
        a1 = first.value
        a1.wait_for_load_state()
        a1.wait_for_selector("[data-conquer-panel]", state="attached", timeout=10000)
        a1.wait_for_timeout(500)
        got = a1.evaluate("""() => ({ first: first_name.value, last: last_name.value, email: email.value, phone: phone.value,
          linkedin: linkedin.value, school: school.value, auth: auth.value, spons: spons.value, why: why.value, hear: hear.value,
          resume: resume.files.length ? resume.files[0].name : '', consent: consent.checked, submitted: document.body.dataset.submitted || '' })""")
        check("name and contact filled", got["first"] == "Claudio" and got["last"] == "Vilchis" and got["email"] == "claudio.test@example.com" and "555-0142" in got["phone"], str(got))
        check("yes/no questions filled", got["auth"] == "Yes" and got["spons"] == "No", f"{got['auth']}/{got['spons']}")
        check("resume attached", got["resume"] == "Claudio_Resume.pdf", got["resume"])
        check("why answer tailored to company", "Acme Robotics" in got["why"] and "Mechanical Engineering Intern" in got["why"], got["why"][:120])
        check("consent box left for the person", got["consent"] is False)
        check("not submitted", got["submitted"] == "")
        if SHOTS: a1.screenshot(path=str(SHOTS / "a5-filled.png"), full_page=True)

        a1.locator("[data-conquer-panel] >> text=I submitted it").click()
        a1.wait_for_timeout(600)
        with ctx.expect_page() as second:
            a1.locator("[data-conquer-panel] >> text=Next application").click()
        a2 = second.value
        a2.wait_for_selector("[data-conquer-panel]", state="attached", timeout=10000)
        a2.wait_for_timeout(500)
        why2 = a2.evaluate("why.value")
        check("second application tailored to its company", "Beta Motors" in why2 and "Acme" not in why2, why2[:100])

        page.bring_to_front()
        page.wait_for_timeout(800)
        page.evaluate("document.querySelector('[data-apply=check]') || null")
        st = page.evaluate("JSON.parse(localStorage.getItem('conquer.beta.v1')).apps")
        check("tracker: first submitted, second in progress", (st.get("t1") or {}).get("status") == "submitted" and (st.get("t2") or {}).get("status") == "inprogress", json.dumps(st)[:200])
        if not page.locator("#sheet.open .q-row").count():
            page.evaluate("document.querySelector('#sheet').classList.remove('open')")
            page.click("[data-apply=check]")
        page.wait_for_timeout(300)
        txt = page.inner_text("#sheetBody")
        check("check list shows statuses", "Submitted" in txt and "Filled. Check it and submit" in txt, txt[:200])
        if SHOTS: page.screenshot(path=str(SHOTS / "a6-check.png"))
        check("no page errors", not errors, "; ".join(errors)[:300])
        ctx.close()
finally:
    for s in servers:
        s.terminate()

print("\n" + ("ALL PASSED" if not fails else f"{len(fails)} FAILED: " + ", ".join(fails)))
sys.exit(1 if fails else 0)
