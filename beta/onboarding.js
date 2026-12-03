// Intro + setup. ConquerOnboarding.start(profile, jobs, onDone) shows the laps and calls onDone(profile).
window.ConquerOnboarding = (() => {
  const GEO = window.CONQUER_GEO;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = id => document.getElementById(id);
  const STOPS = [10, 15, 20, 30, 40, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, Infinity];

  const TAX = window.CONQUER_TAX;
  const MAJORS = TAX.majors.map(m => [m.name, m.short, m.blurb]);
  const curMajor = () => TAX.major(P.major);
  const TERMS = [["spring 2027", "Spring 2027", "Jan to May"], ["summer 2027", "Summer 2027", "May to August"],
    ["fall 2027", "Fall 2027", "Aug to Dec"], ["any", "Any time", "Show me everything"]];
  const COOP = [["prefer", "Co-ops first", "Alternate work and school semesters"],
    ["open", "Either is fine", "Internships and co-ops mixed"], ["avoid", "Internships only", "Skip co-ops"]];
  const WORK = [["In person", "On site with the team"], ["Hybrid", "Some days at home"], ["Remote", "From anywhere"]];
  const tier = m => m <= 30 ? "Stay local" : m <= 60 ? "Live at home" : m <= 150 ? "Day drive" : m <= 400 ? "Weekend drive" : m <= 1000 ? "Willing to move" : "Anywhere";
  const fmtMiles = m => m === Infinity ? "Any" : m;

  let docBusy = false, docMsg = "";
  let P, FEED, done, cancel, at = 0, SEQ = null, pos = 0, finishNow = () => {}; // SEQ = step indexes when editing a few answers from Settings

  function floatStyle(i) {
    const r = n => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
    return `--dur:${(6 + r(1) * 4).toFixed(1)}s;--delay:${(-r(2) * 6).toFixed(1)}s;--dx:${(r(3) * 10 - 5).toFixed(1)}px;--dy:${(-6 - r(4) * 8).toFixed(1)}px;--rot:${(r(5) * 2.4 - 1.2).toFixed(2)}deg`;
  }
  const tiles = (items, isOn, attr, order) => `<div class="float-field" role="group">${items.map((it, i) => {
    const n = order ? order(it[0]) : 0;
    return `<button type="button" class="tile" style="${floatStyle(i + attr.length)}" data-${attr}="${esc(it[0])}" aria-pressed="${isOn(it[0])}">
      ${n ? `<span class="order" aria-label="Choice ${n}">${n}</span>` : ""}<b>${esc(it[1] || it[0])}</b>${it[2] ? `<small>${esc(it[2])}</small>` : ""}</button>`;
  }).join("")}</div>`;

  const milesTo = loc => { if (!P.home.ll) return null; const c = GEO.coords(loc); return c ? GEO.miles(P.home.ll, c.ll) : null; };
  const inRange = () => FEED.filter(j => { const m = milesTo(j.location); return m != null && m <= P.maxMiles; }).length;

  function radarSVG() {
    const S = 300, c = S / 2, R = 132;
    const view = P.maxMiles === Infinity ? 1600 : Math.max(40, P.maxMiles * 1.5);
    const k = R / view, [lat0, lon0] = P.home.ll, cosL = Math.cos(lat0 * Math.PI / 180);
    const ring = Math.min(R, P.maxMiles * k);
    const byLoc = {}; FEED.forEach(j => { byLoc[j.location] = (byLoc[j.location] || 0) + 1; });
    const dots = Object.entries(byLoc).map(([loc, n]) => {
      const cc = GEO.coords(loc); if (!cc) return "";
      let x = (cc.ll[1] - lon0) * 69 * cosL * k, y = -(cc.ll[0] - lat0) * 69 * k;
      const d = Math.hypot(x, y); if (d > R) { x *= R / d; y *= R / d; }
      const on = GEO.miles(P.home.ll, cc.ll) <= P.maxMiles;
      return `<circle cx="${(c + x).toFixed(1)}" cy="${(c + y).toFixed(1)}" r="${Math.min(9, 3 + n)}" fill="${on ? "var(--pole)" : "var(--track)"}" stroke="${on ? "var(--livery)" : "none"}" stroke-width="1.5"><title>${esc(loc)}: ${n}</title></circle>`;
    }).join("");
    const rings = [0.33, 0.66, 1].map(f => `<circle cx="${c}" cy="${c}" r="${R * f}" fill="none" stroke="var(--line)"/>`).join("");
    return `<svg class="radar" viewBox="0 0 ${S} ${S}" role="img" aria-label="Internships within ${fmtMiles(P.maxMiles)} miles of ${esc(P.home.label)}">
      ${rings}<circle cx="${c}" cy="${c}" r="${ring}" fill="var(--pole)" fill-opacity=".16" stroke="var(--pole)" stroke-width="2.5" stroke-dasharray="7 5"/>
      ${dots}<circle cx="${c}" cy="${c}" r="7" fill="var(--livery)"/><text x="${c}" y="${c - 13}" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="14" fill="var(--livery)">HOME</text></svg>`;
  }

  const STEPS = [
    { key: "welcome", noLap: true, ok: () => true, next: "Set up my deck",
      html: () => `<div class="welcome">
        <h1>Find the internship that gets you where you're going.</h1>
        <p class="lede2">Conquer ranks real internships for you, then helps you apply and reach the right people.</p>
        <ul class="how">
          <li><span class="ic" style="background:var(--pole)">1</span><span><b>Answer 11 quick questions</b><span>About two minutes. No account, no email.</span></span></li>
          <li><span class="ic" style="background:var(--green-bg);color:var(--green)">✓</span><span><b>Swipe right on ones you like</b><span>Left to pass. Each card shows how well it matches you.</span></span></li>
          <li><span class="ic" style="background:#DCE7FF;color:#1D4ED8">★</span><span><b>Get your top picks every week</b><span>Plus where to apply and who to message.</span></span></li>
        </ul>
        <p class="beta-note">Beta test. Your answers stay on this device.</p>
        ${window.ConquerTransfer ? `<details class="ob-import"><summary>Already set up in another Conquer? Bring it over</summary>
          <p>In that Conquer, open <b>Settings → Move to another device</b> and press <b>Copy my setup</b>. Then paste it here.</p>
          <label for="obImportCode" class="sr-only">Your setup code</label><textarea id="obImportCode" rows="3" placeholder="Paste your setup code"></textarea>
          <button type="button" class="ob-btn go" id="obImportGo">Bring it over</button><p class="ob-import-msg" id="obImportMsg" role="status"></p></details>` : ""}</div>`,
      wire: () => {
        const go = $("obImportGo"); if (!go) return;
        go.addEventListener("click", () => {
          const r = window.ConquerTransfer.read($("obImportCode").value);
          if (!r.ok) { $("obImportMsg").textContent = r.error; return; }
          finishNow(r.profile);
        });
      } },
    { key: "you", title: "First, who are you?", sub: "Used to write your outreach messages and to find alumni.",
      ok: () => P.first.trim().length > 0,
      html: () => `<div class="stage">
        <div class="ob-field"><label for="obFirst">First name</label><input id="obFirst" autocomplete="given-name" value="${esc(P.first)}" placeholder="e.g. Jordan"></div>
        <div class="ob-field"><label for="obSchool">School (optional)</label><input id="obSchool" autocomplete="organization" value="${esc(P.school)}" placeholder="e.g. University of Arkansas"></div></div>`,
      wire: () => {
        $("obFirst").addEventListener("input", e => { P.first = e.target.value; sync(); });
        $("obSchool").addEventListener("input", e => { P.school = e.target.value; });
      } },
    { key: "year", title: "What year are you in?", sub: "First- and second-years see programs built for them first.",
      ok: () => !!P.year,
      html: () => `<div class="stage">${tiles(TAX.years, v => P.year === v, "year")}</div>` },
    { key: "major", title: "What are you studying?", sub: "Pick the closest one. The next questions are built from it.",
      ok: () => !!P.major,
      html: () => `<div class="stage">${TAX.groups.map(g => {
        const items = TAX.majors.filter(m => m.group === g).map(m => [m.name, m.short, m.blurb]);
        return items.length ? `<h2 class="grp">${esc(g)}</h2><div class="compact">${tiles(items, v => P.major === v, "major")}</div>` : "";
      }).join("")}</div>` },
    { key: "home", title: "Where's home base?", sub: "Type your city. Conquer measures every internship from here.",
      ok: () => !!P.home.ll,
      html: () => `<div class="stage"><div class="ob-field"><label for="homeIn">Home city</label>
        <input id="homeIn" list="obCities" autocomplete="address-level2" value="${esc(P.home.label)}" placeholder="e.g. Houston, TX">
        <div class="found" id="found"></div></div>
        ${tiles([["Houston, TX"], ["Dallas, TX"], ["Austin, TX"], ["Fayetteville, AR"]], v => v === P.home.label, "city")}
        <p class="hint">Tap a city or type your own as City, ST.</p></div>`,
      wire: () => {
        const inp = $("homeIn"), f = $("found");
        const check = () => {
          const v = inp.value.trim(), c = GEO.coords(v.replace(/\s*\d{5}$/, "").split(",").slice(-2).join(","));
          if (c && c.exact) { P.home = { label: v, ll: c.ll }; f.textContent = `Found ${v}`; f.className = "found"; }
          else if (c) { P.home = { label: v, ll: c.ll }; f.textContent = "Using the middle of that state. Add a nearby big city for exact distances."; f.className = "found miss"; }
          else { P.home = { label: v, ll: null }; f.textContent = v ? "Add the city and state, like “Spring, TX”." : ""; f.className = "found miss"; }
          document.querySelectorAll("[data-city]").forEach(b => b.setAttribute("aria-pressed", b.dataset.city === P.home.label));
          sync();
        };
        inp.addEventListener("input", check); check();
      } },
    { key: "dist", title: "How far from home will you go?", sub: "Slide the car. Yellow dots are internships in today's feed you'd reach.",
      ok: () => true,
      html: () => `<div class="stage"><div class="radar-wrap" id="radar">${radarSVG()}</div>
        <div class="readout"><div class="miles" id="miles"></div><div class="tier" id="tier"></div><div class="count" id="count"></div></div>
        <div class="track"><input id="dist" type="range" min="0" max="${STOPS.length - 1}" step="1" value="${Math.max(0, STOPS.indexOf(P.maxMiles))}" aria-label="Maximum distance from home">
          <div class="ticks">${[[0, "10 mi"], [6, "60"], [10, "150"], [14, "400"], [STOPS.length - 1, "Any"]].map(([i, t]) => `<span style="left:calc(20px + (100% - 40px) * ${i / (STOPS.length - 1)})">${t}</span>`).join("")}</div></div></div>`,
      wire: () => {
        const r = $("dist");
        const upd = () => {
          P.maxMiles = STOPS[+r.value];
          $("miles").innerHTML = `${fmtMiles(P.maxMiles)}<span>mi</span>`; $("tier").textContent = tier(P.maxMiles);
          $("count").textContent = `${inRange()} of ${FEED.length} internships in today's feed are in range`;
          r.setAttribute("aria-valuetext", `${fmtMiles(P.maxMiles)} miles, ${tier(P.maxMiles)}`);
          $("radar").innerHTML = radarSVG();
        };
        r.addEventListener("input", upd); upd();
      } },
    { key: "ind", title: () => curMajor() && curMajor().fields.length ? `Which ${curMajor().short} fields pull you in?` : "What do you want to work on?",
      sub: () => curMajor() && curMajor().fields.length ? "Pick in order of interest. Your first pick counts most. Add your own keywords too." : "Type a few keywords, like “wind energy” or “neural interfaces”. Conquer ranks postings that mention them first.",
      ok: () => P.fields.length > 0 || P.keywords.length > 0,
      html: () => {
        const m = curMajor(), fs = m ? m.fields : [];
        return `<div class="stage">${fs.length ? tiles(fs.map(f => [f.name, f.name, f.blurb]), v => P.fields.includes(v), "ind", v => P.fields.indexOf(v) + 1) : ""}
        <div class="ob-field kw"><label for="kwIn">${fs.length ? "Something more specific? (optional)" : "Your keywords"}</label>
          <div class="kw-row"><input id="kwIn" placeholder="e.g. ${esc(m && m.name === "Biomedical Engineering" ? "neural interfaces" : m && m.group === "Health" ? "pediatrics" : "wind energy")}" maxlength="40"><button type="button" class="ob-btn add" id="kwAdd">Add</button></div>
          <div class="kw-chips">${P.keywords.map(k => `<button type="button" class="chip" data-kw="${esc(k)}" aria-label="Remove ${esc(k)}">${esc(k)} ×</button>`).join("")}</div></div></div>`;
      },
      wire: () => {
        const inp = $("kwIn"), add = () => {
          const v = inp.value.trim().replace(/\s+/g, " ");
          if (v && !P.keywords.some(k => k.toLowerCase() === v.toLowerCase()) && P.keywords.length < 8) P.keywords.push(v);
          show(); const n = $("kwIn"); if (n) n.focus();
        };
        $("kwAdd").onclick = add;
        inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); add(); } });
      } },
    { key: "when", title: "When do you want to work?", sub: "Pick every term that works.",
      ok: () => P.terms.length > 0,
      html: () => `<div class="stage">${tiles(TERMS, v => P.terms.includes(v), "term")}</div>` },
    { key: "coop", title: "Internships or co-ops?", sub: "A co-op swaps a school semester for full-time work, often more than once.",
      ok: () => !!P.coop,
      html: () => `<div class="stage">${tiles(COOP, v => P.coop === v, "coop")}</div>` },
    { key: "work", title: "Where do you want to work?", sub: "In person is usually best for a first internship.",
      ok: () => P.workplace.length > 0,
      html: () => `<div class="stage">${tiles(WORK.map(([n, d]) => [n, n, d]), v => P.workplace.includes(v), "work")}</div>` },
    { key: "docs", title: "Add your resume (optional)",
      sub: "Conquer reads your files right here on your phone and pulls out what could stand out, like teams, tools, certifications and languages. Nothing gets uploaded. Skip it if you don't have one yet.",
      next: () => P.docs.length ? "Next" : "Skip for now",
      ok: () => !docBusy,
      html: () => {
        const D = window.ConquerDocs;
        const hl = P.highlights || [];
        const groups = Object.keys(D.KIND_NAMES).map(k => [D.KIND_NAMES[k], hl.filter(h => h.kind === k)]).filter(g => g[1].length);
        return `<div class="stage docs">
          ${D.SLOTS.map(([slot, label, hint]) => {
            const mine = P.docs.filter(d => d.slot === slot);
            return `<div class="doc-slot"><div class="doc-head"><div><b>${esc(label)}</b><small>${esc(hint)}</small></div>
              <label class="ob-btn add doc-add">${mine.length && slot === "resume" ? "Replace" : "Add file"}<input type="file" accept=".pdf,.docx,.txt,.md,application/pdf" data-slot="${slot}" ${slot === "letters" || slot === "other" ? "multiple" : ""} hidden></label></div>
              ${mine.map(d => `<div class="doc-file"><span>${esc(d.name)}</span><small>${d.found.length ? `${d.found.length} found` : "Nothing new found"}</small><button type="button" class="chip" data-rmdoc="${esc(d.id)}" aria-label="Remove ${esc(d.name)}">×</button></div>`).join("")}</div>`;
          }).join("")}
          <p class="doc-status" id="docStatus" aria-live="polite">${esc(docMsg)}</p>
          ${groups.length ? `<div class="standouts"><h2 class="grp">What stands out</h2>${groups.map(([name, list]) => `<div class="so-row"><small>${esc(name)}</small><div class="kw-chips">${list.map(h => `<span class="chip on">${esc(h.label)}</span>`).join("")}</div></div>`).join("")}</div>` : ""}
          <p class="hint">PDF, Word (.docx) or text files. Personal feedback on your resume is coming later with Conquer Pro.</p></div>`;
      },
      wire: () => {
        document.querySelectorAll('#onboard input[type=file][data-slot]').forEach(inp => inp.addEventListener("change", async () => {
          const files = [...inp.files]; if (!files.length) return;
          docBusy = true; docMsg = `Reading ${files.length > 1 ? `${files.length} files` : files[0].name}…`; show();
          for (const f of files) {
            try {
              const text = await window.ConquerDocs.read(f);
              const found = window.ConquerDocs.scan(text);
              if (inp.dataset.slot === "resume") { P.docs.filter(d => d.slot === "resume" && d.local).forEach(d => window.ConquerDocs.drop(d.id)); P.docs = P.docs.filter(d => d.slot !== "resume"); }
              const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
              const kept = await window.ConquerDocs.keep(id, f);
              P.docs.push({ id, slot: inp.dataset.slot, name: f.name, size: f.size, type: f.type, addedAt: new Date().toISOString(), found, local: kept, ...(inp.dataset.slot === "resume" ? { info: window.ConquerDocs.contact(text, P.first) } : {}) });
              docMsg = found.length ? `Found ${found.length} things in ${f.name}.` : `Read ${f.name}, but didn't spot anything new. That's okay.`;
            } catch (err) {
              docMsg = /read PDF|15 MB/.test(err.message) ? err.message : `Couldn't read ${f.name}. Try saving it as a PDF.`;
            }
          }
          P.highlights = window.ConquerDocs.merge(P.docs.map(d => d.found));
          docBusy = false; show();
        }));
      } },
    { key: "done", title: "Your setup", sub: "Conquer ranks every internship with this. Change any answer from the Settings tab.",
      ok: () => true, next: "Start swiping",
      html: () => `<div class="stage"><dl class="ob-sheet">
        <dt>You</dt><dd>${esc(P.first)}${P.school ? `, ${esc(P.school)}` : ""}</dd>
        <dt>Year</dt><dd>${esc((TAX.years.find(y => y[0] === P.year) || [, ""])[1])}</dd>
        <dt>Studying</dt><dd>${esc(P.major)}</dd>
        <dt>Home</dt><dd>${esc(P.home.label)}</dd>
        <dt>Distance</dt><dd>${P.maxMiles === Infinity ? "Anywhere" : `Up to ${P.maxMiles} miles`} (${esc(tier(P.maxMiles))})</dd>
        <dt>Fields</dt><dd>${esc([...P.fields, ...P.keywords.map(k => `“${k}”`)].join(", "))}</dd>
        <dt>When</dt><dd>${esc(P.terms.map(t => (TERMS.find(x => x[0] === t) || [, t])[1]).join(", "))}</dd>
        <dt>Co-ops</dt><dd>${esc((COOP.find(x => x[0] === P.coop) || [, ""])[1])}</dd>
        <dt>Work</dt><dd>${esc(P.workplace.join(", "))}</dd>
        <dt>Files</dt><dd>${P.docs.length ? esc(P.docs.map(d => d.name).join(", ")) : "None yet. Add them any time from Home"}</dd>
        ${(P.highlights || []).length ? `<dt>Stands out</dt><dd>${esc(P.highlights.map(h => h.label).join(", "))}</dd>` : ""}</dl>
        <p class="hint">${inRange()} of ${FEED.length} internships in today's feed are inside your distance.</p></div>` }
  ];
  const ORDER = ["welcome", "you", "year", "major", "ind", "home", "dist", "when", "coop", "work", "docs", "done"];
  STEPS.splice(STEPS.findIndex(x => x.key === "extras"), STEPS.some(x => x.key === "extras") ? 1 : 0);
  STEPS.sort((x, y) => ORDER.indexOf(x.key) - ORDER.indexOf(y.key));
  const laps = STEPS.filter(s => !s.noLap).length;

  function sync() {
    const s = STEPS[at];
    $("obNext").disabled = !s.ok();
    const nx = typeof s.next === "function" ? s.next() : s.next;
    $("obNext").textContent = SEQ ? (pos === SEQ.length - 1 ? "Save" : "Next") : (nx || "Next");
    $("obBack").textContent = SEQ && pos === 0 ? "Cancel" : "Back";
    $("obBack").hidden = !SEQ && at === 0;
  }
  function show() {
    const s = STEPS[at];
    const lapNo = STEPS.slice(0, at + 1).filter(x => !x.noLap).length;
    $("obLap").textContent = SEQ ? (SEQ.length > 1 ? `Editing ${pos + 1} / ${SEQ.length}` : "Editing") : s.noLap ? "Beta" : `Lap ${lapNo} / ${laps}`;
    const lapSteps = STEPS.filter(x => !x.noLap);
    $("obLights").innerHTML = SEQ ? "" : lapSteps.map((x, i) => `<i class="${i < lapNo - 1 ? "done" : i === lapNo - 1 && !s.noLap ? "on" : ""}"></i>`).join("");
    const el = $("obScreen"); el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
    const val = x => typeof x === "function" ? x() : x;
    el.innerHTML = (s.title ? `<div class="q"><h1>${esc(val(s.title))}</h1><p>${esc(val(s.sub))}</p></div>` : "") + s.html();
    if (s.wire) s.wire();
    sync();
    $("onboard").scrollTop = 0;
  }
  const toggle = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];

  function onClick(e) {
    const t = e.target.closest("#onboard .tile, #onboard .chip"); if (!t) return;
    const d = t.dataset;
    if (d.city) { $("homeIn").value = d.city; $("homeIn").dispatchEvent(new Event("input")); return; }
    if (d.rmdoc) { window.ConquerDocs.drop(d.rmdoc); P.docs = P.docs.filter(x => x.id !== d.rmdoc); P.highlights = window.ConquerDocs.merge(P.docs.map(x => x.found)); docMsg = ""; show(); return; }
    if (d.kw != null) { P.keywords = P.keywords.filter(k => k !== d.kw); show(); return; }
    if (d.year) P.year = d.year;
    if (d.major && d.major !== P.major) {
      P.major = d.major;
      const m = curMajor(), names = m ? m.fields.map(f => f.name) : [], ex = TAX.extrasFor(P.major).map(x => x[0]);
      P.fields = P.fields.filter(f => names.includes(f));
      P.extras = P.extras.filter(x => ex.includes(x));
    }
    if (d.ind) P.fields = toggle(P.fields, d.ind);
    if (d.term) P.terms = d.term === "any" ? (P.terms.includes("any") ? [] : ["any"]) : toggle(P.terms.filter(x => x !== "any"), d.term);
    if (d.coop) P.coop = d.coop;
    if (d.work) P.workplace = toggle(P.workplace, d.work);
    if (d.extra) P.extras = toggle(P.extras, d.extra);
    show();
  }

  // opts.keys: only show these questions (from Settings), ending with Save; opts.onCancel runs on Cancel.
  function start(profile, jobs, onDone, opts = {}) {
    P = JSON.parse(JSON.stringify(profile || {}));
    P = Object.assign({ first: "", school: "", year: "", major: "", fields: [], keywords: [], home: { label: "", ll: null }, maxMiles: 150, terms: [], coop: "", workplace: [], extras: [], docs: [], highlights: [] }, P);
    if (P.major && !TAX.major(P.major)) P.major = "";
    else if (P.major) P.major = TAX.major(P.major).name; // old combined majors map to the new list
    delete P.industries;
    if (P.maxMiles == null) P.maxMiles = Infinity;
    FEED = jobs; done = onDone; cancel = opts.onCancel || null;
    SEQ = opts.keys ? opts.keys.map(k => STEPS.findIndex(x => x.key === k)).filter(i => i >= 0) : null; pos = 0;
    // Returning users skip the welcome screen; people from the first beta (no year/fields yet) resume where the new questions start.
    at = SEQ ? SEQ[0] : !(profile && profile.first) ? 0 : !P.year ? STEPS.findIndex(x => x.key === "year") : !(P.fields.length || P.keywords.length) ? STEPS.findIndex(x => x.key === "ind") : 1;
    const root = $("onboard");
    root.hidden = false;
    const shell = [...document.body.children].filter(el => el !== root && !/^(SCRIPT|DATALIST)$/.test(el.tagName));
    shell.forEach(el => { el.inert = true; el.setAttribute("aria-hidden", "true"); });
    const release = () => shell.forEach(el => { el.inert = false; el.removeAttribute("aria-hidden"); });
    root.innerHTML = `<div class="ob">
      <header class="board"><svg class="mark" viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" rx="27" fill="#0E2240"/><path d="M84 38 A32 32 0 1 0 84 82" fill="none" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round"/><circle cx="84" cy="82" r="13.3" fill="#FFC72C"/><circle cx="84" cy="38" r="5.9" fill="#FFFFFF"/></svg><span class="brand">Conquer</span>
        <span class="lights" id="obLights" aria-hidden="true"></span><span class="lap" id="obLap"></span></header>
      <main class="screen" id="obScreen" aria-live="polite"></main>
      <nav class="controls"><button class="ob-btn back" id="obBack" type="button">Back</button><button class="ob-btn go" id="obNext" type="button">Next</button></nav>
      <datalist id="obCities">${GEO.cities.map(c => `<option value="${esc(c)}">`).join("")}</datalist></div>`;
    root.onclick = onClick;
    const close = () => { root.hidden = true; root.innerHTML = ""; release(); };
    finishNow = prof => { close(); done(prof); };
    $("obBack").onclick = () => {
      if (SEQ) { if (pos > 0) { at = SEQ[--pos]; show(); } else { close(); if (cancel) cancel(); } return; }
      if (at > 0) { at--; show(); }
    };
    $("obNext").onclick = () => {
      if (SEQ ? pos < SEQ.length - 1 : at < STEPS.length - 1) { if (SEQ) at = SEQ[++pos]; else at++; show(); return; }
      root.hidden = true; root.innerHTML = ""; release();
      done(Object.assign({}, P, { maxMiles: P.maxMiles === Infinity ? null : P.maxMiles, savedAt: new Date().toISOString() }));
    };
    show();
  }
  return { start, MAJORS, tier };
})();
