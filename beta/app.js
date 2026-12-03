(() => {
  "use strict";

  // ======================================================================
  //  Profile: comes from each tester's answers in the intro (state.profile).
  // ======================================================================
  const GEO = window.CONQUER_GEO;
  const TAX = window.CONQUER_TAX;
  // Extras matched against people's LinkedIn headlines and tags.
  const EXTRA_RE = {
    "Formula SAE / Baja": /formula sae|fsae|baja|formula student/, "Robotics club": /robot/, "Research lab": /research/, "Research (REU)": /research|reu\b/,
    "CAD (SolidWorks etc.)": /solidworks|cad\b/, "Coding (Python etc.)": /python|software|coding/, "Coding (Python, C)": /python|software|embedded/, "Coding (C, Python)": /python|software|embedded/,
    "Hands-on job": /technician|mechanic|shop/, "Machine shop": /machin|shop|weld/, "Hackathons": /hackathon/, "Side projects / GitHub": /github|open source/,
    "Clinical shadowing": /clinic|hospitals?\b|shadow/, "Hospital volunteering": /hospitals?\b|volunteer/, "CNA / patient care tech": /cna|patient care/, "EMT": /\bemt\b|paramedic/, "EMT / scribe": /\bemt\b|scribe/,
    "Engineers Without Borders": /engineers without borders|ewb/, "Concrete canoe / steel bridge": /asce|concrete canoe|steel bridge/, "Rocketry / design-build-fly": /rocket|aiaa|design.build.fly/,
    "Solar car / EV team": /solar car|electric vehicle team|formula electric/, "AIChE / Chem-E-Car": /aiche|chem-e-car/, "BMES / design team": /bmes|biomedical engineering society/,
    "SPE chapter": /society of petroleum|\bspe\b/, "ANS chapter": /american nuclear society|\bans\b/, "ACS chapter": /american chemical society/, "Student Nurses Association": /student nurses/,
    "Team sport": /rugby|football|soccer|swim|athlete|varsity|baseball|basketball|track/, "Leadership role": /president|captain|founder|lead/,
    "Spanish": /spanish|español|mexic|latin/, "German": /german|deutsch|germany/, "French": /french|france/, "Mandarin": /mandarin|chinese/
  };
  let PROFILE = null;
  const majorObj = () => (PROFILE && TAX.major(PROFILE.major)) || null;
  const firstGoal = () => (PROFILE && ((PROFILE.fields || [])[0] || ((PROFILE.keywords || [])[0] ? `“${PROFILE.keywords[0]}”` : ""))) || "";
  const milesFromHome = loc => {
    if (!PROFILE || !PROFILE.home || !PROFILE.home.ll) return null;
    const c = GEO.coords(loc); return c ? Math.round(GEO.miles(PROFILE.home.ll, c.ll)) : null;
  };
  const maxMiles = () => PROFILE && PROFILE.maxMiles != null ? PROFILE.maxMiles : Infinity;
  const schoolWords = () => ((PROFILE && PROFILE.school) || "").toLowerCase().replace(/university of |the |college|university/g, " ").trim();
  const homeCity = () => ((PROFILE && PROFILE.home && PROFILE.home.label) || "").split(",")[0].trim();

  // ---------- Feed ----------
  const SNAP_AGE = Math.max(0, Math.round((Date.now() - Date.parse((window.CONQUER_SNAPSHOT_DATE || "2026-12-01") + "T12:00:00")) / 864e5));
  const SNAPSHOT = (window.CONQUER_SNAPSHOT || []).map(r => ({ id: r[0], title: r[1], company: r[2], location: r[3], pay: r[4], source: r[5],
    posted: r[6], days: r[7] + SNAP_AGE, url: r[8], industry: r[9], summary: r[10], term: r[11] }));
  // Big public lists (SimplifyJobs + vanshb03, the sources AutoInternshipClaude uses), built by scripts/import_lists.py.
  // On GitHub Pages a daily GitHub Action rebuilds lists_snapshot.js; in the Claude artifact it is refreshed on republish.
  const TODAY_DAY = Math.floor(Date.now() / 864e5);
  const listDay = d => new Date(d * 864e5).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const LISTS = (window.CONQUER_LISTS || []).map(r => ({ id: r[0], title: r[1], company: r[2], location: r[3], term: r[4],
    posted: listDay(r[5]), days: Math.max(0, TODAY_DAY - r[5]), url: r[6], category: r[7], alts: r[8] || [],
    source: "Company site", via: r[0].startsWith("sj-") ? "SimplifyJobs list" : "vanshb03 list", pay: "", industry: "", summary: "" }));
  const BUILTIN = [...(window.CONQUER_JOBS || []), ...SNAPSHOT, ...LISTS];
  let BASE = BUILTIN.slice();
  let PEOPLE = window.CONQUER_PEOPLE || {};
  let LOGOS = window.CONQUER_LOGOS || {};
  let FEED_UPDATED = window.CONQUER_FEED_UPDATED || "";
  // Weekly "Top picks": written each Sunday by Claude (artifact db feed/toppicks,
  // or toppicks.json next to the app on GitHub Pages).
  let PICKS = null; // unused in the tester build: weekly picks are computed per person
  let JOBS = [], byId = {};

  // ---------- State (device + cloud) ----------
  const KEY = "conquer.beta.v1";
  const blank = () => ({ decisions: {}, apps: {}, history: [], extraJobs: [], lastSearch: 0, sort: "match", profile: null, picks: null });
  let state = load();
  function load() {
    try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); }
    catch { return blank(); }
  }
  let cloudRef = null, saveTimer = null, saving = false, dirty = false;
  function save() {
    state.history = state.history.slice(-50);
    state.updatedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
    if (!cloudRef) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 600);
  }
  async function flush() {
    if (!cloudRef) return;
    if (saving) { dirty = true; return; }
    saving = true;
    try { await cloudRef.set(JSON.parse(JSON.stringify(state))); setSync("Synced across your devices"); }
    catch (e) { setSync(e && e.code === "invalid_argument" ? "Saved on this device" : "Sync paused. Saved on this device"); }
    saving = false;
    if (dirty) { dirty = false; flush(); }
  }
  function setSync(t) { const el = document.getElementById("syncNote"); if (el) el.textContent = t; }

  // ======================================================================
  //  Relevance: goals pipeline, major fit, location, pay, freshness
  // ======================================================================
  // Fields: every field from every major, so any posting can be sorted into a folder.
  const ALL_FIELDS = [];
  TAX.majors.forEach(m => m.fields.forEach(f => { if (!ALL_FIELDS.some(x => x.name === f.name)) ALL_FIELDS.push(f); }));
  const fieldByName = n => ALL_FIELDS.find(f => f.name === n);
  const jobText = j => `${j.title} ${j.company} ${j.summary || ""}`.toLowerCase();
  // Which of this person's picks the job matches (rank = pick order), plus a folder name for it.
  function fieldOf(j) {
    const t = jobText(j), P = PROFILE || {}, picks = P.fields || [], kws = P.keywords || [];
    let hit = null;
    picks.some((n, i) => { const f = fieldByName(n); if (f && f.re.test(t)) { hit = { name: n, rank: i }; return true; } return false; });
    const kw = kws.find(k => { const r = TAX.keywordRe(k); return r && r.test(t); });
    const m = majorObj();
    const folder = hit ? hit.name : kw ? `“${kw}”` : ((m && m.fields.find(f => f.re.test(t))) || ALL_FIELDS.find(f => f.re.test(t)) || { name: j.industry || "Other" }).name;
    return { hit, kw, folder };
  }
  const industryOf = j => fieldOf(j).folder;
  const DISC = /mechanical|electrical|civil|structural|geotechnical|chemical|chemist|biolog|nurs|software|biomedical|aerospace|industrial engineer|environmental|nuclear|petroleum|pharmac|data scien|accounting|marketing|finance|sales|human resources|legal/;
  const UNDER = /freshm|sophomore|first[- ]year|second[- ]year|underclass|early insight|explore program|discover|undergraduate program|summer undergraduate|\bsuper\b|\breu\b|pre-?college|shelton challenge/;
  const UPPER_ONLY = /\bph\.?d\b|graduate\b|master'?s|\bmba\b|rising senior|juniors? (and|or) seniors?|graduating in|externship|extern\b/;

  function payMid(j) {
    const nums = String(j.pay || "").replace(/,/g, "").match(/\d+(\.\d+)?/g);
    if (!nums) return null;
    const v = nums.map(Number);
    const mid = v.length > 1 ? (v[0] + v[1]) / 2 : v[0];
    return mid > 500 ? mid / 2080 : mid;
  }
  // Score out of 100 from the person's own answers:
  // career goals 35, major fit 20, distance from home 20, pay 10, timing/type 5, freshness 10.
  function score(j) {
    const t = `${j.title} ${j.company} ${j.summary || ""}`.toLowerCase();
    const title = j.title.toLowerCase();
    const fo = fieldOf(j), ind = fo.folder;
    const reasons = [], P = PROFILE || { fields: [], keywords: [], terms: ["any"], workplace: [], extras: [] };
    // 1) Fields + keywords (35): first pick counts most; typed keywords are specific, so they count high too
    const m = majorObj();
    let goal = fo.hit ? [35, 30, 27][Math.min(2, fo.hit.rank)] : 0;
    if (fo.kw) goal = Math.max(goal, 33) + (fo.hit ? 2 : 0);
    if (!goal) goal = m && m.fields.some(f => f.re.test(jobText(j))) ? 12 : 4;
    // Relevant = matches a pick, a keyword, or the major's own kind of work.
    if (fo.hit && fo.hit.rank === 0) reasons.push(`${fo.hit.name}: your top pick`); else if (fo.hit) reasons.push(`${fo.hit.name}: one of your picks`);
    if (fo.kw) reasons.push(`Mentions “${fo.kw}”`);
    // 2) Major fit (20)
    const re = m && m.re;
    let major = re ? (re.test(title) ? 20 : re.test(t) ? 13 : 3) : (fo.kw ? 16 : /engineer|scien|research|analyst|lab/.test(title) ? 9 : 4);
    if (re && major >= 13) reasons.push(`Fits ${m.short} majors`);
    // A title that names another discipline ("Mechanical Engineering Intern" for a CS major) isn't a match,
    // even if the company is in a field this person picked.
    const conflict = !!(re && DISC.test(title) && !re.test(title) && !fo.kw);
    if (conflict) goal = Math.min(goal, 10);
    const relevant = !conflict && !!(fo.hit || fo.kw || (re && re.test(title)));
    // Skills from their resume that this kind of role asks for
    const have = (P.highlights || []).length ? window.CONQUER_ROLES.describe(j).skills.filter(k => window.ConquerDocs.hasSkill(P.highlights, k)) : [];
    const skillPts = relevant ? Math.min(6, have.length * 3) : 0;
    if (skillPts) reasons.push(have.length > 1 ? `You have ${have.length} skills they want` : `You have: ${have[0].split(/ or | \(/)[0]}`);
    const offTrack = relevant ? 0 : 15;
    // Year in school: first- and second-years get programs made for them; grad-only roles drop for undergrads
    let yr = 0;
    const yt = `${j.title} ${j.summary || ""}`.toLowerCase();
    if (P.year === "freshman" || P.year === "sophomore") { if (UNDER.test(yt)) { yr = 10; reasons.unshift("Open to first- and second-years"); } else if (UPPER_ONLY.test(yt)) yr = -14; }
    else if (P.year === "junior" || P.year === "senior") { if (/\bph\.?d\b|\bmba\b|master'?s|- graduate\b/.test(yt)) yr = -10; }
    else if (P.year === "grad") { if (/\bph\.?d\b|graduate|master'?s|\bmba\b/.test(yt)) { yr = 8; reasons.push("For grad students"); } else if (UNDER.test(yt)) yr = -8; }
    // 3) Distance from home (20)
    const isRemote = /remote/i.test(j.location + " " + (j.workplace || ""));
    // Jobs offered in several cities count from the nearest one.
    let mi = null, near = j.location;
    if (!isRemote) for (const loc of [j.location, ...(j.alts || [])]) {
      const m = /remote/i.test(loc) ? null : milesFromHome(loc);
      if (m != null && (mi == null || m < mi)) { mi = m; near = loc; }
    }
    const max = maxMiles();
    let where = 8;
    if (/remote/i.test(j.location + " " + (j.workplace || ""))) { where = P.workplace.includes("Remote") ? 18 : 8; }
    else if (mi != null) {
      if (mi <= 40) { where = 20; reasons.push(mi < 10 ? "In your home area" : `${mi} mi from home`); }
      else if (mi <= max) { where = mi <= max / 2 ? 18 : 15; if (reasons.length < 2) reasons.push(`${mi} mi from home`); }
      else where = 2;
    }
    // 4) Pay (10)
    const p = payMid(j);
    const pay = p == null ? 3 : p >= 25 ? 10 : p >= 20 ? 8 : p >= 17 ? 6 : 4;
    if (p != null && p >= 22) reasons.push("Strong pay");
    // 5) Timing + internship/co-op (5)
    let fitT = 5;
    const termTxt = `${j.term || ""} ${j.title}`.toLowerCase();
    const named = ["spring 2027", "summer 2027", "fall 2027"].filter(x => termTxt.includes(x) || termTxt.includes(x.replace(" 20", " ")));
    if (!P.terms.includes("any") && named.length && !named.some(x => P.terms.includes(x))) fitT = -15;
    const coop = /co-?op/.test(title);
    if (coop && P.coop === "avoid") fitT -= 20; else if (coop && P.coop === "prefer") { fitT += 5; reasons.push("Co-op"); }
    // 6) Freshness (10)
    const d = j.days ?? 14;
    const fresh = d <= 3 ? 10 : d <= 10 ? 7 : d <= 20 ? 4 : 2;
    if (d <= 3) reasons.push("Just posted");
    const outside = mi != null && mi > max;
    const total = Math.max(1, Math.min(99, goal + major + where + pay + fitT + fresh + yr + skillPts - offTrack - (outside ? 30 : 0)));
    return { total, reasons: reasons.slice(0, 3), industry: ind, miles: mi, near, outside, relevant, loose: !conflict && goal >= 12, remote: /remote/i.test(j.location || "") };
  }
  function fitText(j) {
    const s = j._s, bits = [];
    const fo = fieldOf(j), m = majorObj();
    if (fo.hit) bits.push(`it's in ${fo.hit.name}, ${fo.hit.rank === 0 ? "your top pick" : "one of your picks"}`);
    if (fo.kw) bits.push(`it mentions “${fo.kw}”`);
    if (m && m.re && m.re.test(j.title.toLowerCase())) bits.push(`the work lines up with ${m.name}`);
    if (s.miles != null) bits.push(s.outside ? `it's ${s.miles} miles from home, past your limit` : s.miles < 10 ? "it's in your home area" : `it's ${s.miles} miles from home`);
    if (!bits.length) return "A real internship open to students that's worth a look.";
    const txt = bits.join(", ").replace(/, ([^,]*)$/, " and $1");
    return txt.charAt(0).toUpperCase() + txt.slice(1) + ".";
  }

  // ---------- Deadlines + posting dates ----------
  const DAY = 86400000;
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const parseDay = iso => { if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null; const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
  const fmtDay = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  function deadlineInfo(j) {
    const d = parseDay(j.deadline); if (!d) return null;
    const left = Math.round((d - today0()) / DAY);
    return { left, label: left < 0 ? "Closed" : left === 0 ? "Due today" : `Apply by ${fmtDay(d)} · ${left} day${left === 1 ? "" : "s"} left`, urgent: left <= 7 };
  }
  function postedLabel(j) {
    const d = parseDay(j.postedDate);
    return d ? `Posted ${fmtDay(d)}` : j.posted ? `Posted ${j.posted}` : "";
  }
  const isClosed = j => j.closed === true || (deadlineInfo(j) || { left: 1 }).left < 0;
  function deadlineChip(j) {
    const dl = deadlineInfo(j);
    if (dl) return `<span class="due ${dl.urgent ? "urgent" : ""}">${esc(dl.label)}</span>`;
    return j.deadlineNote ? `<span class="due soft">${esc(j.deadlineNote)}</span>` : "";
  }

  // First- and second-years usually need something they can get to, so their deck goes:
  // relevant jobs inside their distance (closest and best first), then loosely related ones inside it,
  // then relevant ones farther out (nearest first), then everything else. Others sort by match.
  const underclass = () => PROFILE && (PROFILE.year === "freshman" || PROFILE.year === "sophomore");
  function deckOrder() {
    if (!underclass()) return (a, b) => b._s.total - a._s.total;
    const max = maxMiles() === Infinity ? 3000 : maxMiles();
    const tier = s => !s.outside ? (s.relevant ? 0 : s.loose ? 1 : 3) : (s.relevant ? 2 : 4);
    const near = s => s.remote || s.miles == null ? 0 : s.miles;
    const conv = s => s.total + 20 * (1 - Math.min(1, near(s) / max));
    return (a, b) => {
      const ta = tier(a._s), tb = tier(b._s);
      if (ta !== tb) return ta - tb;
      if (ta >= 2) return near(a._s) - near(b._s) || b._s.total - a._s.total;
      return conv(b._s) - conv(a._s);
    };
  }
  window.CONQUER_DEBUG = () => JOBS.slice(0, 12).map(j => [j.title, j._s.total, j._s.miles, j._s.outside, j._s.relevant, j._s.loose]);
  function rebuildJobs() {
    const seen = new Set(), keptId = {};
    JOBS = [...BASE, ...(state.extraJobs || [])].filter(j => !isClosed(j)).filter(j => {
      const k = (j.company + "|" + j.title).toLowerCase();
      if (seen.has(j.id)) return false;
      if (seen.has(k)) {
        // The same posting under another id (e.g. saved from the daily feed, also in the built-in list):
        // keep the person's swipe, tracker and apply pick on the copy that's shown.
        const to = keptId[k];
        if (state.decisions[j.id] && !state.decisions[to]) state.decisions[to] = state.decisions[j.id];
        if (state.apps[j.id] && !state.apps[to]) state.apps[to] = state.apps[j.id];
        if ((state.applyPick || []).includes(j.id) && !state.applyPick.includes(to)) state.applyPick.push(to);
        return false;
      }
      seen.add(j.id); seen.add(k); keptId[k] = j.id; return true;
    }).map(j => Object.assign({}, j, { _s: score(j) }));
    JOBS.sort(deckOrder());
    JOBS.forEach((j, i) => j._rank = i + 1);
    byId = Object.fromEntries(JOBS.map(j => [j.id, j]));
  }
  rebuildJobs();

  // ======================================================================
  //  People ranked by what you have in common
  // ======================================================================
  // People found on LinkedIn carry tags (the trait their search matched). Match them against this person's answers.
  function commonWith(p) {
    const t = `${p.headline || ""} ${p.location || ""} ${(p.tags || []).join(" ")}`.toLowerCase();
    const P = PROFILE || { extras: [] }, hits = [];
    const sw = schoolWords(), home = homeCity().toLowerCase(), st = ((P.home && P.home.label) || "").split(",")[1];
    if (sw && sw.split(/\s+/).filter(w => w.length > 3).some(w => t.includes(w))) hits.push({ w: 40, label: "Same school", phrase: "we went to the same school" });
    (P.extras || []).forEach(x => { if (EXTRA_RE[x] && EXTRA_RE[x].test(t)) hits.push({ w: x === "Formula SAE / Baja" ? 30 : 12, label: x.replace(" (SolidWorks etc.)", "").replace(" (Python etc.)", ""), phrase: x === "Formula SAE / Baja" ? "you did Formula SAE too" : x.length < 9 ? `we both speak ${x}` : `we share ${x.toLowerCase()}` }); });
    if (home && t.includes(home)) hits.push({ w: 20, label: `${homeCity()} area`, phrase: `you're connected to ${homeCity()} like me` });
    else if (st && new RegExp(`\\b${st.trim()}\\b|${({ TX: "texas", AR: "arkansas", MI: "michigan", NC: "north carolina", CA: "california" })[st.trim().toUpperCase()] || "~~"}`, "i").test(t)) hits.push({ w: 10, label: "Same state", phrase: "we have the same home state" });
    (P.highlights || []).forEach(h => {
      if ((P.extras || []).includes(h.label) || h.kind === "award" || h.kind === "cert" || h.label === "Leadership role" || h.label === "Past internship") return;
      const re = EXTRA_RE[h.label] || TAX.keywordRe(h.label.split(" / ")[0]);
      if (re && re.test(t) && !hits.some(x => x.label === h.label)) hits.push({ w: /Formula SAE|Baja/.test(h.label) ? 30 : h.kind === "language" ? 12 : 10, label: h.label,
        phrase: /Formula SAE|Baja/.test(h.label) ? "you did Formula SAE too" : h.kind === "language" ? `we both speak ${h.label}` : `we both have ${h.label} in common` });
    });
    if (majorObj() && majorObj().re && majorObj().re.test(t)) hits.push({ w: 8, label: "Same field", phrase: "we're in the same field" });
    if (/recruit|talent acquisition|university relations|campus/.test(t)) hits.push({ w: 12, label: "Recruiter", phrase: "you lead hiring there" });
    if (/\bintern\b|incoming|co-op|student|recent grad|early career/.test(t)) hits.push({ w: 8, label: "Student or new hire", phrase: "you were in my shoes recently" });
    return { score: hits.reduce((s, h) => s + h.w, 0), hits: hits.sort((a, b) => b.w - a.w) };
  }
  function draftMessage(p, j) {
    const P = PROFILE || {};
    const first = (p.name || "").split(" ")[0] || "there";
    const c = commonWith(p).hits[0];
    const who = `${P.first || "a student"}, ${/^[aeiou]/i.test(P.major || "") ? "an" : "a"} ${P.major || "engineering"} student${P.school ? ` at ${P.school}` : ""}`;
    const msg = `Hi ${first}, I'm ${who}. ${c ? `I saw ${c.phrase}, and ` : ""}I'm applying to ${j.company}'s ${j.title.replace(/\s*\(.*?\)/g, "")} role. Could I ask you a couple of questions about how you got started there?`;
    return msg.length > 300 ? msg.replace(/ I saw [^,]*, and/, "") : msg;
  }
  function peopleFor(j) {
    // Only show named people when they share something with this person.
    return (PEOPLE[j.company.toLowerCase()] || [])
      .map(p => Object.assign({}, p, { _c: commonWith(p) }))
      .filter(p => p._c.score >= 10)
      .sort((a, b) => b._c.score - a._c.score);
  }
  function peopleSearches(j) {
    const co = j.company.replace(/,? (inc|llc|corp|corporation|company)\.?$/i, "");
    const s = k => `https://www.linkedin.com/search/results/people/?keywords=${enc(k)}`;
    const P = PROFILE || { extras: [] }, out = [];
    if (P.school) out.push({ label: `${P.school} alumni`, why: "Same school: the easiest cold message to send", href: s(`${co} ${P.school}`) });
    const club = (P.extras || []).find(x => !/Spanish|German|French|Mandarin|Team sport|Part-time|Leadership/.test(x));
    const clubWord = club && club.replace(/ \(.*\)| \/ .*| club| lab| chapter| team/gi, "").trim();
    if (clubWord) out.push({ label: `${clubWord} people`, why: "They did what you're doing now", href: s(`${co} ${clubWord}`) });
    const m = majorObj();
    if (m && m.group !== "Other") out.push({ label: `${m.short} grads`, why: "Same major, a few years ahead", href: s(`${co} ${m.name}`) });
    if (homeCity()) out.push({ label: `People from ${homeCity()}`, why: "Same hometown", href: s(`${co} ${homeCity()}`) });
    out.push({ label: "Campus recruiters", why: "They screen intern applications", href: s(`${co} university recruiter`) });
    const lang = (P.extras || []).filter(x => /Spanish|German|French|Mandarin/.test(x));
    if (lang.length) out.push({ label: `${lang.join(" or ")} speakers`, why: "Shared language", href: s(`${co} ${lang.join(" ")}`) });
    out.push({ label: "Recent interns", why: "Can tell you what the interview is like", href: s(`${co} intern`) });
    return out;
  }

  // ======================================================================
  //  Helpers
  // ======================================================================
  const STEPS = ["Research the company", "Tailor resume to this role", "Message someone there", "Fill out the application", "Submit application", "Follow up in 1–2 weeks"];
  const STATUSES = [["inprogress", "In progress"], ["submitted", "Submitted"], ["interview", "Interviewing"], ["offer", "Offer"], ["rejected", "Closed"]];
  const statusLabel = s => (STATUSES.find(x => x[0] === s) || [, "Not started"])[1];
  function app(id) { if (!state.apps[id]) state.apps[id] = { status: null, steps: {}, notes: "" }; return state.apps[id]; }
  function progress(id) { const a = state.apps[id]; if (!a) return 0; return Math.round(STEPS.filter((_, i) => a.steps[i]).length / STEPS.length * 100); }

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const enc = encodeURIComponent;
  const initials = name => name.replace(/[^A-Za-z& ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
  const PALETTE = ["#0E2240", "#1D4ED8", "#14A35A", "#B45309", "#7C3AED", "#0F766E", "#BE123C", "#334155"];
  function logoHTML(j, size = "") {
    const src = LOGOS[j.company.toLowerCase()] || j.logoData;
    if (src) return `<div class="logo ${size}"><img src="${esc(src)}" alt="${esc(j.company)} logo"></div>`;
    let h = 0; for (const c of j.company) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return `<div class="logo mono ${size}" style="background:${PALETTE[h % PALETTE.length]}" aria-hidden="true">${esc(initials(j.company))}</div>`;
  }
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 1700);
  }
  // Only links known to open this exact posting: the listing it came from, plus
  // employer links that were opened and checked (j.links).
  // Card description: what the intern does, plus the skills these postings usually ask for.
  function roleHTML(j) {
    const d = window.CONQUER_ROLES.describe(j);
    return `<p class="summary"><b>What you'd do:</b> ${esc(d.does)}</p>
        <div class="skills" aria-label="Skills they look for"><span class="lbl">Skills they look for</span>${d.skills.slice(0, 4).map(k => {
          const has = PROFILE && window.ConquerDocs.hasSkill(PROFILE.highlights, k);
          return `<span class="${has ? "have" : ""}">${has ? "✓ " : ""}${esc(k)}</span>`; }).join("")}</div>`;
  }
  function applyLinks(j) {
    const src = { primary: true, c: j.source === "Indeed" ? "#2557A7" : "#14A35A", t: j.source[0], label: j.via ? "Apply on the company site" : `Apply on ${j.source}`, sub: j.via ? `Found through the ${j.via}` : "The listing this came from", href: j.url };
    const extra = (j.links || []).map(l => ({ c: "#0E2240", t: "✓", label: l.label, sub: "Same posting on the employer's site", href: l.url }));
    return [src, ...extra];
  }

  // ======================================================================
  //  Tabs
  // ======================================================================
  let current = "explore", openIndustry = null;
  function show(tab) {
    current = tab;
    if (tab !== "more") openIndustry = null;
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.id === `tab-${tab}`));
    document.querySelectorAll(".tabbar button").forEach(b => b.setAttribute("aria-current", b.dataset.tab === tab ? "page" : "false"));
    render(); window.scrollTo(0, 0);
  }
  document.querySelectorAll(".tabbar button").forEach(b => b.addEventListener("click", () => show(b.dataset.tab)));
  function render() {
    if (current === "home") renderHome();
    if (current === "explore") renderExplore();
    if (current === "settings") renderSettings();
    if (current === "more") renderMore();
    const liked = Object.values(state.decisions).filter(d => d === "like").length;
    $("#topbarSub").textContent = liked ? `${liked} saved` : "";
  }

  // ---------- HOME ----------
  // About me: the files this person added and what Conquer found in them.
  function aboutMeHTML() {
    const P = PROFILE || {}, docs = P.docs || [], hl = P.highlights || [];
    const slots = window.ConquerDocs.SLOTS.map(([slot, label]) => [label, docs.filter(d => d.slot === slot)]);
    return `<section class="box about"><div class="about-head"><h2 class="h2">About me</h2>
        <button class="pill" data-edit-step="docs">${docs.length ? "Add or change" : "Add files"}</button></div>
      ${docs.length ? `<dl class="about-files">${slots.filter(([, d]) => d.length).map(([label, d]) => `<dt>${esc(label)}</dt><dd>${d.map(x => /^https:\/\//.test(x.url || "") ? `<a class="doc-link" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>`
          : x.local ? `<button class="doc-link" data-view-doc="${esc(x.id)}">${esc(x.name)}</button>` : esc(x.name)).join("<br>")}</dd>`).join("")}</dl>
        ${hl.length ? `<p class="about-sub">What stands out</p><div class="skills">${hl.slice(0, 10).map(h => `<span class="have">${esc(h.label)}</span>`).join("")}${hl.length > 10 ? `<span>+${hl.length - 10} more</span>` : ""}</div>` : ""}`
        : `<p class="note">Add your resume, portfolio or letters of recommendation. Conquer reads them on your phone and uses what stands out to rank internships and find people you have things in common with.</p>`}
    </section>`;
  }
  function renderHome() {
    const tracked = Object.entries(state.apps).filter(([id, a]) => a.status && byId[id]);
    const count = s => tracked.filter(([, a]) => a.status === s).length;
    const liked = Object.values(state.decisions).filter(d => d === "like").length;
    const next = tracked.map(([id, a]) => {
      const i = STEPS.findIndex((_, k) => !a.steps[k]);
      return i === -1 || a.status === "rejected" ? null : { id, step: STEPS[i] };
    }).filter(Boolean).slice(0, 3);
    const rows = tracked.sort((a, b) => progress(a[0]) - progress(b[0])).map(([id, a]) => {
      const j = byId[id];
      return `<button class="row" data-open="${id}">${logoHTML(j)}<span class="grow">
        <span class="t">${esc(j.title)}</span><span class="s">${esc(j.company)}</span>
        <span class="bar"><i style="width:${progress(id)}%"></i></span></span>
        <span class="chip st-${a.status}">${statusLabel(a.status)}</span></button>`;
    }).join("");
    $("#tab-home").innerHTML = aboutMeHTML() + topPicksHTML() + `
      <h1 class="h1">Your applications</h1>
      <div class="stats">
        <div><b>${liked}</b><span>Saved</span></div>
        <div><b>${count("inprogress")}</b><span>In progress</span></div>
        <div><b>${count("submitted")}</b><span>Submitted</span></div>
        <div><b>${count("interview") + count("offer")}</b><span>Interviews</span></div>
      </div>
      ${next.length ? `<h2 class="h2">Do next</h2><div class="list">${next.map(n =>
        `<button class="row" data-open="${n.id}">${logoHTML(byId[n.id])}<span class="grow"><span class="t">${esc(n.step)}</span><span class="s">${esc(byId[n.id].company)}</span></span></button>`).join("")}</div>` : ""}
      <h2 class="h2">Tracking</h2>
      ${rows ? `<div class="list">${rows}</div>` : `<div class="empty"><h3>Nothing tracked yet</h3>
        <p>Save an internship in Explore, open it from Find Out More, then tap <b>Start application</b>.</p>
        <button class="btn primary" data-go="explore">Go to Explore</button></div>`}`;
  }

  // Weekly top 5 for this person: picked from their own ranking every Monday and kept for the week.
  function weekKey(d = new Date()) {
    const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  }
  function currentPicks() {
    const wk = weekKey();
    // Best matches inside your distance first; if there aren't 5, add the best matches farther away
    // (they say how far). Jobs that don't fit your fields or major are only used when nothing fits.
    const fresh = () => {
      const open = JOBS.filter(j => state.decisions[j.id] !== "pass");
      let list = [...open.filter(j => j._s.relevant && !j._s.outside), ...open.filter(j => j._s.relevant && j._s.outside)];
      if (!list.length) list = open.filter(j => !j._s.outside);
      return list.slice(0, 5).map(j => j.id);
    };
    if (!state.picks || state.picks.week !== wk || state.picks.profileAt !== (PROFILE && PROFILE.savedAt)) {
      const ids = fresh();
      if (ids.length) { state.picks = { week: wk, ids, profileAt: PROFILE && PROFILE.savedAt }; save(); }
    }
    const ids = state.picks ? state.picks.ids : [];
    const list = ids.map(id => byId[id]).filter(Boolean).map(j => Object.assign({}, j, { why: j._s.reasons.join(" · ") }));
    return { auto: false, week: wk, list };
  }
  function topPicksHTML() {
    const tp = currentPicks(); if (!tp.list.length) return "";
    const wk = parseDay(tp.week);
    return `<section class="picks">
      <div class="picks-head"><h1 class="h1">Top picks of the week</h1>
        <span class="s">Week of ${wk ? fmtDay(wk) : esc(tp.week)}. Your 5 best matches, refreshed every Monday.</span></div>
      <div class="list">${tp.list.map((j, i) => `<button class="row pick" data-open-pick="${esc(j.id)}">
        <span class="pick-rank">${i + 1}</span>${logoHTML(j)}
        <span class="grow"><span class="t">${esc(j.title)}</span><span class="s">${esc(j.company)}, ${esc(j.location)}</span>
          <span class="pick-dates">${deadlineChip(j)}${postedLabel(j) ? `<span class="posted">${esc(postedLabel(j))}</span>` : ""}</span>
          ${j.why ? `<span class="pick-why">${esc(j.why)}</span>` : ""}
          ${j.action ? `<span class="pick-do">Do: ${esc(j.action)}</span>` : ""}</span></button>`).join("")}</div>
    </section>`;
  }
  // Pick jobs may not be in the feed yet; add them so their profile opens.
  function absorbPicks() {
    if (!PICKS || !Array.isArray(PICKS.picks)) return;
    const have = new Set(BASE.map(j => j.id));
    PICKS.picks.forEach(p => {
      if (!p.id) return;
      if (have.has(p.id)) { const b = BASE.find(j => j.id === p.id); ["deadline", "deadlineNote", "postedDate", "closed"].forEach(k => { if (p[k] != null) b[k] = p[k]; }); }
      else if (p.title && p.company) BASE.push(Object.assign({ source: "Indeed", pay: "Pay not listed", summary: "", fit: p.why || "", posted: "" }, p));
    });
    rebuildJobs();
  }

  // ---------- EXPLORE ----------
  const queue = () => JOBS.filter(j => !state.decisions[j.id]);
  let searching = false, searchStatus = "";
  function renderExplore() {
    const q = queue();
    const el = $("#tab-explore");
    const bar = `<h1 class="sr-only">Explore internships</h1><div class="explore-bar"><span>${q.length} left${underclass() && maxMiles() !== Infinity ? `, ${q.filter(j => !j._s.outside).length} within ${maxMiles()} mi` : `, ranked for ${esc((PROFILE && PROFILE.first) || "you")}`}</span>
      <button class="pill" data-settings>Edit answers</button></div>`;
    if (!q.length) {
      el.innerHTML = bar + `<div class="empty"><h3>You've seen every internship</h3>
        <p>New internships are added every day${FEED_UPDATED ? ` (last update ${esc(FEED_UPDATED)})` : ""}. Check back tomorrow, or widen your distance.</p>
        <button class="btn primary" data-settings>Edit my answers</button>
        <button class="btn" data-go="more">Open saved internships</button>
        <button class="btn quiet" data-reset-passed>Show ones I passed on</button></div>`;
      return;
    }
    const cards = q.slice(0, 2).reverse().map((j, i, arr) => {
      const top = i === arr.length - 1, s = j._s;
      return `<article class="swipe-card ${top ? "" : "behind"}" ${top ? `data-id="${j.id}"` : ""} aria-label="${esc(j.title)} at ${esc(j.company)}">
        <div class="stamp like">Interested</div><div class="stamp nope">Pass</div>
        <div class="card-top">${logoHTML(j, "lg")}
          <div class="grid-pos" title="Rank by match"><span>P${j._rank}</span><small>${s.total}% match</small></div></div>
        <div class="co-name">${esc(j.company)}</div>
        <h2 class="title">${esc(j.title)}</h2>
        <div class="facts"><span class="pay">${esc(j.pay || "Pay not listed")}</span><span>${esc(s.near || j.location)}${(j.alts || []).length ? ` +${j.alts.length} more` : ""}${s.miles != null ? (s.miles < 5 ? " · near you" : ` · ${s.miles} mi`) : ""}</span></div>
        ${s.outside ? `<div class="outside">Outside your ${maxMiles()} mi range</div>` : ""}
        ${deadlineChip(j) ? `<div class="pick-dates">${deadlineChip(j)}</div>` : ""}
        ${roleHTML(j)}
        <div class="reasons">${s.reasons.slice(0, 2).map(r => `<span>${esc(r)}</span>`).join("")}</div>
        ${peopleFor(j).length ? `<div class="ppl">${peopleFor(j).length} people to message here. Tap the card</div>` : ""}
        <div class="meta"><span>${esc(s.industry)}</span><span>${esc(j.via || j.source)}, ${esc(j.posted)}</span></div>
      </article>`;
    }).join("");
    el.innerHTML = bar + `<div class="deck">${cards}</div>
      <div class="actions">
        <button class="round nope" data-swipe="pass" aria-label="Pass"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        <button class="round small" data-undo aria-label="Undo last swipe"><svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button>
        <button class="round like" data-swipe="like" aria-label="Interested"><svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg></button>
      </div>`;
    attachDrag(el.querySelector(".swipe-card[data-id]"));
  }
  function decide(id, choice, card) {
    state.decisions[id] = choice; state.history.push(id); save();
    const go = () => { render(); if (choice === "like") toast(`Saved to ${industryOf(byId[id])}`); };
    if (card) {
      card.style.transform = `translateX(${choice === "like" ? 140 : -140}vw) rotate(${choice === "like" ? 24 : -24}deg)`;
      card.style.opacity = "0"; setTimeout(go, 220);
    } else go();
  }
  function attachDrag(card) {
    if (!card) return;
    let sx = 0, sy = 0, dx = 0, dragging = false, moved = false;
    const like = card.querySelector(".stamp.like"), nope = card.querySelector(".stamp.nope");
    card.addEventListener("pointerdown", e => { dragging = true; moved = false; sx = e.clientX; sy = e.clientY; dx = 0; card.setPointerCapture(e.pointerId); card.classList.add("dragging"); });
    card.addEventListener("pointermove", e => {
      if (!dragging) return;
      dx = e.clientX - sx; const dy = e.clientY - sy;
      if (Math.abs(dx) > 6) moved = true;
      card.style.transform = `translate(${dx}px, ${dy * 0.25}px) rotate(${dx / 20}deg)`;
      like.style.opacity = Math.max(0, Math.min(1, dx / 90)); nope.style.opacity = Math.max(0, Math.min(1, -dx / 90));
    });
    const end = () => {
      if (!dragging) return; dragging = false; card.classList.remove("dragging");
      if (dx > 100) return decide(card.dataset.id, "like", card);
      if (dx < -100) return decide(card.dataset.id, "pass", card);
      card.style.transform = ""; like.style.opacity = 0; nope.style.opacity = 0;
      if (!moved) openProfile(card.dataset.id, { preview: true });
    };
    card.addEventListener("pointerup", end); card.addEventListener("pointercancel", end);
  }

  // ---------- LIVE SEARCH ----------
  const PREFS = {
    searches: [
      ["ZipRecruiter", { job_role: "mechanical engineering intern", location: "Houston, TX" }],
      ["ZipRecruiter", { job_role: "engineering intern", location: "Fayetteville, AR" }],
      ["ZipRecruiter", { job_role: "motorsports engineering intern", location: "Charlotte, NC" }],
      ["ZipRecruiter", { job_role: "vehicle engineering intern", location: "Detroit, MI" }],
      ["ZipRecruiter", { job_role: "mechanical engineering intern", location: "Dallas, TX" }],
      ["Indeed", { search: "motorsports intern", location: "United States" }],
      ["Indeed", { search: "mechanical engineering intern", location: "Houston, TX" }]
    ]
  };
  const ERR = {
    server_not_connected: s => `Add ${s} in claude.ai Settings → Connectors`,
    needs_reauth: s => `Reconnect ${s} in claude.ai Settings → Connectors`,
    not_in_manifest: s => `${s} is turned off for this app`,
    approval_required: s => `${s} needs your OK. Tap Find new again`,
    blocked_by_policy: s => `${s} is blocked by your organization`
  };
  const hourly = (min, max) => {
    if (!min) return "Pay not listed";
    const h = v => Math.round(v / 2080);
    return max ? `~$${h(min)}–${h(max)}/hr (est.)` : `~$${h(min)}/hr+ (est.)`;
  };
  function fitFor(t, loc) {
    const s = (t + " " + loc).toLowerCase();
    if (/motorsport|racing|speedway|nascar/.test(s)) return "Direct line into motorsports, your long-term goal.";
    if (/brake|automotive|vehicle|chassis|powertrain/.test(s)) return "Lines up with your FSAE suspension/brakes work and automotive apprenticeship.";
    if (ME.collegeTown.some(c => s.includes(c))) return "Near campus, so it could work around your classes.";
    if (/mechanical/.test(s) && ME.hometowns.some(c => s.includes(c))) return "Mechanical engineering role in your home area.";
    if (/mechanical/.test(s)) return "Matches your Mechanical Engineering major. Lead with SolidWorks and FSAE.";
    return "Engineering internship open to students. Good for building first experience.";
  }
  function fromZip(r) {
    return {
      id: "zr-" + r.listing_key, title: r.title, company: r.company || "Company", location: r.location || "",
      pay: hourly(r.salary && r.salary.min_annual, r.salary && r.salary.max_annual), source: "ZipRecruiter",
      posted: r.days_ago != null ? `${r.days_ago} days ago` : "", days: r.days_ago, url: r.job_redirect_url,
      domain: (r.company || "").toLowerCase().replace(/[^a-z0-9]/g, "") + ".com",
      summary: `${r.job_type || "Internship"}${r.benefits ? `. Benefits: ${r.benefits}` : ""}${r.is_remote ? ". Remote" : ""}.`,
      fit: fitFor(r.title + " " + (r.company || ""), r.location || ""), live: true
    };
  }
  function fromIndeed(md) {
    const out = [];
    for (const block of String(md).split(/\n\s*\n/)) {
      const g = k => (block.match(new RegExp(`\\*\\*${k}:\\*\\*\\s*(.+)`)) || [])[1]?.trim();
      const title = g("Job Title"), url = g("View Job URL");
      if (!title || !url) continue;
      const comp = g("Compensation"), company = g("Company") || "Company", loc = g("Location") || "";
      const posted = g("Posted on") || "", pd = Date.parse(posted);
      out.push({
        id: "in-" + url.split("/").pop(), title, company, location: loc,
        pay: comp && comp !== "N/A" ? comp.replace(" an hour", "/hr").replace(" a year", "/yr") : "Pay not listed",
        source: "Indeed", posted, days: isNaN(pd) ? null : Math.max(0, Math.round((Date.now() - pd) / 864e5)), url,
        domain: company.toLowerCase().replace(/[^a-z0-9]/g, "") + ".com",
        summary: `${g("Job Type") || "Internship"} role at ${company}${loc ? " in " + loc : ""}.`,
        fit: fitFor(title + " " + company, loc), live: true
      });
    }
    return out;
  }
  async function findNew(auto) {
    if (searching) return;
    const mcp = await claude_use("mcp");
    if (!mcp) { if (!auto) { searchStatus = "Live search works when the app is opened in Claude"; render(); } return; }
    searching = true; searchStatus = ""; if (current === "explore") render();
    const found = [], errors = {};
    await Promise.all(PREFS.searches.map(([server, q]) => {
      const input = server === "ZipRecruiter"
        ? Object.assign({ country_admin_code: "US", employment_types: ["INTERNSHIP"] }, q)
        : Object.assign({ country_code: "US", job_type: "internship" }, q);
      return mcp.callTool(server, "search_jobs", input, { cache: { staleTime: 6 * 3600000, gcTime: 86400000 } })
        .then(r => {
          if (server === "ZipRecruiter") { const p = r.payload || {}; ((p.structuredContent || p).results || []).forEach(x => found.push(fromZip(x))); }
          else { const t = typeof r.payload === "string" ? r.payload : (r.content || []).map(b => b.text || "").join("\n\n"); fromIndeed(t).forEach(x => found.push(x)); }
        })
        .catch(e => { errors[server] = e; });
    }));
    const before = JOBS.length;
    state.extraJobs = [...(state.extraJobs || []), ...found].slice(-150);
    state.lastSearch = Date.now();
    rebuildJobs();
    const added = JOBS.length - before;
    const errMsg = Object.entries(errors).map(([s, e]) => (ERR[e && e.code] || (() => `${s} didn't respond. Try again shortly`))(s)).join(". ");
    searchStatus = errMsg || (added ? `${added} new, ranked into your deck` : "No new listings since last check");
    searching = false; save(); render();
    if (added) toast(`${added} new internships`);
  }
  const claude_use = name => (window.claude && typeof window.claude.use === "function")
    ? Promise.race([window.claude.use(name), new Promise(r => setTimeout(() => r(null), 10000))]).catch(() => null)
    : Promise.resolve(null);

  // ---------- FIND OUT MORE (by industry) ----------
  function renderMore() {
    const liked = JOBS.filter(j => state.decisions[j.id] === "like");
    const el = $("#tab-more");
    if (!liked.length) {
      el.innerHTML = `<h1 class="h1">Find out more</h1><div class="empty"><h2 class="h3">No saved internships yet</h2>
        <p>Swipe right in Explore. Each one you save lands in a folder for its field.</p>
        <button class="btn primary" data-go="explore">Go to Explore</button></div>`;
      return;
    }
    const groups = {};
    liked.forEach(j => (groups[j._s.industry] = groups[j._s.industry] || []).push(j));
    const order = Object.keys(groups).sort((a, b) => Math.max(...groups[b].map(j => j._s.total)) - Math.max(...groups[a].map(j => j._s.total)));
    if (openIndustry && groups[openIndustry]) {
      const list = groups[openIndustry];
      el.innerHTML = `<button class="back" data-industry="">Back to fields</button>
        <h1 class="h1">${esc(openIndustry)}</h1><p class="lede">${list.length} saved, best match first.</p>
        <div class="list">${list.map(j => {
          const a = state.apps[j.id];
          return `<button class="row" data-open="${j.id}">${logoHTML(j)}<span class="grow">
            <span class="t">${esc(j.title)}</span><span class="s">${esc(j.company)}, ${esc(j.location)}</span>
            <span class="s">${esc(j.pay)}</span>${peopleFor(j).length ? `<span class="ppl">${peopleFor(j).length} people to message</span>` : ""}</span>
            <span class="row-end"><span class="score">${j._s.total}%</span>${a && a.status ? `<span class="chip st-${a.status}">${statusLabel(a.status)}</span>` : ""}</span></button>`;
        }).join("")}</div>`;
      return;
    }
    el.innerHTML = `<h1 class="h1">Find out more</h1>
      <p class="lede">Your saved internships, grouped by field. Open one to see where to apply and who to message.</p>
      ${AP ? applyCard() : ""}
      <div class="folders">${order.map(name => {
        const list = groups[name], top = list[0];
        return `<button class="folder" data-industry="${esc(name)}">
          <span class="stack">${list.slice(0, 3).map(j => logoHTML(j, "sm")).join("")}</span>
          <span class="grow"><span class="t">${esc(name)}</span><span class="s">${list.length} saved. Top pick: ${esc(top.company)}</span>${list.reduce((n, j) => n + peopleFor(j).length, 0) ? `<span class="ppl">${list.reduce((n, j) => n + peopleFor(j).length, 0)} people to message</span>` : ""}</span>
          <span class="count">${list.length}</span></button>`;
      }).join("")}</div>`;
  }

  // ---------- DEEP PROFILE ----------
  function openProfile(id, opts = {}) {
    const j = byId[id]; if (!j) return;
    const liked = state.decisions[id] === "like", a = state.apps[id], s = j._s;
    const people = peopleFor(j);
    const applyBox = `<section class="box"><h3>Where to apply</h3><div class="links">
      ${applyLinks(j).map(l => `<a class="link ${l.primary ? "primary" : ""}" href="${esc(l.href)}" target="_blank" rel="noopener">
        <span class="ico" style="background:${l.c}">${esc(l.t)}</span><span>${esc(l.label)}<small>${esc(l.sub)}</small></span></a>`).join("")}
    </div><p class="note">${(j.links || []).length ? "Every link here opens this exact posting. Applying on the employer's site is usually best." : (j.via ? "This link goes straight to the company's own posting." : `Only ${esc(j.source)} has this posting right now. Apply there.`)}</p></section>`;

    const peopleBox = `<section class="box people-box" id="people"><h3>Who to message at ${esc(j.company)}</h3>
      <p class="note top">Ranked by what you have in common, best first.</p>
      ${people.length ? people.map((p, i) => `<div class="person">
          <div class="person-head"><span class="avatar">${esc(initials(p.name))}</span>
            <span class="grow"><b>${esc(p.name)}</b><span class="s">${esc(p.headline || "")}</span></span>
            <span class="score" title="Match points">${p._c.score} pts</span></div>
          <div class="tags">${p._c.hits.map(h => `<span>${esc(h.label)}</span>`).join("") || "<span>Works there</span>"}</div>
          <div class="person-actions">
            <a class="btn small" href="${esc(p.linkedin)}" target="_blank" rel="noopener">Open profile</a>
            <button class="btn small primary" data-copy="${id}|${i}">Copy message</button></div>
        </div>`).join("") : ""}
      ${peopleSearches(j).map(p => `<a class="search-row" href="${esc(p.href)}" target="_blank" rel="noopener">
        <span class="grow"><b>${esc(p.label)} at ${esc(j.company)}</b><span class="s">${esc(p.why)}</span></span><span class="chev">›</span></a>`).join("")}
      ${people.length ? "" : `<p class="note">These open LinkedIn already filtered. To get named people ranked here, ask Claude: "find people at ${esc(j.company)} for Conquer."</p>`}
    </section>`;

    const trackBox = a && a.status ? `<section class="box"><h3>Your progress: ${progress(id)}%</h3>
        <div class="bar big"><i style="width:${progress(id)}%"></i></div>
        <label class="field">Status<select class="status" data-status="${id}">
          ${STATUSES.map(([k, l]) => `<option value="${k}" ${a.status === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <div class="steps">${STEPS.map((st, i) => `<button class="step ${a.steps[i] ? "done" : ""}" data-step="${id}:${i}" aria-pressed="${!!a.steps[i]}"><span class="cb"></span><span>${esc(st)}</span></button>`).join("")}</div>
        <label class="field">Notes<textarea class="notes" data-notes="${id}" placeholder="Who you talked to, deadlines, portal login…">${esc(a.notes)}</textarea></label>
      </section>` : "";

    $("#sheetBody").innerHTML = `
      <div class="p-head">${logoHTML(j, "lg")}<div class="grow"><div class="co-name">${esc(j.company)}</div><div class="s">${esc(j.location)}</div></div>
        <div class="grid-pos"><span>P${j._rank}</span><small>${s.total}% match</small></div></div>
      <h2 class="p-title">${esc(j.title)}</h2>
      <div class="facts"><span class="pay">${esc(j.pay || "Pay not listed")}</span><span>${esc(s.industry)}</span></div>
      <div class="pick-dates">${deadlineChip(j)}${postedLabel(j) ? `<span class="posted">${esc(postedLabel(j))}</span>` : ""}</div>
      <div class="reasons">${s.reasons.map(r => `<span>${esc(r)}</span>`).join("")}</div>
      ${(() => { const d = window.CONQUER_ROLES.describe(j); return `<section class="box"><h3>What you'd do</h3><p>${esc(d.does)}</p>${d.extra ? `<p>${esc(d.extra)}</p>` : ""}
        <h3>Skills they look for</h3><div class="skills">${d.skills.map(k => `<span>${esc(k)}</span>`).join("")}</div>
        ${d.typical ? `<p class="note">Based on what this kind of role usually involves. Open the listing for the exact duties and requirements.</p>` : ""}</section>`; })()}
      <section class="box fit"><h3>Why it fits you</h3><p>${esc(fitText(j))}</p></section>
      ${opts.preview && !liked ? `${opts.pick ? applyBox : ""}${peopleBox}
        <button class="btn primary" data-like-from-sheet="${id}">Save this internship</button>
        <button class="btn" data-close>Keep swiping</button>` : `
        ${!(a && a.status) ? `<button class="btn primary" data-start="${id}">Start application</button>` : ""}
        ${trackBox}${peopleBox}${applyBox}
        <button class="btn quiet" data-remove="${id}">Remove from saved</button>`}`;
    $("#sheet").classList.add("open"); $("#sheet").setAttribute("aria-hidden", "false");
    $(".sheet-panel").scrollTop = 0;
  }
  function closeSheet() { $("#sheet").classList.remove("open"); $("#sheet").setAttribute("aria-hidden", "true"); render(); }


  // ---------- APPLY FOR ME ----------
  // Pick saved jobs → check your info → read the drafted answer → start. The Conquer Apply extension fills
  // each application from these answers and the resume; the person checks and submits each one.
  const AP = window.ConquerApply;
  let applyStep = "pick", applyOnlyInfo = false;
  const applyPicked = () => (state.applyPick || []).filter(id => byId[id] && state.decisions[id] === "like");
  const Q_LABEL = { waiting: "Waiting", open: "Opened", filled: "Filled. Check it and submit", submitted: "Submitted", skipped: "Skipped" };
  const queueItems = () => ((AP && AP.ext && AP.ext.queue && AP.ext.queue.items) || []);
  function applyCard() {
    const q = queueItems(), done = q.filter(x => x.status === "submitted").length;
    return `<section class="box apply-cta"><h2 class="h3">Apply for me</h2>
      <p>Pick saved internships. Conquer fills each application from your answers and resume, then you check each one and submit it.</p>
      <div class="apply-actions"><button class="btn primary" data-apply="pick">Choose applications</button>
      ${q.length ? `<button class="btn" data-apply="check">Check each application (${done} of ${q.length} submitted)</button>` : ""}</div></section>`;
  }
  function openApply(step, onlyInfo = false) { applyStep = step; applyOnlyInfo = onlyInfo; renderApply(); $("#sheet").classList.add("open"); $("#sheet").setAttribute("aria-hidden", "false"); $(".sheet-panel").scrollTop = 0; if (step === "go" || step === "check") AP.detect().then(() => { if ($("#sheet").classList.contains("open") && /go|check/.test(applyStep)) renderApply(); }); }
  const STEP_NAMES = [["pick", "Pick"], ["info", "Your info"], ["answers", "Answers"], ["go", "Start"], ["check", "Check each"]];
  function stepper() {
    if (applyOnlyInfo) return "";
    const at = STEP_NAMES.findIndex(s => s[0] === applyStep);
    return `<ol class="apply-steps">${STEP_NAMES.map(([k, l], i) => `<li class="${i < at ? "done" : i === at ? "on" : ""}" ${i === at ? 'aria-current="step"' : ""}>${esc(l)}</li>`).join("")}</ol>`;
  }
  const field = (k, label, a, type = "text", ac = "") => `<label class="field"><span>${esc(label)}</span><input data-apinfo="${k}" type="${type}" value="${esc(a[k] || "")}" ${ac ? `autocomplete="${ac}"` : ""}></label>`;
  const yesNo = (k, label, a) => `<fieldset class="field yn"><legend>${esc(label)}</legend>${["yes", "no"].map(v => `<button type="button" class="ynb ${a[k] === v ? "on" : ""}" aria-pressed="${a[k] === v}" data-apyn="${k}:${v}">${v === "yes" ? "Yes" : "No"}</button>`).join("")}</fieldset>`;
  function renderApply() {
    const P = PROFILE || {}, liked = JOBS.filter(j => state.decisions[j.id] === "like"), picked = new Set(applyPicked());
    let body = "";
    if (applyStep === "pick") {
      body = `<h2 class="p-title">Which ones should Conquer apply to?</h2>
        <p class="lede">Conquer fills these from your answers and resume. You check each one before it's sent.</p>
        <div class="list pick-list">${liked.map(j => { const on = picked.has(j.id), auto = AP.canFill(j.url);
          return `<button class="row apick ${on ? "on" : ""}" aria-pressed="${on}" data-appick="${j.id}"><span class="cb" aria-hidden="true"></span>${logoHTML(j)}
            <span class="grow"><span class="t">${esc(j.title)}</span><span class="s">${esc(j.company)}</span>
            <span class="tag ${auto ? "ok" : ""}">${auto ? "Fills automatically" : "Opens for you to fill"}</span></span></button>`; }).join("")}</div>
        <button class="btn primary" data-apply="info" ${picked.size ? "" : "disabled"}>${picked.size ? `Next: check your info (${picked.size} picked)` : "Pick at least one"}</button>`;
    } else if (applyStep === "info") {
      const a = AP.info(P), miss = AP.missing(P), fromResume = !!((P.docs || []).find(d => d.slot === "resume"));
      body = `<h2 class="p-title">Check your application info</h2>
        <p class="lede">${fromResume ? "Filled in from your intro answers and your resume." : "Filled in from your intro answers. Add your resume in Settings and Conquer reads the rest from it."} Check it once; every application uses it.</p>
        <div class="ap-grid">${field("firstName", "First name", a, "text", "given-name")}${field("lastName", "Last name", a, "text", "family-name")}
          ${field("email", "Email", a, "email", "email")}${field("phone", "Phone", a, "tel", "tel")}
          ${field("city", "City", a, "text", "address-level2")}${field("state", "State", a, "text", "address-level1")}
          ${field("school", "School", a)}${field("graduation", "Graduation (month and year)", a)}${field("gpa", "GPA (optional)", a)}
          ${field("linkedin", "LinkedIn (optional)", a, "url")}${field("github", "GitHub (optional)", a, "url")}${field("website", "Portfolio or website (optional)", a, "url")}</div>
        ${yesNo("workAuthorized", "Are you allowed to work in the U.S.?", a)}${yesNo("needsSponsorship", "Will you need visa sponsorship?", a)}
        <label class="field"><span>Optional questions about gender, race, veteran and disability status</span>
          <select data-apinfo="selfId"><option value="leave" ${a.selfId !== "decline" ? "selected" : ""}>Leave them for me to answer</option><option value="decline" ${a.selfId === "decline" ? "selected" : ""}>Answer "Decline to answer"</option></select></label>
        ${miss.length ? `<p class="note warn">Still needed: ${esc(miss.join(", "))}. Without these, those boxes are left for you on each application.</p>` : ""}
        ${applyOnlyInfo ? `<button class="btn primary" data-close>Done</button>` : `<button class="btn primary" data-apply="answers">Next: your written answer</button><button class="btn quiet" data-apply="pick">Back</button>`}`;
    } else if (applyStep === "answers") {
      const w = AP.drafts(P).why;
      body = `<h2 class="p-title">Your answer to "Why do you want this role?"</h2>
        <p class="lede">Many applications ask this. Conquer wrote it from your answers and resume. {company} and {role} change to each job's company and title. Make it sound like you.</p>
        <label class="field"><span>Your answer</span><textarea data-apinfo="why" rows="7">${esc(w)}</textarea></label>
        <p class="note">Example for your first pick: “${esc(w.replace(/\{company\}/g, (byId[applyPicked()[0]] || {}).company || "the company").replace(/\{role\}/g, (byId[applyPicked()[0]] || {}).title || "the role").slice(0, 220))}${w.length > 220 ? "…" : ""}”</p>
        <button class="btn" data-apply="redraft">Start from Conquer's draft again</button>
        <button class="btn primary" data-apply="go">Next: start applying</button><button class="btn quiet" data-apply="info">Back</button>`;
    } else if (applyStep === "go") {
      const jobs = applyPicked().map(id => byId[id]), auto = jobs.filter(j => AP.canFill(j.url)), self = jobs.filter(j => !AP.canFill(j.url));
      if (!AP.reachable()) {
        body = `<h2 class="p-title">Filling happens on a computer</h2>
          <p class="lede">Browsers only let an add-on type into other websites, and this version of Conquer runs inside Claude, where the add-on can't reach it.</p>
          <p>Open <a href="${AP.GITHUB_URL}" target="_blank" rel="noopener">Conquer on the web</a> in Chrome on your laptop, save the internships there and use Apply for me.</p>
          <button class="btn quiet" data-apply="answers">Back</button>`;
      } else if (!AP.ext) {
        body = `<h2 class="p-title">Add Conquer Apply to Chrome (one time)</h2>
          <p class="lede">It's the small add-on that types your info into each application. Your info stays in your browser.</p>
          <ol class="howto"><li><a href="conquer-apply.zip" download>Download Conquer Apply</a> and unzip it.</li>
            <li>In Chrome, go to <b>chrome://extensions</b> and turn on <b>Developer mode</b> (top right).</li>
            <li>Click <b>Load unpacked</b> and pick the unzipped <b>conquer-apply</b> folder.</li>
            <li>Come back here and press the button below.</li></ol>
          <p class="note">Works in Chrome or Edge on a computer. Phones can't run add-ons.</p>
          <button class="btn primary" data-apply="go">I added it</button><button class="btn quiet" data-apply="answers">Back</button>`;
      } else {
        body = `<h2 class="p-title">Ready to apply to ${jobs.length}</h2>
          <p class="lede">Conquer opens each application in a new tab and fills it. Each page gets a Conquer box:</p>
          <ol class="howto"><li>Check every field. Green ones came from your info.</li><li>Fill the amber ones, if any.</li><li>Submit it on that page yourself.</li><li>Click <b>I submitted it</b> in the Conquer box, then <b>Next application</b>.</li></ol>
          ${self.length ? `<p class="note">${self.length} of them (${esc(self.map(j => j.company).join(", "))}) use a site Conquer can't fill yet. They still open in order so you can fill them yourself.</p>` : ""}
          <button class="btn primary" data-apply="start">Open the first application</button><button class="btn quiet" data-apply="answers">Back</button>`;
      }
    } else if (applyStep === "check") {
      const q = queueItems();
      body = `<h2 class="p-title">Check each application</h2>
        <p class="lede">Conquer never submits for you. Mark each one in the Conquer box on its page once you've sent it.</p>
        ${q.length ? `<div class="list">${q.map(x => { const j = byId[x.id] || x;
          return `<div class="row q-row">${byId[x.id] ? logoHTML(j) : ""}<span class="grow"><span class="t">${esc(x.title)}</span><span class="s">${esc(x.company)}</span>
            <span class="chip qs-${x.status}">${esc(Q_LABEL[x.status] || x.status)}</span>${x.filled ? `<span class="s">${x.filled} filled${x.left ? `, ${x.left} left for you` : ""}</span>` : ""}</span>
            ${x.status !== "submitted" && AP.ext ? `<button class="btn small" data-apreopen="${esc(x.id)}">Open</button>` : ""}</div>`; }).join("")}</div>`
          : `<p class="note">${AP.ext ? "Nothing started yet." : "Open Conquer on the computer where Conquer Apply is installed to see each application's status."}</p>`}
        <button class="btn" data-apply="pick">Choose more applications</button><button class="btn quiet" data-close>Close</button>`;
    }
    $("#sheetBody").innerHTML = stepper() + body;
  }
  // Statuses from the extension update the tracker: filled → in progress, submitted → submitted.
  function syncQueueToTracker(q) {
    let changed = false;
    for (const x of (q && q.items) || []) {
      if (!byId[x.id]) continue;
      const a = app(x.id);
      if (x.status === "filled" && !a.status) { a.status = "inprogress"; a.steps[3] = true; changed = true; }
      if (x.status === "submitted" && a.status !== "submitted" && !["interview", "offer", "rejected"].includes(a.status)) { a.status = "submitted"; a.steps[3] = a.steps[4] = true; changed = true; }
    }
    if (changed) { save(); if (!$("#sheet").classList.contains("open")) render(); }
  }
  if (AP) AP.onChange(m => {
    if (m.type === "queue" || m.type === "ready") {
      syncQueueToTracker(m.queue);
      if ($("#sheet").classList.contains("open") && /go|check/.test(applyStep) && $(".apply-steps, .q-row, .howto")) renderApply();
      else if (current === "more") renderMore();
    }
  });
  async function applyAction(step) {
    if (step === "redraft") { PROFILE.apply = { ...(PROFILE.apply || {}), why: "" }; state.profile = PROFILE; save(); renderApply(); return; }
    if (step === "start") {
      const jobs = applyPicked().map(id => byId[id]);
      try { const r = await AP.start(PROFILE, jobs); toast(r && r.ok === false ? r.error : "Opened your first application"); openApply("check"); }
      catch (err) { toast(err.message || "Conquer Apply didn't answer"); openApply("go"); }
      return;
    }
    if (step === "info" && PROFILE && AP.ext) AP.sync(PROFILE).catch(() => {});
    openApply(step);
  }

  // ---------- Events ----------
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-transfer],[data-apply],[data-apply-info],[data-appick],[data-apyn],[data-apreopen],[data-open],[data-go],[data-swipe],[data-undo],[data-close],[data-start],[data-step],[data-remove],[data-like-from-sheet],[data-reset-passed],[data-industry],[data-copy],[data-open-pick],[data-settings],[data-edit-answers],[data-start-over],[data-edit-step],[data-view-doc]");
    if (!t) return;
    const d = t.dataset;
    if ("applyInfo" in d) { openApply("info", true); return; }
    if (d.transfer === "copy") {
      const code = window.ConquerTransfer.code();
      Promise.resolve().then(() => navigator.clipboard.writeText(code)).then(() => toast("Setup copied. Paste it in the other Conquer"))
        .catch(() => { let ta = document.getElementById("xferOut"); if (!ta) { ta = document.createElement("textarea"); ta.id = "xferOut"; ta.rows = 3; ta.readOnly = true; ta.className = "xfer-out"; t.after(ta); } ta.value = code; ta.focus(); ta.select(); toast("Select all and copy this code"); });
      return;
    }
    if (d.transfer === "paste") {
      const r = window.ConquerTransfer.read(($("#xferIn") || {}).value);
      if (!r.ok) { toast(r.error); return; }
      PROFILE = Object.assign({}, r.profile, { docs: [...(PROFILE && PROFILE.docs || []).filter(x => x.local), ...(r.profile.docs || [])] });
      state.profile = PROFILE; state.picks = null; const n = window.ConquerTransfer.merge(); save(); rebuildJobs(); show("home");
      toast(`Brought it in: ${n} saved or passed internships added`); return;
    }
    if (d.apply) { if (t.disabled) return; applyAction(d.apply); return; }
    if (d.appick) { const s = new Set(state.applyPick || []); s.has(d.appick) ? s.delete(d.appick) : s.add(d.appick); state.applyPick = [...s]; save(); const y = $(".sheet-panel").scrollTop; renderApply(); $(".sheet-panel").scrollTop = y; return; }
    if (d.apyn) { const [k, v] = d.apyn.split(":"); PROFILE.apply = { ...(PROFILE.apply || {}), [k]: v }; state.profile = PROFILE; save(); const y = $(".sheet-panel").scrollTop; renderApply(); $(".sheet-panel").scrollTop = y; return; }
    if (d.apreopen) { AP.reopen(d.apreopen).catch(err => toast(err.message)); return; }
    if ("settings" in d) openSettings();
    else if (d.editStep) editAnswer(d.editStep);
    else if (d.viewDoc) viewDoc(d.viewDoc);
    else if ("editAnswers" in d) { closeSheet(); runOnboarding(); }
    else if ("startOver" in d) {
      if (t.dataset.confirm !== "1") { t.dataset.confirm = "1"; t.textContent = "Tap again to erase everything"; return; }
      state = blank(); PROFILE = null; save(); closeSheet(); runOnboarding();
    }
    else if ("industry" in d) { openIndustry = d.industry || null; renderMore(); window.scrollTo(0, 0); }
    else if (d.copy) {
      const [id, i] = d.copy.split("|"); const j = byId[id]; const p = peopleFor(j)[+i];
      const msg = draftMessage(p, j);
      Promise.resolve().then(() => navigator.clipboard.writeText(msg)).then(() => toast("Message copied. Paste it into LinkedIn"))
        .catch(() => { const ta = document.createElement("textarea"); ta.value = msg; t.after(ta); ta.select(); toast("Select and copy the message"); });
    }
    else if (d.openPick) openProfile(d.openPick, { preview: state.decisions[d.openPick] !== "like", pick: true });
    else if (d.open) openProfile(d.open);
    else if (d.go) show(d.go);
    else if (d.swipe) { const c = $(".swipe-card[data-id]"); if (c) decide(c.dataset.id, d.swipe, c); }
    else if ("undo" in d) { const id = state.history.pop(); if (id) { delete state.decisions[id]; save(); render(); toast("Brought it back"); } else toast("Nothing to undo"); }
    else if ("close" in d) closeSheet();
    else if (d.start) { app(d.start).status = "inprogress"; save(); openProfile(d.start); toast("Tracking on Home"); }
    else if (d.step) {
      const [id, i] = d.step.split(":"); const a = app(id); a.steps[i] = !a.steps[i];
      if (+i === 4 && a.steps[i] && a.status === "inprogress") a.status = "submitted";
      save(); const y = $(".sheet-panel").scrollTop; openProfile(id); $(".sheet-panel").scrollTop = y;
    }
    else if (d.remove) { delete state.decisions[d.remove]; delete state.apps[d.remove]; save(); closeSheet(); toast("Removed"); }
    else if (d.likeFromSheet) { closeSheet(); const c = $(".swipe-card[data-id]"); decide(d.likeFromSheet, "like", c && c.dataset.id === d.likeFromSheet ? c : null); }
    else if ("resetPassed" in d) { for (const k in state.decisions) if (state.decisions[k] === "pass") delete state.decisions[k]; save(); render(); }
  });
  document.addEventListener("change", e => { if (e.target.dataset.status) { app(e.target.dataset.status).status = e.target.value; save(); toast("Status updated"); } });
  document.addEventListener("input", e => {
    if (e.target.dataset.notes) { app(e.target.dataset.notes).notes = e.target.value; save(); }
    if (e.target.dataset.apinfo && PROFILE) { PROFILE.apply = { ...(PROFILE.apply || {}), [e.target.dataset.apinfo]: e.target.value }; state.profile = PROFILE; save(); }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && $("#sheet").classList.contains("open")) closeSheet();
    if (current === "explore" && !$("#sheet").classList.contains("open") && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
      const c = $(".swipe-card[data-id]");
      if (c && e.key === "ArrowRight") decide(c.dataset.id, "like", c);
      if (c && e.key === "ArrowLeft") decide(c.dataset.id, "pass", c);
    }
  });
  (() => {
    const panel = $(".sheet-panel"); let y0 = null;
    panel.addEventListener("touchstart", e => { y0 = panel.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    panel.addEventListener("touchend", e => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 90) closeSheet(); y0 = null; });
  })();

  // ---------- Settings ----------
  // Show a file the person added, inside the app (PDFs as pages, Word and text files as text).
  async function viewDoc(id) {
    const doc = ((PROFILE && PROFILE.docs) || []).find(x => x.id === id);
    const f = await window.ConquerDocs.get(id);
    if (!f) { toast("That file isn't on this device anymore. Add it again from About me"); return; }
    $("#sheetBody").innerHTML = `<h2 class="p-title">${esc((doc && doc.name) || f.name)}</h2><div class="doc-view" id="docView"><p class="note">Opening…</p></div>
      <button class="btn" data-close>Close</button>`;
    $("#sheet").classList.add("open"); $("#sheet").setAttribute("aria-hidden", "false");
    const el = $("#docView");
    try {
      if (/\.pdf$/i.test(f.name) || f.type === "application/pdf") { el.innerHTML = ""; await window.ConquerDocs.renderPdf(f, el); }
      else { const t = await window.ConquerDocs.read(f); el.innerHTML = ""; const pre = document.createElement("div"); pre.className = "doc-text"; pre.textContent = t; el.appendChild(pre); }
    } catch { el.innerHTML = `<p class="note">Couldn't open this file here.</p>`; }
  }
  // ---------- Settings tab: every answer can be changed on its own, and the deck re-ranks right away ----------
  function settingRows() {
    const P = PROFILE || {}, m = TAX.major(P.major);
    const terms = (P.terms || []).includes("any") ? "Any time" : (P.terms || []).map(t => t.replace(/\b\w/g, c => c.toUpperCase())).join(", ");
    const coop = { prefer: "Yes, I'd like a co-op", open: "Open to it", avoid: "No co-ops" }[P.coop] || "";
    return [
      ["you", "Name and school", `${P.first || ""}${P.school ? `, ${P.school}` : ""}`],
      ["year", "Year in school", (TAX.years.find(y => y[0] === P.year) || [, ""])[1]],
      ["major", "Major", m ? m.name : P.major || "", "Changing it also asks your fields again"],
      ["ind", "Fields and keywords", [...(P.fields || []), ...(P.keywords || []).map(k => `“${k}”`)].join(", ")],
      ["home", "Home city", (P.home && P.home.label) || ""],
      ["dist", "Distance", P.maxMiles == null ? "Anywhere" : `Up to ${P.maxMiles} miles`],
      ["when", "When you can work", terms],
      ["coop", "Co-ops", coop],
      ["work", "Work setup", (P.workplace || []).join(", ")],
      ["docs", "Resume and files", (P.docs || []).length ? `${P.docs.length} file${P.docs.length > 1 ? "s" : ""}, ${(P.highlights || []).length} things stand out` : "None added (optional)"]
    ];
  }
  function renderSettings() {
    const el = $("#tab-settings");
    if (!el) return;
    el.innerHTML = `<h1 class="h1">Settings</h1>
      <p class="page-sub">Change any answer. Your deck and weekly top 5 re-rank as soon as you save.</p>
      <section class="box set-list"><h2 class="h3">Your answers</h2>
        ${settingRows().map(([k, label, val, hint]) => `<button class="set-row" data-edit-step="${k}">
          <span class="set-l">${esc(label)}</span><span class="set-v">${esc(val || "Not answered")}</span>
          ${hint ? `<span class="set-h">${esc(hint)}</span>` : ""}<span class="set-go" aria-hidden="true">Change</span></button>`).join("")}
      </section>
      ${AP ? `<section class="box set-list"><h2 class="h3">Applying</h2>
        <button class="set-row" data-apply-info><span class="set-l">Application info</span><span class="set-v">${esc((() => { const m = AP.missing(PROFILE || {}); return m.length ? `${m.length} thing${m.length > 1 ? "s" : ""} to add` : "Ready for applications"; })())}</span>
        <span class="set-h">Email, phone, graduation and the yes-or-no questions applications ask. Read from your resume.</span><span class="set-go" aria-hidden="true">Change</span></button></section>` : ""}
      <section class="box"><h3>Move to another device</h3>
        <p class="note">Use Conquer somewhere else, like the web version on your laptop, with the same answers, saved internships and tracker. Copy your setup here, then paste it on the first screen there (or below, on that device).</p>
        <button class="btn" data-transfer="copy">Copy my setup</button>
        <details class="xfer"><summary>Paste a setup from another device</summary>
          <label class="field"><span>Setup code</span><textarea id="xferIn" rows="3" placeholder="CONQUER1:…"></textarea></label>
          <button class="btn primary" data-transfer="paste">Bring it in</button></details></section>
      <section class="box"><h3>Your data</h3>
        <p class="note">${esc($("#syncNote") ? $("#syncNote").textContent : "")}. Conquer beta keeps your answers and saved internships on this device. Nobody else can see them.</p>
        <button class="btn" data-edit-answers>Go through all the questions again</button>
        <button class="btn quiet" data-start-over>Start over (erase everything)</button></section>
      <p class="note">Conquer beta. Internship list updated ${esc(FEED_UPDATED || window.CONQUER_SNAPSHOT_DATE || "")}. Also includes the open-source <a href="https://github.com/SimplifyJobs/Summer2027-Internships" target="_blank" rel="noopener">SimplifyJobs</a> and <a href="https://github.com/vanshb03/Summer2027-Internships" target="_blank" rel="noopener">vanshb03</a> Summer 2027 lists (updated ${esc(window.CONQUER_LISTS_DATE || "")}).</p>`;
  }
  const openSettings = () => show("settings");
  // Questions that depend on each other open together.
  const EDIT_GROUPS = { major: ["major", "ind"], home: ["home", "dist"] };
  function editAnswer(key) {
    const before = JOBS.filter(j => !j._s.outside).length, back = current;
    window.ConquerOnboarding.start(PROFILE, JOBS, profile => {
      PROFILE = profile; state.profile = profile; state.picks = null; save();
      rebuildJobs(); show(back);
      const inRange = JOBS.filter(j => !j._s.outside).length;
      toast(inRange !== before ? `Saved. ${inRange} internships now inside your distance` : `Saved. Re-ranked ${JOBS.length} internships for you`);
    }, { keys: EDIT_GROUPS[key] || [key], onCancel: () => show(back) });
  }
  // Files saved for this person in their private database folder (e.g. placeholders Claude added) fill About me once.
  let PREFILL = null;
  function applyPrefill() {
    if (!PREFILL || !PROFILE) return;
    // Keep names and links of files that came from the database up to date.
    const fresh = Object.fromEntries((PREFILL.docs || []).map(d => [d.id, d]));
    if ((PROFILE.docs || []).some(d => fresh[d.id])) {
      PROFILE = Object.assign({}, PROFILE, { docs: PROFILE.docs.map(d => fresh[d.id] ? Object.assign({}, d, fresh[d.id]) : d) });
      state.profile = PROFILE; save(); return;
    }
    if ((PROFILE.docs || []).length || state.prefillUsed) return;
    if (!Array.isArray(PREFILL.docs) || !PREFILL.docs.length) return;
    PROFILE = Object.assign({}, PROFILE, { docs: PREFILL.docs, highlights: window.ConquerDocs.merge([PROFILE.highlights || [], PREFILL.highlights || []]) });
    state.profile = PROFILE; state.prefillUsed = true; save();
  }
  // ---------- Move to another device (e.g. the Claude version → Conquer on the web) ----------
  // A setup code: the answers, saved and passed internships and tracker, as text to copy and paste.
  // Files (resume) stay on the device they were added on, so they're left out.
  window.ConquerTransfer = {
    pending: null,
    code() {
      const prof = JSON.parse(JSON.stringify(PROFILE || {}));
      prof.docs = (prof.docs || []).filter(d => !d.local);
      const data = { v: 1, profile: prof, decisions: state.decisions, apps: state.apps, extraJobs: (state.extraJobs || []).slice(-80), applyPick: state.applyPick || [] };
      return "CONQUER1:" + btoa(unescape(encodeURIComponent(JSON.stringify(data))));
    },
    read(text) {
      const m = String(text || "").trim().match(/CONQUER1:([A-Za-z0-9+/=]+)/);
      if (!m) return { ok: false, error: "That isn't a Conquer setup code. Copy it again from Settings → Move to another device." };
      try {
        const d = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
        if (!d.profile || !d.profile.year) throw new Error("empty");
        this.pending = d;
        return { ok: true, profile: d.profile };
      } catch { return { ok: false, error: "The code looks cut off. Copy the whole thing and paste it again." }; }
    },
    merge() {
      const d = this.pending; this.pending = null; if (!d) return 0;
      let n = 0;
      for (const [id, v] of Object.entries(d.decisions || {})) if (!(id in state.decisions)) { state.decisions[id] = v; n++; }
      for (const [id, a] of Object.entries(d.apps || {})) if (!state.apps[id] || !state.apps[id].status) state.apps[id] = a;
      const have = new Set((state.extraJobs || []).map(j => j.id));
      state.extraJobs = [...(state.extraJobs || []), ...(d.extraJobs || []).filter(j => !have.has(j.id))].slice(-150);
      state.applyPick = [...new Set([...(state.applyPick || []), ...(d.applyPick || [])])];
      return n;
    },
  };
  function runOnboarding() {
    window.ConquerOnboarding.start(PROFILE, JOBS, profile => {
      PROFILE = profile; state.profile = profile; state.picks = null;
      const moved = window.ConquerTransfer.pending ? (window.ConquerTransfer.merge(), true) : false;
      applyPrefill(); save();
      if (moved) { rebuildJobs(); show("home"); toast(`Brought over your setup and ${Object.values(state.decisions).filter(v => v === "like").length} saved internships`); return; }
      rebuildJobs(); show("explore");
      toast(`Ranked ${JOBS.length} internships for you`);
    });
  }
  const gear = document.getElementById("gearBtn");
  if (gear) gear.addEventListener("click", openSettings);

  // ---------- Boot ----------
  PROFILE = state.profile || null;
  rebuildJobs();
  const complete = P => P && P.year && ((P.fields || []).length || (P.keywords || []).length);
  if (complete(PROFILE)) show("home"); else { show("explore"); runOnboarding(); }
  (async () => {
    const [db, user] = await Promise.all([claude_use("db"), claude_use("user")]);
    if (!db) { setSync("Saved on this device"); return; }
    // Shared feed: refreshed daily by Claude for all testers.
    try {
      const [f, lg] = await Promise.all(["feed/current", "feed/logos"].map(p => db.doc(p).get()));
      if (f.exists) { const d = f.data(); if (Array.isArray(d.jobs) && d.jobs.length) BASE = [...d.jobs, ...BUILTIN]; if (d.updated) FEED_UPDATED = d.updated; }
      if (lg.exists) LOGOS = Object.assign({}, LOGOS, lg.data());
      rebuildJobs(); render();
    } catch {}
    // Private per-person copy so the same tester sees their deck on other devices.
    const uid = user && await user.id().catch(() => null);
    if (!uid) { setSync("Saved on this device"); return; }
    const ref = db.doc("data/users/" + uid + "/state");
    try {
      const snap = await ref.get();
      if (snap.exists) {
        const remote = snap.data();
        if ((remote.updatedAt || 0) > (state.updatedAt || 0)) {
          state = Object.assign(blank(), JSON.parse(JSON.stringify(remote)));
          if (complete(state.profile) && !complete(PROFILE)) { PROFILE = state.profile; const ob = document.getElementById("onboard"); if (ob) { ob.hidden = true; ob.innerHTML = ""; } show("home"); }
          PROFILE = state.profile || PROFILE;
        }
      }
      try {
        const ab = await db.doc("data/users/" + uid + "/about").get();
        if (ab.exists) { PREFILL = ab.data(); applyPrefill(); }
      } catch {}
      cloudRef = ref; rebuildJobs(); render();
      if (!snap.exists || (state.updatedAt || 0) > ((snap.data() || {}).updatedAt || 0)) flush(); else setSync("Synced across your devices");
    } catch { setSync("Saved on this device"); }
  })();
})();
