/* Conquer review panel: shown on each application the queue opens.
   It tells you what was filled and asks you to check the page and submit it yourself.
   Its buttons work only on real clicks (event.isTrusted), so the page's own scripts can't press them.
   It lives in a shadow root so the page's styles don't change it. */
(() => {
  if (globalThis.__conquerPanel) return;
  let host = null;
  let shadow = null;
  let minimized = false;

  const css = `
    :host { all: initial; }
    .p { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; width: 320px; max-width: calc(100vw - 32px);
      background: #fff; color: #0E2240; border-radius: 14px; box-shadow: 0 10px 30px rgba(14,34,64,.28);
      font: 14px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; overflow: hidden; }
    .h { display: flex; align-items: center; gap: 8px; background: #0E2240; color: #fff; padding: 10px 12px; }
    .h b { flex: 1; font-size: 13px; letter-spacing: .01em; }
    .dot { width: 10px; height: 10px; border-radius: 50%; background: #FFC72C; }
    .x { all: unset; cursor: pointer; color: #fff; padding: 2px 6px; border-radius: 6px; font-size: 13px; }
    .x:focus-visible, button:focus-visible { outline: 3px solid #FFC72C; outline-offset: 2px; }
    .b { padding: 12px; }
    .t { font-weight: 700; font-size: 15px; margin: 0 0 2px; }
    .s { color: #475569; margin: 0 0 10px; }
    .k { display: flex; gap: 8px; margin: 0 0 10px; flex-wrap: wrap; }
    .k span { border-radius: 8px; padding: 4px 8px; font-size: 12.5px; font-weight: 600; }
    .g { background: #E7F6EE; color: #0B6B39; border: 2px solid #1E9E5A; }
    .a { background: #FFF6E0; color: #7A4B00; border: 2px dashed #E0A020; }
    ol { margin: 0 0 12px; padding-left: 18px; color: #1E293B; }
    li { margin: 2px 0; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; }
    button.btn { all: unset; cursor: pointer; text-align: center; padding: 9px 12px; border-radius: 10px; font-weight: 700; font-size: 13.5px;
      border: 2px solid #0E2240; color: #0E2240; flex: 1 1 auto; min-height: 20px; }
    button.pri { background: #0E2240; color: #fff; }
    button.q { border-color: transparent; color: #475569; text-decoration: underline; flex: 0 0 auto; }
    .note { font-size: 12.5px; color: #475569; margin: 10px 0 0; }
    .done { color: #0B6B39; font-weight: 700; }
    .mini .b { display: none; }
  `;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  function send(action, btn) {
    if (btn) btn.disabled = true;
    return chrome.runtime.sendMessage({ type: 'conquer:panel', action }).catch(() => null);
  }

  function show(d) {
    if (!host || !host.isConnected) {
      host = document.createElement('div');
      host.setAttribute('data-conquer-panel', '');
      shadow = host.attachShadow({ mode: 'open' });
      document.documentElement.appendChild(host);
    }
    const submitted = d.status === 'submitted';
    shadow.innerHTML = `<style>${css}</style>
      <div class="p ${minimized ? 'mini' : ''}" role="region" aria-label="Conquer application check">
        <div class="h"><span class="dot"></span><b>Conquer · application ${d.index} of ${d.total}</b>
          <button class="x" data-a="min" aria-label="${minimized ? 'Show' : 'Hide'} the Conquer panel">${minimized ? 'Show' : 'Hide'}</button></div>
        <div class="b">
          <p class="t">${esc(d.title)}</p><p class="s">${esc(d.company)}</p>
          ${d.fills ? `<div class="k"><span class="g">${d.filled} filled from Conquer</span>${d.left ? `<span class="a">${d.left} left for you</span>` : ''}</div>` : `<p class="s">Conquer can't fill this site, so fill it in yourself. Your info is on the Conquer Apply info page (extension icon → Edit info).</p>`}
          ${submitted ? `<p class="done">Marked as submitted.${d.more ? '' : ' That was the last one: Conquer shows the full list.'}</p>` : `<ol>
            <li>Read every field. Green = filled from your info.</li>
            <li>Fill the amber ones and read any written answers.</li>
            ${d.resume ? `<li>Your resume (${esc(d.resume)}) is attached.</li>` : ''}
            <li>Submit on this page yourself, then tell Conquer.</li></ol>`}
          <div class="row">
            ${submitted ? `<button class="btn" data-a="undo">Not submitted yet</button>` : `<button class="btn pri" data-a="submitted">I submitted it</button>`}
            ${d.more ? `<button class="btn" data-a="${submitted ? 'next' : 'skip'}">${submitted ? 'Next application' : 'Skip for now'}</button>` : (submitted ? '' : `<button class="btn" data-a="skip">Skip</button>`)}
          </div>
          <div class="row" style="margin-top:6px">${d.fills ? `<button class="btn q" data-a="fill">Fill again (next step of the form)</button>` : ''}</div>
          <p class="note">Conquer never presses Submit for you.</p>
        </div>
      </div>`;
    shadow.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', async (e) => {
      if (!e.isTrusted) return;
      const a = b.getAttribute('data-a');
      if (a === 'min') { minimized = !minimized; show(d); return; }
      await send(a, b);
      if (a === 'submitted') show({ ...d, status: 'submitted' });
      else if (a === 'undo') show({ ...d, status: 'filled' });
      else if (a === 'skip') { host.remove(); host = null; }
    }));
  }

  globalThis.__conquerPanel = { show };
})();
