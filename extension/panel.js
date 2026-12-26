// The panel beside the page. It lives in a shadow root so the site's styles can't reach it.
(() => {
  const RD = globalThis.RoughDay;
  if (RD.toggle) { RD.toggle(); return; }

  const h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e && k !== 'style' ? e[k] = v : e.setAttribute(k, v);
    e.append(...kids.filter(x => x !== null && x !== undefined));
    return e;
  };
  const CSS = `
:host{all:initial}
*{box-sizing:border-box}
[hidden]{display:none!important}
#lens,#glare{position:fixed;inset:0;pointer-events:none}
aside{position:fixed;top:12px;bottom:12px;right:12px;width:340px;max-width:calc(100vw - 24px);display:flex;flex-direction:column;background:#fff;color:#341018;border:3px solid #341018;border-radius:20px;overflow:hidden;font:15px/1.45 system-ui,sans-serif;text-align:left;direction:ltr;box-shadow:0 6px 0 rgb(52 16 24/.25)}
aside.left{right:auto;left:12px}
header{display:flex;align-items:center;gap:6px;background:#ff8f7a;padding:10px 10px 10px 16px}
h1{font:700 21px/1.1 system-ui,sans-serif;margin:0;flex:1}
main{overflow-y:auto;overscroll-behavior:contain;padding:16px;display:grid;gap:12px;align-content:start}
h2{font:700 17px/1.2 system-ui,sans-serif;margin:12px 0 0}
p{margin:0}
button{font:600 15px/1.2 system-ui,sans-serif;color:#341018;background:#ffe9e2;border:0;border-radius:20px;min-height:40px;padding:8px 14px;cursor:pointer}
button:hover{background:#ffd3c8}
button:focus-visible{outline:3px solid #1d3fe0;outline-offset:2px}
button:disabled{opacity:.6;cursor:default}
button[aria-pressed=true]{background:#ff8f7a}
.go{background:#1d3fe0;color:#fff;min-height:46px;font-size:16px}
.go:hover{background:#1733bb}
.plain{background:none;padding:8px 10px}
.row{display:flex;flex-wrap:wrap;gap:8px}
.test{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;border-radius:12px;text-align:left}
.bad{color:#b3122e;font-weight:700}.ok{color:#1d3fe0;font-weight:700}
button[aria-pressed=true] .bad,button[aria-pressed=true] .ok{color:#341018}
ul{list-style:none;margin:6px 0 4px;padding:0;display:grid;gap:4px}
li button{width:100%;text-align:left;font-weight:400;background:none;border-radius:10px;min-height:0;padding:7px 10px;overflow-wrap:anywhere}
.note{font-size:14px;color:#75505a}
.pair{display:grid;gap:8px;border:2px solid #e6c5bd;border-radius:12px;padding:10px}
.sw{display:grid;grid-template-columns:1fr 1fr;border-radius:8px;overflow:hidden;font-weight:600}
.sw span{padding:9px 10px}
.sum{font:700 19px/1.2 system-ui,sans-serif}`;

  const host = h('rough-day-panel');
  host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647';
  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(CSS);
  root.adoptedStyleSheets = [sheet];

  // ---- Tests
  const results = new Map(), rows = new Map();
  const summary = h('p', { className: 'sum', role: 'status' }), go = h('button', { className: 'go', onclick: runAll }, 'Run all tests');
  const tests = h('div', { style: 'display:grid;gap:6px' });
  let busy = false;

  const locate = e => {
    if (e === document.documentElement) { scrollTo({ left: e.scrollWidth, behavior: 'smooth' }); return; }
    e.scrollIntoView({ block: 'center', inline: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    e.animate([{ backgroundColor: '#ff8f7a' }, {}], 1200);
  };
  const paint = id => {
    const { button, tag, list } = rows.get(id), r = results.get(id), on = RD.showing() === id;
    button.setAttribute('aria-pressed', on);
    tag.className = !r ? '' : r.problems.length ? 'bad' : 'ok';
    const places = r ? r.problems.reduce((n, p) => n + p.els.length, 0) : 0;
    tag.textContent = !r ? 'Try it' : r.note ? 'Skipped' : places ? `${places} ${places === 1 ? 'break' : 'breaks'}` : 'Holds up';
    list.replaceChildren();
    if (r?.note) list.append(h('li', { className: 'note' }, r.note));
    if (!on) return;
    if (!places) list.append(h('li', { className: 'note' }, 'Nothing new broke in the text we could measure.'));
    r.problems.slice(0, 12).forEach(p => {
      let i = 0;
      const more = p.els.length - 1;
      list.append(h('li', {}, h('button', { title: 'Show it on the page', onclick: () => locate(p.els[i++ % p.els.length]) }, h('b', {}, `“${p.text}”`), ` ${p.say}${more ? `, and ${more} more like it` : ''}`)));
    });
    if (r.problems.length > 12) list.append(h('li', { className: 'note' }, `and ${r.problems.length - 12} more kinds of break`));
  };
  const paintAll = () => RD.TESTS.forEach(t => paint(t.id));
  const show = async id => {
    if (busy) return;
    if (RD.showing() === id) { RD.restore(); paintAll(); return; }
    busy = true;
    try { const r = await RD.run(id); if (r) results.set(id, r); } finally { busy = false; }
    paintAll();
  };
  async function runAll() {
    if (busy) return;
    busy = true; go.disabled = true;
    const x = scrollX, y = scrollY;
    try {
      for (const t of RD.TESTS) {
        summary.textContent = `Trying: ${t.name.toLowerCase()}`;
        const r = await RD.run(t.id);
        if (r) results.set(t.id, r);
        RD.restore();
        paint(t.id);
      }
      checkContrast();
    } finally { RD.restore(); busy = false; go.disabled = false; go.textContent = 'Run again'; scrollTo(x, y); }
    paintAll();
    const ran = [...results.values()].filter(r => !r.note), broke = ran.filter(r => r.problems.length).length;
    summary.textContent = broke ? `This page breaks in ${broke} of ${ran.length} tests` : `This page holds up in all ${ran.length} tests`;
    copy.hidden = false;
  }
  RD.TESTS.forEach(t => {
    const tag = h('span', {}, 'Try it'), button = h('button', { className: 'test', 'aria-pressed': 'false', onclick: () => show(t.id) }, t.name, tag), list = h('ul');
    rows.set(t.id, { button, tag, list });
    tests.append(h('div', {}, button, list));
  });

  // ---- Contrast
  const colours = h('div', { style: 'display:grid;gap:10px' });
  let last = null;
  const shown = r => (Math.floor(r * 100) / 100).toFixed(2);
  function checkContrast() {
    last = RD.contrast();
    paintAll();
    const places = last.fails.reduce((n, p) => n + p.els.length, 0);
    colours.replaceChildren(h('p', { className: places ? 'bad' : 'ok' }, places ? `${places} of ${last.checked} pieces of text are too faint` : `All ${last.checked} pieces of text we could check pass`));
    last.fails.slice(0, 8).forEach(p => {
      let i = 0;
      const fg = RD.hex(p.fg), bg = RD.hex(p.bg), sw = h('div', { className: 'sw' }, h('span', { style: `background:${bg};color:${fg}` }, fg, h('br'), `${shown(p.ratio)} to 1`));
      const acts = h('div', { className: 'row' }, h('button', { onclick: () => locate(p.els[i++ % p.els.length]) }, p.els.length === 1 ? 'Show it' : `Show ${p.els.length} places`));
      if (p.fix) {
        const to = RD.hex(p.fix);
        sw.append(h('span', { style: `background:${bg};color:${to}` }, to, h('br'), `${shown(RD.ratio(p.fix, p.bg))} to 1`));
        acts.append(h('button', { onclick: e => { RD.fix(p); e.currentTarget.textContent = 'Tried on page'; e.currentTarget.disabled = true; undoFix.hidden = false; } }, 'Try the fix'));
      }
      colours.append(h('div', { className: 'pair' }, h('p', {}, `“${p.text}”`), sw, acts));
    });
    if (last.fails.length > 8) colours.append(h('p', { className: 'note' }, `and ${last.fails.length - 8} more colour pairs`));
    if (last.unsure) colours.append(h('p', { className: 'note' }, `${last.unsure} pieces of text sit on pictures, gradients or see-through layers. Check those by eye.`));
    colours.append(undoFix);
    undoFix.hidden = true;
  }
  const undoFix = h('button', { hidden: true, onclick: () => { RD.unfix(); checkContrast(); } }, 'Undo the colour fixes');

  // ---- Ways of seeing. Colour vision matrices: Machado, Oliveira and Fernandes, 2009.
  const EYES = {
    Protanopia: '.152286 1.052583 -.204868 0 0 .114503 .786281 .099216 0 0 -.003882 -.048116 1.051998 0 0 0 0 0 1 0',
    Deuteranopia: '.367322 .860646 -.227968 0 0 .280085 .672501 .047413 0 0 -.01182 .04294 .968881 0 0 0 0 0 1 0',
    Tritanopia: '1.255528 -.076749 -.178779 0 0 -.078411 .930809 .147602 0 0 .004733 .691367 .3039 0 0 0 0 0 1 0',
  };
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute';
  for (const [name, values] of Object.entries(EYES)) {
    const f = document.createElementNS(NS, 'filter'), m = document.createElementNS(NS, 'feColorMatrix');
    f.id = 'rd-' + name; m.setAttribute('type', 'matrix'); m.setAttribute('values', values); f.append(m); svg.append(f);
  }
  const lens = h('div', { id: 'lens' }), glare = h('div', { id: 'glare', hidden: true });
  glare.style.background = 'linear-gradient(115deg,rgb(255 255 255/.15) 20%,rgb(255 255 255/.65) 52%,rgb(255 255 255/.25) 80%)';
  const VIEWS = { Blurred: 'blur(6px)', 'In sunlight': 'contrast(.65) brightness(1.2)', 'Dim screen': 'brightness(.35)', 'No colour': 'grayscale(1)', ...Object.fromEntries(Object.keys(EYES).map(n => [n, `url(#rd-${n})`])) };
  let view = null;
  const views = h('div', { className: 'row' });
  const look = name => {
    view = name === view ? null : name;
    lens.style.backdropFilter = view ? VIEWS[view] : 'none';
    glare.hidden = view !== 'In sunlight';
    [...views.children].forEach(b => b.setAttribute('aria-pressed', b.textContent === view));
  };
  Object.keys(VIEWS).forEach(n => views.append(h('button', { 'aria-pressed': 'false', onclick: () => look(n) }, n)));

  // ---- Report, close, assemble
  const report = () => {
    const out = [`Rough Day report for ${location.origin}${location.pathname}`, summary.textContent, ''];
    RD.TESTS.forEach(t => {
      const r = results.get(t.id);
      if (!r) return;
      out.push(`${t.name}: ${r.note || (r.problems.length ? '' : 'holds up')}`.trim());
      r.problems.forEach(p => out.push(`- "${p.text}" ${p.say}${p.els.length > 1 ? ` (${p.els.length} places)` : ''}`));
    });
    if (last) { out.push('', `Contrast: ${last.fails.length ? '' : 'passes'}`.trim()); last.fails.forEach(p => out.push(`- ${RD.hex(p.fg)} on ${RD.hex(p.bg)} is ${shown(p.ratio)} to 1, needs ${p.need}${p.fix ? `, nearest pass ${RD.hex(p.fix)}` : ''} (${p.els.length} places)`)); }
    return out.join('\n');
  };
  const copy = h('button', { hidden: true, onclick: async () => {
    try { await navigator.clipboard.writeText(report()); copy.textContent = 'Copied'; } catch { copy.textContent = 'Copy was blocked'; }
    setTimeout(() => { copy.textContent = 'Copy the report'; }, 1600);
  } }, 'Copy the report');
  const close = () => { RD.restore(); RD.unfix(); if (view) look(view); host.remove(); };
  const panel = h('aside', { role: 'complementary', 'aria-label': 'Rough Day' },
    h('header', {}, h('h1', {}, 'Rough Day'), h('button', { className: 'plain', onclick: () => panel.classList.toggle('left') }, 'Move'), h('button', { className: 'plain', onclick: close }, 'Close')),
    h('main', {}, summary, go, copy, tests,
      h('h2', {}, 'See it as others do'), views,
      h('h2', {}, 'Contrast'), h('button', { onclick: () => { if (!busy) checkContrast(); } }, 'Check the colours'), colours,
      h('p', { className: 'note' }, "Changes are only on your screen and go away when you close this. Text inside frames, web components and editors isn't tested.")));
  summary.textContent = 'How does this page cope on a bad day?';
  root.append(svg, lens, glare, panel);
  RD.toggle = () => {
    if (host.isConnected) { close(); return; }
    paintAll();
    document.documentElement.append(host);
  };
  RD.report = report;
  RD.toggle();
})();
