// Shared helpers, saved fields and page switching. Tools add themselves to RD.show.
const RD = { show: {}, $: id => document.getElementById(id) };

RD.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

RD.icon = ok => ok
  ? '<svg viewBox="0 0 26 26" role="img" aria-label="Pass"><circle cx="13" cy="13" r="12" fill="var(--good)"/><path d="M7.5 13.5l4 4 7-8" fill="none" stroke="var(--bg)" stroke-width="2.6"/></svg>'
  : '<svg viewBox="0 0 26 26" role="img" aria-label="Problem"><circle cx="13" cy="13" r="12" fill="var(--bad)"/><path d="M8.5 8.5l9 9m0-9l-9 9" stroke="var(--bg)" stroke-width="2.6"/></svg>';

RD.checks = list => list.map(c => `<div>${RD.icon(c.ok)}<b>${RD.esc(c.title)}</b><p>${RD.esc(c.text)}</p></div>`).join('');

RD.copy = async (button, text) => {
  const was = button.dataset.label || (button.dataset.label = button.textContent);
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; }
  catch { button.textContent = 'Copy was blocked'; }
  setTimeout(() => { button.textContent = was; }, 1600);
};

RD.later = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };

// Text fields are remembered in this browser only.
{
  const KEY = 'rough-day-fields';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const hot = window.claude?.hot;
  Object.assign(saved, hot?.data?.fields);
  RD.field = (id, start) => {
    const el = RD.$(id);
    if (start !== undefined) el.value = start;
    if (typeof saved[id] === 'string') el.value = saved[id];
    return el;
  };
  const keep = el => {
    if (!el.id || el.type === 'file') return;
    saved[el.id] = el.value;
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
  };
  RD.set = (id, value) => { const el = RD.$(id); el.value = value; keep(el); };
  addEventListener('input', e => keep(e.target));
  hot?.snapshot?.(() => ({ fields: saved }));
}

// Load an image file chosen, dropped or pasted. Returns an object URL.
RD.takeImage = (inputId, view, use) => {
  let last;
  const take = file => {
    if (!file || !file.type.startsWith('image/')) return;
    if (last) URL.revokeObjectURL(last);
    use(last = URL.createObjectURL(file));
  };
  RD.$(inputId).addEventListener('change', e => { take(e.target.files[0]); e.target.value = ''; });
  const el = RD.$('view-' + view);
  el.addEventListener('dragover', e => e.preventDefault());
  el.addEventListener('drop', e => { e.preventDefault(); take(e.dataTransfer.files[0]); });
  addEventListener('paste', e => { if (!el.hidden) take(e.clipboardData?.files[0]); });
};

{
  const tools = [
    ['worst-case', 'Worst Case', 'Paste a component and see it with long names, no data, big text and right-to-left languages.', '<rect x="4" y="12" width="58" height="32" rx="8" fill="var(--blush)" stroke="var(--ink)" stroke-width="3"/><path d="M14 28h76" stroke="var(--blue)" stroke-width="7" stroke-linecap="round"/>'],
    ['squint', 'Squint', 'See a screenshot through blur, glare, a dim screen or colour blindness.', '<path d="M8 28q40-34 80 0q-40 34-80 0z" fill="var(--blush)" stroke="var(--ink)" stroke-width="3"/><circle cx="48" cy="28" r="12" fill="var(--blue)"/>'],
    ['near-pass', 'Near Pass', 'Find the closest version of a brand colour that passes contrast.', '<circle cx="36" cy="28" r="22" fill="var(--coral)"/><circle cx="60" cy="28" r="22" fill="var(--bad)" stroke="var(--bg)" stroke-width="3"/>'],
    ['small-fry', 'Small Fry', 'Preview an app icon in tabs, home screens and notifications, at true size.', '<rect x="4" y="4" width="48" height="48" rx="12" fill="var(--blue)"/><rect x="62" y="28" width="24" height="24" rx="6" fill="var(--blue)"/><rect x="90" y="46" width="6" height="6" fill="var(--blue)"/>'],
    ['sorry-state', 'Sorry State', 'Check an error message for blame, jargon and dead ends, then rewrite it.', '<path d="M8 8h80v32H40L26 52V40H8z" fill="var(--blush)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/><path d="M48 15v10" stroke="var(--bad)" stroke-width="5" stroke-linecap="round"/><circle cx="48" cy="33" r="3" fill="var(--bad)"/>'],
  ];
  RD.$('tool-list').innerHTML = tools.map(([id, name, text, art]) => `<a href="#${id}"><h2>${name}</h2><p>${text}</p><svg viewBox="0 0 96 56" aria-hidden="true">${art}</svg></a>`).join('');

  const go = () => {
    const id = tools.some(t => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'home';
    document.querySelectorAll('.view').forEach(v => { v.hidden = v.id !== 'view-' + id; });
    document.querySelectorAll('nav a').forEach(a => a.hash === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    RD.show[id]?.();
    scrollTo(0, 0);
  };
  addEventListener('hashchange', go);
  addEventListener('load', go);
}
