/* Conquer Apply background
   - The keyboard shortcut and the Fill button on application pages (from AutoInternship).
   - The apply queue: Conquer sends the jobs you picked; this opens each application, fills it from your
     Conquer info once the page has loaded (and again on each step of multi-step forms), and shows a review
     panel. It never presses Submit. You check the page, submit it yourself, and mark it in the panel. */
importScripts('runner.js');

const CONQUER_URL = 'https://claudiovilchis12.github.io/conquer/beta/';
// Test builds add localhost to host_permissions (scripts/build_extension.py --test).
const TEST = (chrome.runtime.getManifest().host_permissions || []).some((h) => h.includes('localhost'));
const SUPPORTED = /(^|\.)(greenhouse\.io|lever\.co|ashbyhq\.com|myworkdayjobs\.com|myworkday\.com|myworkdaysite\.com|smartrecruiters\.com|workable\.com|icims\.com|jobvite\.com|bamboohr\.com|oraclecloud\.com)$/;
function canFill(url) {
  try {
    const u = new URL(url);
    if (TEST && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')) return true;
    return u.protocol === 'https:' && SUPPORTED.test(u.hostname);
  } catch (_) { return false; }
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') chrome.tabs.create({ url: CONQUER_URL });
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'fill-page' || !tab || tab.id == null) return;
  try {
    const r = await runFill(tab.id, { job: await jobForTab(tab.id) });
    badge(tab.id, String(r.filled), '#1E7B4E');
  } catch (_) {
    badge(tab.id, '!', '#A8650A');
  }
});

// The Fill button (bridge.js) asks here after a real click. It fills only the frame that asked.
// On a queued application it also attaches your Conquer resume; elsewhere it doesn't.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'autointernship:fill' || !sender.tab) return false;
  (async () => {
    const { settings } = await chrome.storage.local.get('settings');
    if (settings && settings.fillButton === false) return reply({ ok: false, error: 'The Fill button is turned off on the Conquer Apply info page.' });
    const job = await jobForTab(sender.tab.id);
    const r = await runFill(sender.tab.id, { frameId: sender.frameId, skipResume: !job, job });
    badge(sender.tab.id, String(r.filled), '#1E7B4E');
    reply({ ok: true, ...r });
  })().catch((err) => reply({ ok: false, error: String((err && err.message) || err) }));
  return true;
});

// iCIMS forms in a frame (from AutoInternship): a link to open the form on its own page.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'autointernship:framed-form' || !sender.tab || !sender.frameId) return false;
  let url;
  try { url = new URL(sender.url); } catch (_) { return false; }
  if (url.protocol !== 'https:' || !/\.icims\.com$/.test(url.hostname) || !url.pathname.startsWith('/forms')) return false;
  chrome.tabs.sendMessage(sender.tab.id, { type: 'autointernship:open-frame', url: url.href }, { frameId: 0 })
    .then((r) => reply({ ok: !!(r && r.ok) }), () => reply({ ok: false }));
  return true;
});

function badge(tabId, text, color) {
  chrome.action.setBadgeBackgroundColor({ tabId, color });
  chrome.action.setBadgeText({ tabId, text });
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }), 6000);
}

/* ---------- Apply queue ---------- */
// conquerQueue: { items: [{ id, url, title, company, status, filled, left, tabId, at }], current, startedAt }
// status: waiting → open → filled → submitted | skipped
const getQ = async () => (await chrome.storage.local.get('conquerQueue')).conquerQueue || null;
const putQ = (q) => chrome.storage.local.set({ conquerQueue: q });

async function jobForTab(tabId) {
  const q = await getQ();
  const it = q && q.items.find((x) => x.tabId === tabId);
  return it ? { company: it.company, title: it.title } : null;
}

async function startQueue(jobs) {
  const list = (Array.isArray(jobs) ? jobs : []).filter((j) => j && typeof j.url === 'string' && /^https?:/.test(j.url)).slice(0, 50);
  if (!list.length) return { ok: false, error: 'No applications to open.' };
  const old = await getQ();
  const before = new Map(((old && old.items) || []).map((x) => [x.id, x]));
  const items = list.map((j) => {
    const prev = before.get(String(j.id));
    const done = prev && (prev.status === 'submitted');
    return { id: String(j.id), url: j.url, title: String(j.title || ''), company: String(j.company || ''), status: done ? 'submitted' : 'waiting', filled: prev ? prev.filled || 0 : 0, left: prev ? prev.left || 0 : 0, tabId: null, at: prev ? prev.at || 0 : 0 };
  });
  const q = { items, current: -1, startedAt: Date.now() };
  await putQ(q);
  return openNext(q);
}

