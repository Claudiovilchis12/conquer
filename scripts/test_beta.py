"""Click through the intro as different testers and print what each one's deck looks like.
Usage: python3 scripts/test_beta.py dist/conquer-beta.html [shots]"""
import asyncio, sys
from playwright.async_api import async_playwright
FILE = sys.argv[1]
SHOTS = len(sys.argv) > 2
PERSONAS = [
  dict(name="Priya", school="Boston University", year="sophomore", major="Biomedical Engineering", fields=["Medical devices", "Biomechanics & prosthetics"], kw=["neural interfaces"], home="Boston, MA", dist=7, term="summer 2027", coop="open", work=["In person"], extras=["Research lab", "Clinical shadowing"]),
  dict(name="Sam", school="University of Washington", year="freshman", major="Computer Science", fields=["AI & machine learning", "Software engineering"], kw=[], home="Seattle, WA", dist=10, term="any", coop="open", work=["In person", "Hybrid"], extras=["Hackathons"]),
  dict(name="Ana", school="Texas Woman's University", year="junior", major="Nursing", fields=["Hospitals & clinical care", "Children's hospitals"], kw=[], home="Atlanta, GA", dist=12, term="any", coop="open", work=["In person"], extras=["Spanish"]),
  dict(name="Claudio", school="University of Arkansas", year="freshman", major="Mechanical Engineering", fields=["Motorsports", "Automotive & EVs"], kw=[], home="The Woodlands, TX", dist=10, term="any", coop="open", work=["In person"], extras=["Formula SAE / Baja", "German"]),
  dict(name="Lee", school="", year="senior", major="Other STEM", fields=[], kw=["wind energy", "R&D"], home="Denver, CO", dist=19, term="any", coop="open", work=["In person"], extras=[]),
]
async def run(p, P, shot):
    b = await p.chromium.launch()
    pg = await b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, reduced_motion="reduce")
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(FILE); await pg.wait_for_timeout(500)
    snap = lambda n: pg.screenshot(path=f"shots/s-{P['name']}-{n}.png") if shot else asyncio.sleep(0)
    nxt = lambda: pg.click("#obNext")
    await nxt(); await pg.fill("#obFirst", P["name"]); await pg.fill("#obSchool", P["school"]); await nxt()
    await pg.click(f'[data-year="{P["year"]}"]'); await nxt()
    await pg.click(f'[data-major="{P["major"]}"]'); await snap("1major"); await nxt()
    title = await pg.inner_text("#obScreen h1")
    for f in P["fields"]: await pg.click(f'[data-ind="{f}"]')
    for k in P["kw"]: await pg.fill("#kwIn", k); await pg.click("#kwAdd")
    await snap("2fields"); print(P["name"], "| fields question:", title)
    await nxt()
    await pg.fill("#homeIn", P["home"]); await pg.dispatch_event("#homeIn", "input"); await nxt()
    await pg.evaluate(f'(()=>{{const r=document.getElementById("dist");r.value={P["dist"]};r.dispatchEvent(new Event("input"))}})()')
    await nxt(); await pg.click(f'[data-term="{P["term"]}"]'); await nxt()
    await pg.click(f'[data-coop="{P["coop"]}"]'); await nxt()
    for w in P["work"]: await pg.click(f'[data-work="{w}"]')
    await nxt()
    print(P["name"], "| files step button:", await pg.inner_text("#obNext"))
    if P["name"] == "Claudio":
        await pg.set_input_files('input[data-slot="resume"]', "/tmp/test_resume.pdf"); await pg.wait_for_timeout(4000)
        await pg.set_input_files('input[data-slot="portfolio"]', "/tmp/test_portfolio.docx"); await pg.wait_for_timeout(1500)
        print(P["name"], "| status:", await pg.inner_text("#docStatus"))
        print(P["name"], "| stand-outs:", (await pg.inner_text(".standouts")).replace("\n", " / ") if await pg.query_selector(".standouts") else "NONE")
        await snap("docs")
    await nxt(); await snap("3summary"); await nxt(); await pg.wait_for_timeout(500)
    await snap("4explore")
    await pg.click("[data-tab=home]"); await pg.wait_for_timeout(300)
    picks = await pg.evaluate("[...document.querySelectorAll('.pick')].map(r=>r.innerText.replace(/\\n+/g,' | ').slice(0,110))")
    print(P["name"], "| weekly top 5:"); [print("    ", x) for x in picks]
    await snap("5home")
    # Deck order: first 8 cards (title, distance)
    await pg.click("[data-tab=explore]"); await pg.wait_for_timeout(200)
    print(P["name"], "|", await pg.inner_text(".explore-bar span"))
    seen = []
    for _ in range(8):
        c = await pg.query_selector(".swipe-card[data-id]")
        if not c: break
        seen.append((await c.inner_text()).split("\n")[3:6])
        await pg.click("[data-swipe=pass]", force=True); await pg.wait_for_timeout(350)
    for x in seen: print("     deck:", " | ".join(x)[:120])
    await snap("6card")
    for _ in range(8): await pg.click("[data-undo]", force=True); await pg.wait_for_timeout(120)
    # Settings: change distance only, then major
    await pg.click("[data-tab=settings]"); await pg.wait_for_timeout(200); await snap("7settings")
    await pg.click("[data-edit-step=dist]")
    await pg.evaluate('(()=>{const r=document.getElementById("dist");r.value=4;r.dispatchEvent(new Event("input"))})()')
    await pg.click("#obNext"); await pg.wait_for_timeout(300)
    print(P["name"], "| after distance change:", await pg.inner_text("#toast") if await pg.query_selector("#toast") else "")
    await pg.click("[data-edit-step=major]"); await pg.click('[data-major="Data Science / Statistics"]'); await pg.click("#obNext")
    await pg.click('[data-ind="Data science & analytics"]'); await pg.click("#obNext"); await pg.wait_for_timeout(300)
    print(P["name"], "| settings now:", (await pg.inner_text(".set-list")).replace("\n", " / ")[:260])
    await pg.reload(); await pg.wait_for_timeout(500)
    print(P["name"], "| intro skipped after reload:", await pg.evaluate("document.getElementById('onboard').hidden"), "| errors:", errs)
    await b.close()

async def old_profile(p):
    """A tester from the first beta (no year, old industries) should land on the year question."""
    b = await p.chromium.launch(); pg = await b.new_page()
    await pg.goto(FILE)
    await pg.evaluate("""localStorage.setItem('conquer.beta.v1', JSON.stringify({decisions:{},apps:{},history:[],extraJobs:[],profile:{first:'Old',school:'',major:'Electrical / Computer Engineering',home:{label:'Houston, TX',ll:[29.76,-95.37]},maxMiles:150,industries:['Energy'],terms:['any'],coop:'open',workplace:['In person'],extras:[]}}))""")
    await pg.reload(); await pg.wait_for_timeout(500)
    print("Old beta profile resumes at:", await pg.inner_text("#obScreen h1"))
    await b.close()

async def main():
    async with async_playwright() as p:
        for P in PERSONAS: await run(p, P, SHOTS)
        await old_profile(p)
asyncio.run(main())
