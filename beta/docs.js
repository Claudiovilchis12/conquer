// Reads a resume, portfolio or letter on the person's own device and picks out what could stand out.
// Nothing is uploaded: the file is read here, and only the list of stand-outs is kept.
// PDF needs pdf.js (loaded from ./pdf/ the first time someone adds a PDF); Word (.docx) and text files need nothing extra.
window.ConquerDocs = (() => {
  const SLOTS = [
    ["resume", "Resume", "PDF or Word"],
    ["portfolio", "Portfolio or projects", "Project write-ups, design work"],
    ["letters", "Letters of recommendation", "One or more"],
    ["other", "Anything else", "Transcript, certificates, awards"]
  ];

  // ---- Reading files ----
  let pdfjs = null;
  async function loadPdf() {
    if (!pdfjs) {
      pdfjs = await import(new URL("pdf/pdf.min.js", document.baseURI).href);
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdf/pdf.worker.min.js", document.baseURI).href;
    }
    return pdfjs;
  }
  // Draw a PDF's pages into a container so it can be viewed inside the app.
  async function renderPdf(file, el) {
    const lib = await loadPdf();
    const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
    const width = Math.min(el.clientWidth || 360, 900), ratio = window.devicePixelRatio || 1;
    for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
      const page = await doc.getPage(i), v1 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: (width / v1.width) * ratio });
      const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height; c.style.width = "100%"; c.className = "pdf-page";
      el.appendChild(c);
      await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
    }
  }
  async function pdfText(buf) {
    if (!pdfjs) {
      pdfjs = await import(new URL("pdf/pdf.min.js", document.baseURI).href);
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdf/pdf.worker.min.js", document.baseURI).href;
    }
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
    const pages = [];
    for (let i = 1; i <= Math.min(doc.numPages, 12); i++) {
      const c = await (await doc.getPage(i)).getTextContent();
      pages.push(c.items.map(it => it.str + (it.hasEOL ? "\n" : " ")).join(""));
    }
    return pages.join("\n");
  }
  // Minimal zip reader for .docx: find word/document.xml and inflate it with the browser's own decompressor.
  async function docxText(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("not a zip");
    let p = dv.getUint32(eocd + 16, true);
    const n = dv.getUint16(eocd + 10, true), dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true), extra = dv.getUint16(p + 30, true), comment = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true), name = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
      if (name === "word/document.xml") {
        const lh = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
        const data = u8.subarray(lh, lh + size);
        const raw = method === 0 ? data : new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
        return dec.decode(raw).replace(/<\/w:p>/g, "\n").replace(/<w:tab\/>/g, " ").replace(/<[^>]+>/g, "")
          .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
      }
      p += 46 + nameLen + extra + comment;
    }
    throw new Error("no document text");
  }
  async function read(file) {
    const name = (file.name || "").toLowerCase();
    if (file.size > 15 * 1024 * 1024) throw new Error("That file is over 15 MB. Try a smaller PDF.");
    if (name.endsWith(".pdf") || file.type === "application/pdf") return pdfText(await file.arrayBuffer());
    if (name.endsWith(".docx")) return docxText(await file.arrayBuffer());
    if (/\.(txt|md|rtf)$/.test(name) || /^text\//.test(file.type)) return (await file.text()).replace(/\\[a-z]+\d* ?|[{}]/g, " ");
    throw new Error("Conquer can read PDF, Word (.docx) and text files. Save it as a PDF and try again.");
  }

  // ---- Finding stand-outs ----
  // [label, kind, pattern]. Kinds: team, tool, cert, language, leader, award, research, work.
  const H = (label, kind, re) => ({ label, kind, re });
  const PATTERNS = [
    H("Formula SAE", "team", /formula sae|\bfsae\b|formula student/i), H("Baja SAE", "team", /baja sae|\bbaja\b/i),
    H("Robotics team", "team", /\bfirst robotics|\bvex\b|robotics (team|club|competition)/i), H("Solar car team", "team", /solar car/i),
    H("Rocketry team", "team", /rocketry|\baiaa\b|design[- ]build[- ]fly/i), H("Concrete canoe / steel bridge", "team", /concrete canoe|steel bridge/i),
    H("Engineers Without Borders", "team", /engineers without borders|\bewb\b/i), H("SWE", "team", /society of women engineers|\bswe\b/i),
    H("SHPE", "team", /\bshpe\b|society of hispanic professional engineers/i), H("NSBE", "team", /\bnsbe\b|national society of black engineers/i),
    H("ASME", "team", /\basme\b/i), H("IEEE", "team", /\bieee\b/i), H("BMES", "team", /\bbmes\b|biomedical engineering society/i),
    H("AIChE", "team", /\baiche\b|chem-e-car/i), H("ASCE", "team", /\basce\b/i), H("ACS", "team", /american chemical society/i),
    H("HOSA", "team", /\bhosa\b/i), H("Student Nurses Association", "team", /student nurses/i), H("Hackathons", "team", /hackathon/i),
    H("Science Olympiad", "team", /science olympiad/i), H("Math competitions", "team", /putnam|math (competition|olympiad)|\bamc ?1[02]\b|\baime\b/i),
    H("SolidWorks", "tool", /solidworks/i), H("AutoCAD", "tool", /autocad/i), H("Fusion 360", "tool", /fusion ?360/i), H("CATIA", "tool", /\bcatia\b/i),
    H("Creo", "tool", /\bcreo\b/i), H("Inventor", "tool", /autodesk inventor|\binventor\b(?! of)/i), H("Revit", "tool", /\brevit\b/i), H("Civil 3D", "tool", /civil ?3d/i),
    H("ANSYS / FEA", "tool", /\bansys\b|\bfea\b|finite element/i), H("CFD", "tool", /\bcfd\b|computational fluid/i), H("MATLAB", "tool", /\bmatlab\b|simulink/i),
    H("LabVIEW", "tool", /labview/i), H("Python", "tool", /\bpython\b/i), H("Java", "tool", /\bjava\b(?!script)/i), H("C++", "tool", /c\+\+/i),
    H("C", "tool", /\bc\b(?= ?(programming|language|,|\/))/), H("JavaScript", "tool", /javascript|typescript|react\b/i), H("SQL", "tool", /\bsql\b/i),
    H("R", "tool", /\br\b(?= ?(programming|studio|,|\/))|rstudio/i), H("SAS", "tool", /\bsas\b/i), H("Tableau", "tool", /tableau|power bi/i),
    H("Excel", "tool", /\bexcel\b/i), H("Arduino", "tool", /arduino|raspberry pi/i), H("PLC programming", "tool", /\bplc\b/i),
    H("GIS", "tool", /\bgis\b|arcgis|qgis/i), H("Git", "tool", /\bgit(hub)?\b/i), H("Figma", "tool", /figma/i), H("PCB design", "tool", /\bpcb\b|altium|kicad/i),
    H("3D printing", "tool", /3d print|additive manufactur/i), H("Machining / CNC", "tool", /\bcnc\b|machin(ing|ist)|lathe|mill(ing)?\b/i), H("Welding", "tool", /weld/i),
    H("Lab techniques", "tool", /\bpcr\b|cell culture|\bhplc\b|western blot|elisa|gel electrophoresis|titration|spectroscop/i),
    H("Oscilloscope / lab equipment", "tool", /oscilloscope|multimeter|function generator/i),
    H("CSWA / CSWP", "cert", /\bcswa\b|\bcswp\b|certified solidworks/i), H("FE / EIT", "cert", /\bfe exam\b|\beit\b|engineer in training/i),
    H("OSHA certified", "cert", /osha ?(10|30)/i), H("Six Sigma", "cert", /six sigma|lean certif/i), H("CNA", "cert", /\bcna\b|certified nursing assistant/i),
    H("EMT", "cert", /\bemt\b|emergency medical tech/i), H("BLS / CPR", "cert", /\bbls\b|\bcpr\b/i), H("Phlebotomy", "cert", /phlebotom/i),
    H("AWS / cloud cert", "cert", /aws certified|azure certif|google cloud certif/i), H("CompTIA", "cert", /comptia|security\+|a\+ cert/i),
    H("Spanish", "language", /spanish|español|bilingual/i), H("German", "language", /\bgerman\b|deutsch/i), H("French", "language", /\bfrench\b/i),
    H("Mandarin", "language", /mandarin|chinese/i), H("Portuguese", "language", /portuguese/i), H("Arabic", "language", /\barabic\b/i),
    H("Hindi", "language", /\bhindi\b/i), H("Vietnamese", "language", /vietnamese/i), H("Korean", "language", /\bkorean\b/i), H("Japanese", "language", /japanese/i), H("ASL", "language", /\basl\b|american sign language/i),
    H("Leadership role", "leader", /\b(president|vice president|captain|co-?founder|founder|chair(man|woman|person)?|team lead|treasurer|officer)\b/i),
    H("Dean's List / honors", "award", /dean'?s list|honors (college|program)|cum laude|president'?s list/i), H("Scholarship", "award", /scholarship|scholar\b/i),
    H("Eagle Scout / Gold Award", "award", /eagle scout|gold award/i), H("National Merit", "award", /national merit/i),
    H("Research experience", "research", /research (assistant|intern|experience|project|lab)|undergraduate research|\breu\b|laboratory of|under (dr|prof)/i),
    H("Past internship", "work", /\bintern(ship)?\b/i), H("Apprenticeship / technician", "work", /apprentic|technician|mechanic\b/i),
    H("Tutoring / TA", "work", /\btutor|teaching assistant|\bta\b(?= for)/i), H("Hospital or clinic experience", "work", /hospital|clinic\b|shadow(ing|ed)|scribe/i),
    H("Volunteering", "work", /volunteer/i), H("Team sport", "team", /varsity|\b(rugby|soccer|baseball|basketball|football|volleyball|lacrosse|hockey|softball|wrestling|water polo)\b|swim (team|coach)|track and field|cross country|\bathlete\b/i),
    H("Fundraising", "leader", /fundrais/i), H("Lifeguard / first aid", "cert", /lifeguard|first aid/i), H("Online certificates", "cert", /\bcs50|coursera|edx\b|udemy|google (data|it) certificate/i),
    H("Competition award", "award", /\b(1st|2nd|3rd|first|second|third) place\b|winner|man of the match|mvp\b|finalist/i)
  ];
  const KIND_NAMES = { team: "Teams and clubs", tool: "Tools and skills", cert: "Certifications", language: "Languages", leader: "Leadership", award: "Awards", research: "Research", work: "Experience" };
  function scan(text) {
    const t = String(text || "").replace(/\s+/g, " ");
    const out = PATTERNS.filter(p => p.re.test(t)).map(p => ({ label: p.label, kind: p.kind }));
    const gpa = t.match(/\bgpa\b[^0-9]{0,12}([34]\.\d{1,2})/i);
    if (gpa && parseFloat(gpa[1]) >= 3.5) out.push({ label: `GPA ${gpa[1]}`, kind: "award" });
    // "Past internship" also fires on the word "internship" in an objective line; only keep it if a role looks real.
    return out.filter(h => h.label !== "Past internship" || /intern(ship)?\s*(,|\||–|-|at|\n)|\bintern\b\s+[A-Z]/.test(text));
  }
  // ---- Contact details for filling applications (resume only) ----
  // Read from the resume text so nobody types them twice. Each value is a best guess the person confirms
  // in Conquer before anything is filled.
  const MON = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
  const STATES = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" ");
  function contact(text, first) {
    const raw = String(text || ""), t = raw.replace(/[ \t]+/g, " ");
    const out = {};
    const email = t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    if (email) out.email = email[0];
    const phone = t.match(/(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/);
    if (phone) { const d = phone[0].replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""); if (d.length === 10) out.phone = `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`; }
    const li = t.match(/linkedin\.com\/in\/[A-Za-z0-9_%-]+/i);
    if (li) out.linkedin = "https://www." + li[0].replace(/^www\./i, "");
    const gh = t.match(/github\.com\/[A-Za-z0-9_-]+/i);
    if (gh) out.github = "https://" + gh[0];
    const web = (t.match(/\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+\.(?:com|net|org|io|dev|me|site|xyz|design|app)(?:\/[^\s,;|)]*)?/gi) || [])
      .find(u => !/linkedin|github|gmail|outlook|yahoo|hotmail|icloud|\.edu|@/i.test(u) && !(out.email || "").toLowerCase().includes(u.toLowerCase()));
    if (web) out.website = /^https?:/i.test(web) ? web : "https://" + web;
    const gpa = t.match(/\bgpa\b[^0-9]{0,15}([0-4]\.\d{1,2})/i);
    if (gpa) out.gpa = gpa[1];
    const grad = raw.match(new RegExp(`(?:bachelor|master|b\\.\\s?s\\.?|b\\.\\s?a\\.?|degree)[^\\n]{0,90}?\\b${MON}\\.?\\s+(20\\d\\d)`, "i")) || t.match(new RegExp(`(?:expected|anticipated|graduat\\w*|class of)[^\\n]{0,30}?\\b${MON}\\.?\\s+(20\\d\\d)`, "i")) || t.match(new RegExp(`\\b${MON}\\.?\\s+(20[2-3]\\d)\\b(?=[^\\n]{0,40}(?:b\\.?s\\.?|bachelor|degree|expected))`, "i"));
    if (grad) { const m = grad[1][0].toUpperCase() + grad[1].slice(1, 3).toLowerCase(); out.graduation = `${m} ${grad[2]}`; }
    if (first) {
      const f = first.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const nm = raw.slice(0, 400).match(new RegExp(`\\b${f}\\s+(?:[A-Z]\\.?\\s+)?([A-Z][A-Za-z'’-]+(?:[ -][A-Z][A-Za-z'’-]+)?)`, "i"));
      if (nm && !/^(resume|curriculum|email|phone|university|college)$/i.test(nm[1])) out.lastName = nm[1].replace(/\b([a-z])/g, c => c.toUpperCase());
    }
    const top = t.slice(0, 500);
    const city = [...top.matchAll(/\b([A-Z][a-zA-Z.]+(?: [A-Z][a-zA-Z.]+){0,2}),\s*([A-Z]{2})\b(?:\s+\d{5})?/g)].find(m => STATES.includes(m[2]));
    if (city) { out.city = city[1]; out.state = city[2]; }
    return out;
  }
  const merge = lists => { const seen = new Set(), out = []; lists.flat().forEach(h => { if (!seen.has(h.label)) { seen.add(h.label); out.push(h); } }); return out; };
  // Skill chips on cards: mark the ones this person showed in their files.
  const TOOL_WORDS = { "SolidWorks": "solidworks", "AutoCAD": "autocad", "MATLAB": "matlab", "Python": "python", "SQL": "sql", "Excel": "excel", "Git": "git", "Figma": "figma",
    "C++": "c++", "Java": "java", "Tableau": "tableau", "GIS": "gis", "Revit": "revit", "Civil 3D": "civil 3d", "CATIA": "catia", "ANSYS / FEA": "fea", "CFD": "cfd",
    "Lab techniques": "lab", "PLC programming": "plc", "BLS / CPR": "bls", "Oscilloscope / lab equipment": "oscilloscope", "Six Sigma": "six sigma", "R": " r ", "SAS": "sas",
    "Machining / CNC": "hands-on", "Arduino": "circuits", "PCB design": "circuits", "3D printing": "build" };
  function hasSkill(highlights, skill) {
    const s = ` ${skill.toLowerCase().replace(/[(),/]/g, " ")} `;
    return (highlights || []).some(h => TOOL_WORDS[h.label] && s.includes(TOOL_WORDS[h.label]));
  }
  // ---- Keeping the file on this device so "About me" can open it ----
  const idb = () => new Promise((res, rej) => {
    const r = indexedDB.open("conquer-files", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  async function keep(id, file) {
    try { const db = await idb(); await new Promise((res, rej) => { const t = db.transaction("files", "readwrite"); t.objectStore("files").put(file, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); return true; }
    catch { return false; }
  }
  async function get(id) {
    try { const db = await idb(); return await new Promise((res, rej) => { const q = db.transaction("files").objectStore("files").get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); }); }
    catch { return null; }
  }
  async function drop(id) { try { const db = await idb(); db.transaction("files", "readwrite").objectStore("files").delete(id); } catch {} }
  return { SLOTS, read, scan, contact, merge, hasSkill, KIND_NAMES, keep, get, drop, renderPdf };
})();