async function openItem(q, i) {
  const it = q.items[i];
  const tab = await chrome.tabs.create({ url: it.url, active: true });
  it.tabId = tab.id;
  if (it.status === 'waiting') it.status = 'open';
  it.at = Date.now();
  q.current = i;
  await putQ(q);
  return { ok: true, opened: it.id, fills: canFill(it.url) };
}

async function openNext(q) {
  q = q || (await getQ());
  if (!q) return { ok: false, error: 'No queue.' };
  const i = q.items.findIndex((x, k) => k > q.current && x.status === 'waiting');
  const j = i >= 0 ? i : q.items.findIndex((x) => x.status === 'waiting');
  if (j < 0) { q.current = -1; await putQ(q); return { ok: true, done: true }; }
  return openItem(q, j);
}

async function openOne(id) {
  const q = await getQ();
  const i = q ? q.items.findIndex((x) => x.id === String(id)) : -1;
  if (i < 0) return { ok: false, error: 'That application is not in the queue.' };
  return openItem(q, i);
}

const timers = new Map();
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.status !== 'complete' && !info.url) return;
  clearTimeout(timers.get(tabId));
  // Forms build themselves after load; wait a moment, longer when only the address changed (one-page apps).
  timers.set(tabId, setTimeout(() => fillQueued(tabId, tab && tab.url).catch(() => {}), info.url ? 2500 : 1500));
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const q = await getQ();
  const it = q && q.items.find((x) => x.tabId === tabId);
  if (it) { it.tabId = null; await putQ(q); }
});

async function fillQueued(tabId, url) {
  const q = await getQ();
  const i = q ? q.items.findIndex((x) => x.tabId === tabId) : -1;
  if (i < 0) return;
  const it = q.items[i];
  let r = null;
  if (canFill(url || it.url)) {
    r = await runFill(tabId, { job: { company: it.company, title: it.title } });
    it.filled = Math.max(it.filled || 0, r.filled);
    it.left = r.left;
    if (it.status === 'open' || it.status === 'waiting') it.status = 'filled';
    it.at = Date.now();
    await putQ(q);
  }
  await showPanel(tabId, q, i, r, canFill(url || it.url));
}

async function showPanel(tabId, q, i, r, fills) {
  const it = q.items[i];
  const data = {
    index: i + 1, total: q.items.length, company: it.company, title: it.title, status: it.status, fills,
    filled: r ? r.filled : 0, left: r ? r.left : 0, resume: r ? r.resume : null,
    more: q.items.some((x, k) => k !== i && x.status === 'waiting'),
  };
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['panel.js'] });
    await chrome.scripting.executeScript({ target: { tabId }, func: (d) => globalThis.__conquerPanel && globalThis.__conquerPanel.show(d), args: [data] });
  } catch (_) { /* a page we can't touch: the status still shows in Conquer */ }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || typeof msg.type !== 'string' || !msg.type.startsWith('conquer:')) return false;
  (async () => {
    // From the Conquer page (through conquer-link.js).
    if (msg.type === 'conquer:start') return reply(await startQueue(msg.jobs));
    if (msg.type === 'conquer:open') return reply(await openOne(msg.id));
    // From the review panel on an application page (only real clicks reach here; see panel.js).
    if (msg.type === 'conquer:panel' && sender.tab) {
      const q = await getQ();
      const i = q ? q.items.findIndex((x) => x.tabId === sender.tab.id) : -1;
      if (i < 0) return reply({ ok: false, error: 'This page is not in your Conquer queue.' });
      const it = q.items[i];
      if (msg.action === 'fill') { await fillQueued(sender.tab.id, sender.tab.url); return reply({ ok: true }); }
      if (msg.action === 'submitted') { it.status = 'submitted'; it.at = Date.now(); }
      if (msg.action === 'skip') { it.status = 'skipped'; it.at = Date.now(); }
      if (msg.action === 'undo') { it.status = 'filled'; it.at = Date.now(); await putQ(q); return reply({ ok: true }); }
      await putQ(q);
      if (msg.action === 'skip' || msg.action === 'next') return reply(await openNext(q));
      return reply({ ok: true });
    }
    reply({ ok: false, error: 'Unknown request.' });
  })().catch((err) => reply({ ok: false, error: String((err && err.message) || err) }));
  return true;
});
