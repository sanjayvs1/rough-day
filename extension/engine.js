// Changes the open page, measures what breaks, and puts everything back.
globalThis.RoughDay ??= (() => {
  const LONG = 'Wolfeschlegelsteinhausen-Featherstonehaugh';
  const ARABIC = 'مرحبا بك في التطبيق الجديد يمكنك متابعة الطلبات والرسائل من هنا'.split(' ');
  const ACCENT = { a: 'ä', e: 'é', i: 'ï', o: 'ö', u: 'ü', A: 'Å', E: 'É', O: 'Ø', U: 'Ü', n: 'ñ', c: 'ç' };
  const NAME = /^\p{Lu}[\p{L}.'’-]+(\s\p{Lu}[\p{L}.'’-]*){1,2}$/u;
  const NUMBER = /^[^\p{L}\d]{0,3}\d[\d,.]*\s?[kKmMbB%+]?(\s\p{L}+)?$/u;
  const SKIP = 'script,style,noscript,textarea,select,template,svg,math,iframe,[contenteditable]:not([contenteditable=false])';
  const PERSON = 'a[rel~=author],a[href*="/user"],a[href*="/u/"],a[href*="/@"],[class*=author i],[class*=username i]';
  const LIMIT = 8000;

  // ---- Reversible edits
  const undoer = () => {
    let list = [];
    return {
      text(n, v) { const was = n.data; if (was === v) return; n.data = v; list.push(() => { if (n.data === v) n.data = was; }); },
      attr(e, k, v) { const was = e.getAttribute(k); v === null ? e.removeAttribute(k) : e.setAttribute(k, v); list.push(() => was === null ? e.removeAttribute(k) : e.setAttribute(k, was)); },
      css(e, k, v) {
        const had = e.hasAttribute('style'), was = e.style.getPropertyValue(k), pr = e.style.getPropertyPriority(k);
        e.style.setProperty(k, v, 'important');
        list.push(() => { was ? e.style.setProperty(k, was, pr) : e.style.removeProperty(k); if (!had && !e.getAttribute('style')) e.removeAttribute('style'); });
      },
      undo() { list.reverse().forEach(f => f()); list = []; },
    };
  };

  const textNodes = () => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.nodeType === 1 ? (n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP) : n.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP,
    });
    const out = [];
    while (out.length < LIMIT && walk.nextNode()) out.push(walk.currentNode);
    return out;
  };
  const visible = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
  // Swap the words but keep the spaces around them.
  const swap = (ed, n, v) => ed.text(n, n.data.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a, b) => a + v + b));

  const TESTS = [
    { id: 'names', name: 'Long names', none: 'No names found on this page', run(ed) {
      const hit = textNodes().filter(n => {
        const t = n.data.trim(), p = n.parentElement;
        if (p.closest('nav,button,h1')) return false;
        return NAME.test(t) || (/^@?[\w.-]{2,30}$/.test(t) && !/^\d+$/.test(t) && p.closest(PERSON));
      });
      hit.forEach(n => swap(ed, n, LONG));
      return hit.length;
    } },
    { id: 'numbers', name: 'Huge numbers', none: 'No standalone numbers found on this page', run(ed) {
      const hit = textNodes().filter(n => NUMBER.test(n.data.trim()));
      hit.forEach(n => ed.text(n, n.data.replace(/\d[\d,.]*/, '1,234,567,890')));
      return hit.length;
    } },
    { id: 'language', name: 'A longer language', none: 'No text found on this page', run(ed) {
      const hit = textNodes().filter(n => /\p{L}{2}/u.test(n.data));
      hit.forEach(n => {
        const t = n.data.trim(), extra = 'ëxträ wörds hérë '.repeat(Math.ceil(t.length / 40) + 1);
        swap(ed, n, t.replace(/[aeiouAEOUnc]/g, c => ACCENT[c] || c) + ' ' + extra.slice(0, Math.max(3, Math.ceil(t.length * .4))).trim());
      });
      return hit.length;
    } },
    { id: 'rtl', name: 'Right to left', none: 'No text found on this page', run(ed) {
      let k = 0;
      const hit = textNodes().filter(n => /\p{L}/u.test(n.data));
      ed.attr(document.documentElement, 'dir', 'rtl');
      hit.forEach(n => ed.text(n, n.data.replace(/\p{L}+/gu, () => ARABIC[k++ % ARABIC.length])));
      return hit.length;
    } },
    { id: 'big', name: 'Text at 200%', none: 'No text found on this page', run(ed) {
      const els = [...new Set(textNodes().map(n => n.parentElement))].map(e => [e, parseFloat(getComputedStyle(e).fontSize)]);
      els.forEach(([e, s]) => ed.css(e, 'font-size', s * 2 + 'px'));
      return els.length;
    } },
    { id: 'images', name: 'Images fail to load', none: 'No images found on this page', run(ed) {
      const imgs = [...document.body.querySelectorAll('img')];
      imgs.forEach(i => {
        i.closest('picture')?.querySelectorAll('source').forEach(s => ed.attr(s, 'srcset', ''));
        if (i.hasAttribute('srcset')) ed.attr(i, 'srcset', null);
        ed.attr(i, 'src', 'data:image/png;base64,broken');
      });
      return imgs.length;
    } },
  ];

  // ---- Measuring
  const SAY = {
    cut: p => `loses ${p}px of its text`, cutY: p => `loses ${p}px off the bottom`,
    spill: p => `spills out of its box by ${p}px`, spillY: p => `is ${p}px too tall for its box`,
    off: p => `runs ${p}px off the screen`, overlap: () => 'overlaps other text',
    lines: () => 'has lines that run into each other', page: p => `scrolls sideways by ${p}px`,
    noalt: () => 'has no alt text, so nothing explains the gap',
  };

  const measure = () => {
    const styles = new Map(), boxes = new Map(), found = new Map(), items = [];
    const css = e => styles.get(e) || (styles.set(e, getComputedStyle(e)), styles.get(e));
    const box = e => boxes.get(e) || (boxes.set(e, e.getBoundingClientRect()), boxes.get(e));
    const vw = document.documentElement.clientWidth, range = document.createRange();
    const groups = new Map();
    textNodes().forEach(n => { const p = n.parentElement; groups.has(p) ? groups.get(p).push(n) : groups.set(p, [n]); });

    for (const [e, nodes] of groups) {
      if (!visible(e)) continue;
      let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
      for (const n of nodes) {
        range.selectNodeContents(n);
        const q = range.getBoundingClientRect();
        if (q.width && q.height) { l = Math.min(l, q.left); r = Math.max(r, q.right); t = Math.min(t, q.top); b = Math.max(b, q.bottom); }
      }
      if (r - l < 2 || b - t < 2) continue;
      const slack = parseFloat(css(e).fontSize) * .35;
      let doneX = false, doneY = false, float = false, hidden = false, issue = null, block = null, seenL = l, seenR = r, seenT = t, seenB = b;
      for (let a = e; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
        const s = css(a), inline = s.display === 'inline' || s.display === 'contents';
        if (/fixed|sticky/.test(s.position)) float = true;
        if (inline) continue;
        block ||= a;
        const q = box(a);
        // A one-pixel box is text meant only for screen readers.
        if ((q.width <= 1 || q.height <= 1) && s.overflowX !== 'visible') { hidden = true; break; }
        // Only the part a person can see can collide with other text.
        if (s.overflowX !== 'visible') { seenL = Math.max(seenL, q.left); seenR = Math.min(seenR, q.right); seenT = Math.max(seenT, q.top); seenB = Math.min(seenB, q.bottom); }
        const painted = !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.backgroundColor) || (parseFloat(s.borderRightWidth) > 0 && parseFloat(s.borderBottomWidth) > 0);
        if (!doneX && !issue) {
          const over = Math.round(Math.max(r - q.right, q.left - l));
          if (/auto|scroll/.test(s.overflowX)) doneX = true;
          else if (/hidden|clip/.test(s.overflowX)) { if (over > 2 && s.textOverflow !== 'ellipsis') issue = ['cut', over]; doneX = true; }
          else if (painted && over > 2) issue = ['spill', over];
        }
        if (!doneY && !issue) {
          const over = Math.round(b - q.bottom);
          if (/auto|scroll/.test(s.overflowY)) doneY = true;
          else if (/hidden|clip/.test(s.overflowY)) { if (over > slack && s.webkitLineClamp === 'none') issue = ['cutY', over]; doneY = true; }
          else if (painted && over > slack) issue = ['spillY', over];
        }
      }
      if (hidden) continue;
      if (!issue && !doneX && !float) { const over = Math.round(Math.max(r - vw, -l)); if (over > 2) issue = ['off', over]; }
      const font = parseFloat(css(e).fontSize), lead = parseFloat(css(block || e).lineHeight);
      if (!issue && lead < font * .92 && b - t > font * 1.6) issue = ['lines', 0];
      if (issue) found.set(e, { kind: issue[0], px: issue[1] });
      else if (!float && seenR - seenL > 2 && seenB - seenT > 2) items.push({ e, block: block || e, l: seenL, r: seenR, t: seenT, b: seenB });
    }

    // Text sitting on other text, from two separate blocks.
    items.sort((x, y) => x.t - y.t);
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length && items[j].t < items[i].b; j++) {
      const x = items[i], y = items[j];
      if (x.block.contains(y.block) || y.block.contains(x.block)) continue;
      const w = Math.min(x.r, y.r) - Math.max(x.l, y.l), h = Math.min(x.b, y.b) - y.t;
      if (w > 4 && h > .45 * Math.min(x.b - x.t, y.b - y.t)) { found.set(x.e, { kind: 'overlap', px: 0 }); found.set(y.e, { kind: 'overlap', px: 0 }); }
    }
    const root = document.scrollingElement || document.documentElement, extra = root.scrollWidth - vw;
    if (extra > 2 && !/hidden|clip/.test(css(document.documentElement).overflowX + css(document.body).overflowX)) found.set(document.documentElement, { kind: 'page', px: extra });
    return found;
  };

  const rest = ms => new Promise(r => setTimeout(r, ms));
  const quote = e => { const t = (e.innerText || e.textContent || '').trim().replace(/\s+/g, ' '); return t.length > 38 ? t.slice(0, 36).trim() + '…' : t; };

  const page = undoer(), fixes = undoer();
  let on = null;
  const restore = () => { page.undo(); on = null; };

  // Runs one test and leaves it showing. Only counts problems the page didn't already have.
  const run = async id => {
    restore();
    const test = TESTS.find(t => t.id === id);
    const before = measure(), names = new Map();
    textNodes().forEach(n => { const p = n.parentElement; if (!names.has(p)) names.set(p, quote(p)); });
    on = id;
    const changed = test.run(page);
    if (!changed) { restore(); return { changed, problems: [], note: test.none }; }
    await rest(id === 'images' ? 350 : 120);
    if (on !== id) return null;
    const after = measure(), groups = new Map();
    const add = (e, kind, px, text) => {
      const key = kind + e.tagName + e.className + (e.parentElement?.className || '');
      const g = groups.get(key);
      if (g) { g.els.push(e); if (px > g.px) Object.assign(g, { px, text }); } else groups.set(key, { kind, px, text, els: [e] });
    };
    for (const [e, { kind, px }] of after) if (!before.has(e)) add(e, kind, px, kind === 'page' ? 'The whole page' : names.get(e) || quote(e));
    if (id === 'images') document.body.querySelectorAll('img:not([alt])').forEach(i => { if (visible(i) && i.getAttribute('role') !== 'presentation' && !i.closest('[aria-hidden=true]')) add(i, 'noalt', 0, 'Image'); });
    const problems = [...groups.values()].map(g => ({ ...g, say: SAY[g.kind](g.px) })).sort((a, b) => b.els.length - a.els.length);
    problems.forEach(p => p.kind !== 'page' && p.els.forEach(e => { page.css(e, 'outline', '3px solid #e0123a'); page.css(e, 'outline-offset', '1px'); }));
    return { changed, problems };
  };

  // ---- Colour
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
  const lum = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const lab = c => {
    const [r, g, b] = c.map(lin);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  };
  const unlab = ([L, A, B]) => {
    const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  };
  const fits = c => c.every(v => v > -.0005 && v < 1.0005);
  // Same hue, nearest lightness that reaches the target.
  const nearest = (c, bg, target) => {
    const from = lab(c);
    let best = null, dist = Infinity;
    for (let i = 0; i <= 400; i++) {
      const L = i / 400;
      let k = 1;
      if (!fits(unlab([L, from[1], from[2]]))) {
        let lo = 0, hi = 1;
        for (let n = 0; n < 12; n++) { k = (lo + hi) / 2; fits(unlab([L, from[1] * k, from[2] * k])) ? lo = k : hi = k; }
        k = lo;
      }
      const v = unlab([L, from[1] * k, from[2] * k]).map(x => Math.round(255 * Math.min(1, Math.max(0, gam(Math.max(0, x))))));
      if (ratio(v, bg) < target) continue;
      const q = lab(v), d = Math.hypot(q[0] - from[0], q[1] - from[1], q[2] - from[2]);
      if (d < dist) { dist = d; best = v; }
    }
    return best;
  };

  const seen = new Map();
  const pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  // Let the browser turn any CSS colour into red, green, blue and alpha.
  const rgba = s => {
    if (!seen.has(s)) { pen.clearRect(0, 0, 1, 1); pen.fillStyle = '#000'; pen.fillStyle = s; pen.fillRect(0, 0, 1, 1); const d = pen.getImageData(0, 0, 1, 1).data; seen.set(s, [d[0], d[1], d[2], d[3] / 255]); }
    return seen.get(s);
  };
  const over = (top, under) => [0, 1, 2].map(i => top[i] * top[3] + under[i] * (1 - top[3]));

  const contrast = () => {
    restore();
    fixes.undo();
    const pairs = new Map();
    let checked = 0, unsure = 0;
    for (const e of new Set(textNodes().map(n => n.parentElement))) {
      if (!visible(e) || e.closest(':disabled,[aria-disabled=true]')) continue;
      const r = e.getBoundingClientRect(), s = getComputedStyle(e);
      if (r.width < 2 || r.height < 2) continue;
      const layers = [];
      let murky = false, solid = false;
      for (let a = e; a; a = a.parentElement) {
        const q = getComputedStyle(a);
        if (q.backgroundImage !== 'none' || +q.opacity < 1 || q.filter !== 'none' || q.mixBlendMode !== 'normal') { murky = true; break; }
        const c = rgba(q.backgroundColor);
        if (c[3] > 0) layers.push(c);
        if (c[3] === 1) { solid = true; break; }
      }
      if (murky) { unsure++; continue; }
      let bg = solid ? layers.pop().slice(0, 3) : (matchMedia('(prefers-color-scheme:dark)').matches && /dark/.test(getComputedStyle(document.documentElement).colorScheme) ? [18, 18, 18] : [255, 255, 255]);
      while (layers.length) bg = over(layers.pop(), bg);
      bg = bg.map(Math.round);
      const fg = over(rgba(s.webkitTextFillColor || s.color), bg).map(Math.round), k = ratio(fg, bg);
      // Nearly invisible text usually sits on a picture we can't see from here.
      if (k < 1.25) { unsure++; continue; }
      checked++;
      const size = parseFloat(s.fontSize), need = size >= 24 || (size >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5;
      if (k >= need) continue;
      const key = hex(fg) + hex(bg) + need, p = pairs.get(key);
      p ? p.els.push(e) : pairs.set(key, { fg, bg, need, ratio: k, els: [e], text: quote(e) });
    }
    const fails = [...pairs.values()].sort((a, b) => b.els.length - a.els.length);
    fails.slice(0, 30).forEach(p => { p.fix = nearest(p.fg, p.bg, p.need); });
    return { checked, unsure, fails };
  };
  const fix = p => p.els.forEach(e => { fixes.css(e, 'color', hex(p.fix)); fixes.css(e, '-webkit-text-fill-color', hex(p.fix)); });

  return { TESTS, run, restore, contrast, fix, unfix: () => fixes.undo(), measure, ratio, hex, nearest, showing: () => on };
})();
