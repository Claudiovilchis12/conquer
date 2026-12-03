/* Conquer link
   Runs only on the Conquer site. It's how Conquer and this extension talk:
     page → extension:  hello, sync {profile, resume}, start {jobs}, open {id}
     extension → page:  ready {version, hasProfile, queue}, synced, started, queue {queue}, error
   Messages go through window.postMessage on this page only (same window, same origin), so no other
   site can send them. Your info stays in this browser: Conquer hands it to the extension, and the
   extension uses it only to fill the application pages you pick. */
(() => {
  if (window.__conquerLink) return;
  window.__conquerLink = true;

  const ME = 'conquer-apply';
  const PAGE = 'conquer-page';
  const post = (msg) => window.postMessage({ source: ME, ...msg }, location.origin);

  async function status() {
    const { profile, resume, conquerQueue } = await chrome.storage.local.get(['profile', 'resume', 'conquerQueue']);
    return {
      version: chrome.runtime.getManifest().version,
      hasProfile: !!(profile && (profile.firstName || profile.email)),
      resumeName: resume ? resume.name : null,
      queue: conquerQueue || null,
    };
  }

  // Conquer's answers win for every field it sends. Saved answers Conquer wrote earlier are replaced;
  // ones you added yourself on the extension's info page are kept.
  function merge(old, incoming) {
    const out = { ...(old || {}) };
    for (const [k, v] of Object.entries(incoming || {})) {
      if (k === 'savedAnswers') continue;
      if (Array.isArray(v) ? v.length : String(v ?? '').trim() !== '') out[k] = v;
    }
    const mine = ((old && old.savedAnswers) || []).filter((a) => !a.fromConquer);
    out.savedAnswers = [...((incoming && incoming.savedAnswers) || []).map((a) => ({ ...a, fromConquer: true })), ...mine];
    return out;
  }

  const MAX_RESUME = 6 * 1024 * 1024; // base64 characters, about 4.5 MB of file

  window.addEventListener('message', async (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    const m = e.data;
    if (!m || m.source !== PAGE || typeof m.type !== 'string') return;
    try {
      if (m.type === 'hello') {
        post({ type: 'ready', ...(await status()) });
      } else if (m.type === 'sync') {
        if (!m.profile || typeof m.profile !== 'object') throw new Error('No info came from Conquer.');
        const { profile } = await chrome.storage.local.get('profile');
        const set = { profile: merge(profile, m.profile) };
        if (m.resume && typeof m.resume.data === 'string' && m.resume.data.length < MAX_RESUME) {
          set.resume = { name: String(m.resume.name || 'resume.pdf'), type: String(m.resume.type || 'application/pdf'), size: Number(m.resume.size) || 0, data: m.resume.data };
        }
        await chrome.storage.local.set(set);
        post({ type: 'synced', ok: true, ...(await status()) });
      } else if (m.type === 'start' || m.type === 'open') {
        const r = await chrome.runtime.sendMessage({ type: `conquer:${m.type}`, jobs: m.jobs, id: m.id });
        post({ type: 'started', ...(r || {}) });
      }
    } catch (err) {
      post({ type: 'error', error: String((err && err.message) || err) });
    }
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.conquerQueue) post({ type: 'queue', queue: changes.conquerQueue.newValue || null });
  });

  status().then((s) => post({ type: 'ready', ...s }));
})();
