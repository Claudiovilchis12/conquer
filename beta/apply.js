// Apply for me: talks to the Conquer Apply browser extension.
// Conquer holds the person's info, the jobs they picked and each application's status; the extension
// fills the application pages (browsers only let an extension type into another site's forms).
window.ConquerApply = (() => {
  const TAX = window.CONQUER_TAX;
  const SUPPORTED = /(^|\.)(greenhouse\.io|lever\.co|ashbyhq\.com|myworkdayjobs\.com|myworkday\.com|myworkdaysite\.com|smartrecruiters\.com|workable\.com|icims\.com|jobvite\.com|bamboohr\.com|oraclecloud\.com)$/;
  const LOCAL = /^(localhost|127\.0\.0\.1)$/;
  const GITHUB_URL = "https://claudiovilchis12.github.io/conquer/beta/";
  function canFill(url) {
    try { const u = new URL(url); return (u.protocol === "https:" && SUPPORTED.test(u.hostname)) || LOCAL.test(u.hostname); }
    catch { return false; }
  }
  // The extension only reaches Conquer's own site (and localhost for testing), not the Claude artifact.
  const reachable = () => /(^|\.)claudiovilchis12\.github\.io$/.test(location.hostname) || LOCAL.test(location.hostname);

  // ---------- Talking to the extension ----------
  let ext = null; // { version, hasProfile, resumeName, queue }
  const listeners = new Set();
  window.addEventListener("message", e => {
    if (e.source !== window || e.origin !== location.origin) return;
    const m = e.data;
    if (!m || m.source !== "conquer-apply") return;
    if (m.type === "ready" || m.type === "synced") ext = { ...(ext || {}), ...m };
    if (m.type === "queue") ext = { ...(ext || {}), queue: m.queue };
    listeners.forEach(f => { try { f(m); } catch {} });
  });
  const post = m => window.postMessage({ source: "conquer-page", ...m }, location.origin);
  function ask(type, payload, want, ms = 5000) {
    return new Promise((res, rej) => {
      const t = setTimeout(() => { listeners.delete(on); rej(new Error("The Conquer Apply extension didn't answer.")); }, ms);
      const on = m => {
        if (m.type === "error") { clearTimeout(t); listeners.delete(on); rej(new Error(m.error)); }
        else if (want.includes(m.type)) { clearTimeout(t); listeners.delete(on); res(m); }
      };
      listeners.add(on);
      post({ type, ...payload });
    });
  }
  const detect = () => ask("hello", {}, ["ready"], 1500).then(() => ext, () => null);

  // ---------- Building the application profile from Conquer answers + resume ----------
  const resumeDoc = P => (P.docs || []).find(d => d.slot === "resume") || null;
  const STANDING = { freshman: "Freshman", sophomore: "Sophomore", junior: "Junior", senior: "Senior", grad: "Graduate student" };
  function gradGuess(P) {
    const now = new Date(), y = now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0); // school year ends in May
    const left = { freshman: 3, sophomore: 2, junior: 1, senior: 0, grad: 1 }[P.year];
    return left == null ? "" : `May ${y + left}`;
  }
  const TERM_DATES = { "spring 2027": ["January 2027", "May 2027"], "summer 2027": ["May 2027", "August 2027"], "fall 2027": ["August 2027", "December 2027"] };
  const homeParts = P => { const m = String((P.home && P.home.label) || "").match(/^(.+?),\s*([A-Za-z]{2})\b/); return m ? { city: m[1].trim(), state: m[2].toUpperCase() } : {}; };

  // Everything Conquer already knows, before the person checks it. A = what they confirmed or changed.
  function suggested(P) {
    const info = (resumeDoc(P) || {}).info || {}, home = homeParts(P);
    return {
      firstName: P.first || "", lastName: info.lastName || "", email: info.email || "", phone: info.phone || "",
      city: info.city || home.city || "", state: info.state || home.state || "",
      linkedin: info.linkedin || "", github: info.github || "", website: info.website || "",
      school: P.school || "", graduation: info.graduation || gradGuess(P), gpa: info.gpa || "",
      workAuthorized: "", needsSponsorship: "", selfId: "leave",
    };
  }
  const info = P => ({ ...suggested(P), ...Object.fromEntries(Object.entries(P.apply || {}).filter(([, v]) => v !== "" && v != null)) });
  const REQUIRED = [["firstName", "First name"], ["lastName", "Last name"], ["email", "Email"], ["phone", "Phone"], ["school", "School"], ["graduation", "Graduation date"], ["workAuthorized", "Allowed to work in the U.S."], ["needsSponsorship", "Needs visa sponsorship"]];
  const missing = P => { const a = info(P); return REQUIRED.filter(([k]) => !String(a[k] || "").trim()).map(([, l]) => l); };

  const toolWords = P => (P.highlights || []).filter(h => h.kind === "tool").map(h => h.label);
  function defaultDraft(P) {
    const a = info(P), m = TAX.major(P.major), year = { freshman: "first-year", sophomore: "second-year", junior: "third-year", senior: "fourth-year", grad: "graduate" }[P.year] || "";
    const hl = P.highlights || [];
    const team = hl.find(h => h.kind === "team"), lead = hl.find(h => h.kind === "leader"), tools = toolWords(P).slice(0, 3);
    const fields = (P.fields || []).slice(0, 2).join(" and ");
    const school = /^(university|college|the)\b/i.test(a.school || "") ? `the ${a.school.replace(/^the\s+/i, "")}` : (a.school || "my university");
    const parts = [`I'm a ${year ? year + " " : ""}${m ? m.name : "STEM"} student at ${school}, and the {role} role at {company} fits what I want to learn${fields ? `, especially in ${fields}` : ""}.`];
    if (team || lead) parts.push(`Through ${[team && team.label, lead && lead.label].filter(Boolean).join(" and ")}, I've learned to work on a team toward real deadlines.`);
    if (tools.length) parts.push(`I've used ${tools.join(", ").replace(/, ([^,]*)$/, " and $1")}, and I'm ready to keep building on that at {company}.`);
    else parts.push("I learn fast, I'm comfortable asking good questions, and I'd bring real effort to your team from day one.");
    return parts.join(" ");
  }
  const drafts = P => ({ why: (P.apply && P.apply.why) || defaultDraft(P) });

  function profileFor(P) {
    const a = info(P), m = TAX.major(P.major), term = (P.terms || []).find(t => TERM_DATES[t]);
    const decline = a.selfId === "decline" ? "decline" : "";
    const why = drafts(P).why;
    return {
      firstName: a.firstName, lastName: a.lastName, email: a.email, phone: a.phone,
      city: a.city, state: a.state, country: "United States",
      linkedin: a.linkedin, github: a.github, portfolio: a.website, website: a.website,
      education: [{ school: a.school, degree: P.year === "grad" ? "Master of Science" : "Bachelor of Science", field: m ? m.name : (P.major || ""), minor: "", start: "", end: a.graduation, gpa: a.gpa }],
      expectedGraduation: a.graduation, classStanding: STANDING[P.year] || "", enrolled: "yes", returningToSchool: "yes",
      internshipTerm: term ? term.replace(/\b\w/g, c => c.toUpperCase()) : "", availableFrom: term ? TERM_DATES[term][0] : "", availableUntil: term ? TERM_DATES[term][1] : "",
      skills: toolWords(P).join(", "), summary: why.replace(/\{company\}/g, "your company").replace(/\{role\}/g, "this role"),
      workAuthorized: a.workAuthorized, authCountry: "United States", needsSponsorship: a.needsSponsorship, needsSponsorshipForInternship: a.needsSponsorship,
      willingToRelocate: (P.maxMiles || 0) >= 500 ? "yes" : "",
      gender: decline, pronouns: "", hispanicLatino: decline, race: decline, veteranStatus: decline, disabilityStatus: decline,
      savedAnswers: [
        { match: "why are you interested", answer: why }, { match: "why do you want to work", answer: why }, { match: "why do you want to join", answer: why },
        { match: "why are you applying", answer: why }, { match: "what interests you about", answer: why }, { match: "why this role", answer: why },
        { match: "how did you hear about", answer: "Online job board" },
      ],
    };
  }

  async function resumePayload(P) {
    const d = resumeDoc(P);
    if (!d || !d.local) return null;
    const f = await window.ConquerDocs.get(d.id);
    if (!f) return null;
    const buf = new Uint8Array(await f.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { name: d.name, type: f.type || d.type || "application/pdf", size: buf.length, data: btoa(bin) };
  }

  async function sync(P) {
    return ask("sync", { profile: profileFor(P), resume: await resumePayload(P) }, ["synced"], 8000);
  }
  async function start(P, jobs) {
    await sync(P);
    return ask("start", { jobs: jobs.map(j => ({ id: j.id, url: j.url, title: j.title, company: j.company })) }, ["started"], 8000);
  }
  const reopen = id => ask("open", { id }, ["started"], 5000);
  const onChange = f => { listeners.add(f); return () => listeners.delete(f); };

  return { canFill, reachable, detect, info, suggested, missing, drafts, defaultDraft, profileFor, sync, start, reopen, onChange, get ext() { return ext; }, GITHUB_URL };
})();
