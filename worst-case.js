// Worst Case: renders pasted HTML under several conditions and measures what breaks.
{
  const { $, esc } = RD;
  const SAMPLE = `<style>
  body { font-family: system-ui; margin: 16px; }
  .card { border: 1px solid #ddd; border-radius: 12px; padding: 16px; }
  .top { display: flex; gap: 12px; align-items: center; }
  .top img { width: 48px; height: 48px; border-radius: 50%; }
  .name { font-weight: 700; font-size: 18px; white-space: nowrap; }
  .role { color: #666; text-align: left; }
  .stats { display: flex; gap: 24px; margin: 16px 0; }
  .stats b { display: block; font-size: 22px; }
  .follow { width: 110px; height: 40px; border: 0; border-radius: 8px;
            background: #1d3fe0; color: #fff; font-size: 15px; }
</style>
<div class="card">
  <div class="top">
    <img alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='100%25' height='100%25' fill='%23ff8f7a'/%3E%3C/svg%3E">
    <div>
      <div class="name">Ana Ruiz</div>
      <div class="role">Product designer</div>
    </div>
  </div>
  <div class="stats">
    <div><b>128</b> posts</div>
    <div><b>4,302</b> followers</div>
  </div>
  <button class="follow">Follow Ana</button>
</div>`;

  const LONG = 'Wolfeschlegelsteinhausen-Featherstonehaugh';
  const ARABIC = 'مرحبا بك في التطبيق الجديد يمكنك متابعة الطلبات والرسائل من هنا'.split(' ');
  const ACCENT = { a: 'ä', e: 'é', i: 'ï', o: 'ö', u: 'ü', A: 'Å', E: 'É', O: 'Ø', U: 'Ü', n: 'ñ', c: 'ç' };
  const inButton = n => n.parentElement.closest('button,a,[role=button]');

  const texts = doc => {
    const walk = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT), out = [];
    while (walk.nextNode()) if (walk.currentNode.data.trim() && !walk.currentNode.parentElement.closest('style')) out.push(walk.currentNode);
    return out;
  };

  const CASES = [
    ['As written', () => {}],
    ['The longest name', doc => {
      // Names look like "Ana Ruiz": one to three words, each with a capital. Fall back to the first short text.
      const free = texts(doc).filter(n => !inButton(n) && /\p{L}/u.test(n.data));
      const names = free.filter(n => /^\p{Lu}[\p{L}.'’-]*(\s\p{Lu}[\p{L}.'’-]*){1,2}$/u.test(n.data.trim()));
      (names.length ? names : free.filter(n => n.data.trim().split(/\s+/).length <= 4).slice(0, 1)).forEach(n => { n.data = LONG; });
    }],
    ['Nothing there yet', doc => texts(doc).forEach(n => { if (!inButton(n)) n.data = ''; })],
    ['Huge numbers', doc => texts(doc).forEach(n => { n.data = n.data.replace(/\d[\d,.]*/g, '1,234,567,890'); })],
    ['A longer language', doc => texts(doc).forEach(n => {
      const t = n.data.trim().replace(/[aeiouAEOUnc]/g, c => ACCENT[c] || c);
      if (/\p{L}/u.test(t)) n.data = t + ' ' + 'ëxträ wörds hérë ägäïn'.slice(0, Math.max(4, Math.ceil(t.length * .45)));
    })],
    ['Right to left', doc => {
      doc.documentElement.dir = 'rtl';
      let k = 0;
      texts(doc).forEach(n => { n.data = n.data.replace(/\p{L}+/gu, () => ARABIC[k++ % ARABIC.length]); });
    }],
    ['Text at 200%', (doc, live) => {
      if (!live) return;
      const all = [...doc.body.querySelectorAll('*')].map(e => [e, parseFloat(doc.defaultView.getComputedStyle(e).fontSize)]);
      all.forEach(([e, s]) => e.style.setProperty('font-size', s * 2 + 'px', 'important'));
    }],
    ['Images fail to load', doc => doc.querySelectorAll('img').forEach(i => { i.removeAttribute('srcset'); i.src = 'data:image/png;base64,broken'; })],
  ];

  const label = e => {
    const c = typeof e.className === 'string' && e.className.trim().split(/\s+/)[0];
    return c ? '.' + c : e.tagName.toLowerCase();
  };

  // Deepest elements first, so a parent isn't blamed for its child.
  const inspect = (doc, name) => {
    const win = doc.defaultView, found = [], blamed = new Set();
    const add = (e, text) => { found.push({ e, text }); for (let p = e; p; p = p.parentElement) blamed.add(p); };
    for (const e of [...doc.body.querySelectorAll('*')].reverse()) {
      if (/^(STYLE|BR|OPTION|SOURCE)$/.test(e.tagName) || e instanceof win.SVGElement) continue;
      const cs = win.getComputedStyle(e);
      if (cs.display === 'none') continue;
      // An element with nothing painted on it only counts as off screen if its contents are.
      const painted = /^(IMG|BUTTON|INPUT|VIDEO|CANVAS)$/.test(e.tagName) || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor) || parseFloat(cs.borderRightWidth) > 0;
      const range = doc.createRange();
      range.selectNodeContents(e);
      const box = (painted ? e : range).getBoundingClientRect();
      if (name === 'Nothing there yet' && e.matches('button,a,[role=button]') && !e.textContent.trim() && !e.getAttribute('aria-label') && !e.querySelector('img,svg')) add(e, 'has no label');
      if (name === 'Images fail to load' && e.tagName === 'IMG' && !e.hasAttribute('alt')) add(e, 'has no alt text, so nothing explains the gap');
      if (name === 'Right to left' && cs.textAlign === 'left' && e.textContent.trim()) add(e, 'stays aligned to the left');
      if (blamed.has(e)) continue;
      if (box.right > win.innerWidth + 1 || box.left < -1) { add(e, `runs ${Math.round(Math.max(box.right - win.innerWidth, -box.left))}px off the screen`); continue; }
      if (cs.display === 'inline' || !e.clientWidth) continue;
      const x = e.scrollWidth - e.clientWidth, y = e.scrollHeight - e.clientHeight, scrolls = v => /auto|scroll/.test(v);
      if (x > 1 && !scrolls(cs.overflowX)) add(e, cs.overflowX === 'visible' ? `text spills out by ${x}px` : `cuts off ${x}px of its content`);
      else if (y > parseFloat(cs.fontSize) * .4 && !scrolls(cs.overflowY) && e.textContent.trim()) add(e, `is ${y}px too short for its text`);
    }
    return found;
  };

  const clean = html => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script,meta,base,iframe,object,embed,link').forEach(e => e.remove());
    return doc;
  };

  const run = () => {
    const html = $('wc-html').value, width = +$('wc-width').value, out = $('wc-out');
    out.innerHTML = CASES.map(([name]) => `<article><h2>${name}</h2><div class="scroll"><iframe title="${name}" sandbox="allow-same-origin" style="width:${width}px"></iframe></div><div class="res"></div></article>`).join('');
    let broken = 0, done = 0;
    [...out.children].forEach((art, i) => {
      const [name, change] = CASES[i], frame = art.querySelector('iframe'), doc = clean(html);
      change(doc, false);
      frame.onload = () => {
        const live = frame.contentDocument, res = art.querySelector('.res');
        if (!live) { res.textContent = 'This browser blocked the preview.'; return; }
        if (name === 'Text at 200%') change(live, true);
        frame.style.height = Math.min(900, Math.max(80, live.documentElement.scrollHeight)) + 'px';
        const list = inspect(live, name);
        list.forEach(({ e }) => { e.style.outline = '3px solid #e0123a'; e.style.outlineOffset = '1px'; });
        res.innerHTML = list.length
          ? `<span class="no">${list.length} ${list.length === 1 ? 'problem' : 'problems'}</span><ul>${list.slice(0, 5).map(p => `<li><b>${esc(label(p.e))}</b> ${esc(p.text)}</li>`).join('')}${list.length > 5 ? `<li>and ${list.length - 5} more</li>` : ''}</ul>`
          : '<span class="ok">No layout problems found</span>';
        if (list.length) broken++;
        if (++done === CASES.length) $('wc-sum').textContent = broken ? `It breaks in ${broken} of ${CASES.length} conditions` : `It holds up in all ${CASES.length} conditions`;
      };
      // Hide the preview's own scrollbars: the measurements already report overflow.
      doc.documentElement.style.scrollbarWidth = 'none';
      frame.srcdoc = '<!DOCTYPE html>' + doc.documentElement.outerHTML;
    });
  };

  RD.field('wc-html', SAMPLE);
  RD.field('wc-width');
  $('wc-html').addEventListener('input', RD.later(run, 500));
  $('wc-width').addEventListener('change', run);
  $('wc-reset').addEventListener('click', () => { RD.set('wc-html', SAMPLE); run(); });
  RD.show['worst-case'] = run;
}
