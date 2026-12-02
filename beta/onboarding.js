// Intro + setup. ConquerOnboarding.start(profile, jobs, onDone) shows the laps and calls onDone(profile).
window.ConquerOnboarding = (() => {
  const GEO = window.CONQUER_GEO;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = id => document.getElementById(id);
  const STOPS = [10, 15, 20, 30, 40, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, Infinity];

  const MAJORS = [
    ["Mechanical Engineering", "Mechanical", "Design, CAD, machines"], ["Electrical / Computer Engineering", "Electrical / Computer", "Circuits, power, hardware"],
    ["Civil / Structural Engineering", "Civil / Structural", "Buildings, bridges, sites"], ["Industrial / Manufacturing Engineering", "Industrial", "Plants, processes, quality"],
    ["Aerospace Engineering", "Aerospace", "Aircraft, space, propulsion"], ["Chemical Engineering", "Chemical", "Processes, materials, energy"],
    ["Computer Science", "Computer Science", "Software, data, AI"], ["Business / Other", "Business / Other", "Operations, supply chain, sales"]
  ];
  const INDUSTRIES = [
    ["Motorsports", "Race teams, engine shops, tracks"], ["Automotive & Mobility", "Carmakers and suppliers"],
    ["Aerospace & Defense", "Aircraft, space, defense"], ["Energy", "Oil, gas, power, renewables"],
    ["Robotics & Electronics", "Robots, chips, hardware"], ["Manufacturing & Materials", "Plants, tools, materials"],
    ["Construction & Infrastructure", "Buildings, HVAC, civil"]
  ];
  const TERMS = [["spring 2027", "Spring 2027", "Jan to May"], ["summer 2027", "Summer 2027", "May to August"],
    ["fall 2027", "Fall 2027", "Aug to Dec"], ["any", "Any time", "Show me everything"]];
  const COOP = [["prefer", "Co-ops first", "Alternate work and school semesters"],
    ["open", "Either is fine", "Internships and co-ops mixed"], ["avoid", "Internships only", "Skip co-ops"]];
  const WORK = [["In person", "On site with the team"], ["Hybrid", "Some days at home"], ["Remote", "From anywhere"]];
  const EXTRAS = [
    ["Formula SAE / Baja", "Student race car team"], ["Robotics club", "Competitions, builds"], ["Research lab", "Undergrad research"],
    ["CAD (SolidWorks etc.)", "3D modeling"], ["Coding (Python etc.)", "Scripts, data"], ["Hands-on job", "Shop, mechanic, trades"],
    ["Team sport", "Varsity or club"], ["Spanish", "Language"], ["German", "Language"], ["French", "Language"], ["Mandarin", "Language"]
  ];
  const tier = m => m <= 30 ? "Stay local" : m <= 60 ? "Live at home" : m <= 150 ? "Day drive" : m <= 400 ? "Weekend drive" : m <= 1000 ? "Willing to move" : "Anywhere";
  const fmtMiles = m => m === Infinity ? "Any" : m;

  let P, FEED, done, at = 0;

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
          <li><span class="ic" style="background:var(--pole)">1</span><span><b>Answer 9 quick questions</b><span>About two minutes. No account, no email.</span></span></li>
          <li><span class="ic" style="background:var(--green-bg);color:var(--green)">✓</span><span><b>Swipe right on ones you like</b><span>Left to pass. Each card shows how well it matches you.</span></span></li>
          <li><span class="ic" style="background:#DCE7FF;color:#1D4ED8">★</span><span><b>Get your top picks every week</b><span>Plus where to apply and who to message.</span></span></li>
        </ul>
        <p class="beta-note">Beta test. Your answers stay on this device.</p></div>` },
    { key: "you", title: "First, who are you?", sub: "Used to write your outreach messages and to find alumni.",
      ok: () => P.first.trim().length > 0,
      html: () => `<div class="stage">
        <div class="ob-field"><label for="obFirst">First name</label><input id="obFirst" autocomplete="given-name" value="${esc(P.first)}" placeholder="e.g. Jordan"></div>
        <div class="ob-field"><label for="obSchool">School (optional)</label><input id="obSchool" autocomplete="organization" value="${esc(P.school)}" placeholder="e.g. University of Arkansas"></div></div>`,
      wire: () => {
        $("obFirst").addEventListener("input", e => { P.first = e.target.value; sync(); });
        $("obSchool").addEventListener("input", e => { P.school = e.target.value; });
      } },
    { key: "major", title: "What are you studying?", sub: "Pick the closest one. Matching roles rank higher.",
      ok: () => !!P.major,
      html: () => `<div class="stage">${tiles(MAJORS, v => P.major === v, "major")}</div>` },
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
    { key: "ind", title: "Where do you want your career to go?", sub: "Pick in order of interest. Your first pick counts most.",
      ok: () => P.industries.length > 0,
      html: () => `<div class="stage">${tiles(INDUSTRIES.map(([n, d]) => [n, n, d]), v => P.industries.includes(v), "ind", v => P.industries.indexOf(v) + 1)}</div>` },
    { key: "when", title: "When do you want to work?", sub: "Pick every term that works.",
      ok: () => P.terms.length > 0,
      html: () => `<div class="stage">${tiles(TERMS, v => P.terms.includes(v), "term")}</div>` },
    { key: "coop", title: "Internships or co-ops?", sub: "A co-op swaps a school semester for full-time work, often more than once.",
      ok: () => !!P.coop,
      html: () => `<div class="stage">${tiles(COOP, v => P.coop === v, "coop")}</div>` },
    { key: "work", title: "Where do you want to work?", sub: "In person is usually best for a first internship.",
      ok: () => P.workplace.length > 0,
      html: () => `<div class="stage">${tiles(WORK.map(([n, d]) => [n, n, d]), v => P.workplace.includes(v), "work")}</div>` },
    { key: "extras", title: "What sets you apart?", sub: "Optional. Used to find people you have something in common with.",
      ok: () => true,
      html: () => `<div class="stage">${tiles(EXTRAS, v => P.extras.includes(v), "extra")}</div>` },
    { key: "done", title: "Your setup", sub: "Conquer ranks every internship with this. Change it any time from the gear button.",
      ok: () => true, next: "Start swiping",
      html: () => `<div class="stage"><dl class="ob-sheet">
        <dt>You</dt><dd>${esc(P.first)}${P.school ? `, ${esc(P.school)}` : ""}</dd>
        <dt>Studying</dt><dd>${esc(P.major)}</dd>
        <dt>Home</dt><dd>${esc(P.home.label)}</dd>
        <dt>Distance</dt><dd>${P.maxMiles === Infinity ? "Anywhere" : `Up to ${P.maxMiles} miles`} (${esc(tier(P.maxMiles))})</dd>
        <dt>Goals</dt><dd>${esc(P.industries.join(", "))}</dd>
        <dt>When</dt><dd>${esc(P.terms.map(t => (TERMS.find(x => x[0] === t) || [, t])[1]).join(", "))}</dd>
        <dt>Co-ops</dt><dd>${esc((COOP.find(x => x[0] === P.coop) || [, ""])[1])}</dd>
        <dt>Work</dt><dd>${esc(P.workplace.join(", "))}</dd>
        ${P.extras.length ? `<dt>Extras</dt><dd>${esc(P.extras.join(", "))}</dd>` : ""}</dl>
        <p class="hint">${inRange()} of ${FEED.length} internships in today's feed are inside your distance.</p></div>` }
  ];
  const laps = STEPS.filter(s => !s.noLap).length;

  function sync() {
    const s = STEPS[at];
    $("obNext").disabled = !s.ok();
    $("obNext").textContent = s.next || "Next";
    $("obBack").hidden = at === 0;
  }
  function show() {
    const s = STEPS[at];
    const lapNo = STEPS.slice(0, at + 1).filter(x => !x.noLap).length;
    $("obLap").textContent = s.noLap ? "Beta" : `Lap ${lapNo} / ${laps}`;
    const lapSteps = STEPS.filter(x => !x.noLap);
    $("obLights").innerHTML = lapSteps.map((x, i) => `<i class="${i < lapNo - 1 ? "done" : i === lapNo - 1 && !s.noLap ? "on" : ""}"></i>`).join("");
    const el = $("obScreen"); el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
    el.innerHTML = (s.title ? `<div class="q"><h1>${esc(s.title)}</h1><p>${esc(s.sub)}</p></div>` : "") + s.html();
    if (s.wire) s.wire();
    sync();
    $("onboard").scrollTop = 0;
  }
  const toggle = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];

  function onClick(e) {
    const t = e.target.closest("#onboard .tile"); if (!t) return;
    const d = t.dataset;
    if (d.city) { $("homeIn").value = d.city; $("homeIn").dispatchEvent(new Event("input")); return; }
    if (d.major) P.major = d.major;
    if (d.ind) P.industries = toggle(P.industries, d.ind);
    if (d.term) P.terms = d.term === "any" ? (P.terms.includes("any") ? [] : ["any"]) : toggle(P.terms.filter(x => x !== "any"), d.term);
    if (d.coop) P.coop = d.coop;
    if (d.work) P.workplace = toggle(P.workplace, d.work);
    if (d.extra) P.extras = toggle(P.extras, d.extra);
    show();
  }

  function start(profile, jobs, onDone) {
    P = JSON.parse(JSON.stringify(profile || {}));
    P = Object.assign({ first: "", school: "", major: "", home: { label: "", ll: null }, maxMiles: 150, industries: [], terms: [], coop: "", workplace: [], extras: [] }, P);
    if (P.maxMiles == null) P.maxMiles = Infinity;
    FEED = jobs; done = onDone;
    at = profile && profile.first ? 1 : 0; // returning users skip the welcome screen
    const root = $("onboard");
    root.hidden = false;
    root.innerHTML = `<div class="ob">
      <header class="board"><span class="flag" aria-hidden="true"></span><span class="brand">Conquer</span>
        <span class="lights" id="obLights" aria-hidden="true"></span><span class="lap" id="obLap"></span></header>
      <main class="screen" id="obScreen" aria-live="polite"></main>
      <nav class="controls"><button class="ob-btn back" id="obBack" type="button">Back</button><button class="ob-btn go" id="obNext" type="button">Next</button></nav>
      <datalist id="obCities">${GEO.cities.map(c => `<option value="${esc(c)}">`).join("")}</datalist></div>`;
    root.onclick = onClick;
    $("obBack").onclick = () => { if (at > 0) { at--; show(); } };
    $("obNext").onclick = () => {
      if (at < STEPS.length - 1) { at++; show(); return; }
      root.hidden = true; root.innerHTML = "";
      done(Object.assign({}, P, { maxMiles: P.maxMiles === Infinity ? null : P.maxMiles, savedAt: new Date().toISOString() }));
    };
    show();
  }
  return { start, MAJORS, tier };
})();
