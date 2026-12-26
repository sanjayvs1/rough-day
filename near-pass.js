// Near Pass: finds the closest colour, in OKLab, that reaches a WCAG contrast ratio.
{
  const { $, esc } = RD;
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
  const parse = s => {
    let h = s.trim().replace(/^#/, '');
    if (/^[\da-f]{3}$/i.test(h)) h = [...h].map(c => c + c).join('');
    return /^[\da-f]{6}$/i.test(h) ? [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) : null;
  };
  const hex = rgb => '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
  const lum = rgb => { const [r, g, b] = rgb.map(lin); return .2126 * r + .7152 * g + .0722 * b; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const lab = rgb => {
    const [r, g, b] = rgb.map(lin);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  };
  const unlab = ([L, A, B]) => {
    const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  };
  const fits = c => c.every(v => v > -.0005 && v < 1.0005);
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  // Keep the hue, move lightness, and lower chroma only as far as the screen's range needs.
  const nearest = (rgb, bg, target) => {
    if (ratio(rgb, bg) >= target) return rgb;
    const from = lab(rgb);
    let best = null, dist = Infinity;
    for (let i = 0; i <= 1000; i++) {
      const L = i / 1000;
      let k = 1;
      if (!fits(unlab([L, from[1], from[2]]))) {
        let lo = 0, hi = 1;
        for (let n = 0; n < 14; n++) { k = (lo + hi) / 2; fits(unlab([L, from[1] * k, from[2] * k])) ? lo = k : hi = k; }
        k = lo;
      }
      const c = unlab([L, from[1] * k, from[2] * k]).map(v => Math.round(255 * Math.min(1, Math.max(0, gam(Math.max(0, v))))));
      if (ratio(c, bg) < target) continue;
      const d = gap(lab(c), from);
      if (d < dist) { dist = d; best = c; }
    }
    return best;
  };
  RD.color = { parse, hex, ratio, lum, lab, gap, nearest };

  // Round down, so 4.499 never shows as 4.5.
  const show = r => (Math.floor(r * 100) / 100).toFixed(2);
  let css = '';

  const run = () => {
    const bg = parse($('np-bg').value), target = +$('np-target').value;
    const lines = $('np-list').value.split(/[\n,]+/).map(s => s.trim()).filter(Boolean).slice(0, 40);
    if (!bg) { $('np-sum').textContent = 'Enter the background as a hex colour, such as #ffffff'; $('np-out').innerHTML = ''; css = ''; return; }
    $('np-pick').value = hex(bg);
    let failed = 0, vars = [];
    $('np-out').innerHTML = lines.map((line, i) => {
      const c = parse(line);
      if (!c) return `<p class="note">${esc(line)} isn't a hex colour, so it was skipped.</p>`;
      const was = ratio(c, bg), fix = nearest(c, bg, target), ok = was >= target;
      if (!ok) failed++;
      const cell = (col, title, r) => `<div style="background:${hex(bg)};color:${hex(col)}">${title}<strong>${hex(col)}</strong>${show(r)} to 1</div>`;
      if (!fix) return `<div class="pair">${cell(c, 'Now', was)}<div class="say" style="grid-column:span 2">No shade of this colour can reach ${target} to 1 on this background. Change the background.</div></div>`;
      vars.push(`  --text-${i + 1}: ${hex(fix)};${ok ? '' : ` /* was ${hex(c)} */`}`);
      const d = gap(lab(c), lab(fix));
      return `<div class="pair">${cell(c, 'Now', was)}${cell(fix, ok ? 'Unchanged' : 'Nearest pass', ratio(fix, bg))}<div class="say">${ok ? 'Already passes' : d < .03 ? 'Hard to notice the change' : d < .1 ? 'A small change' : 'A clear change'}<button type="button" class="quiet" data-hex="${hex(fix)}">Copy ${hex(fix)}</button></div></div>`;
    }).join('');
    css = `:root {\n${vars.join('\n')}\n}`;
    const n = lines.filter(parse).length;
    $('np-sum').textContent = !n ? 'Add a colour to check' : failed ? `${failed} of ${n} colours fail on this background` : `All ${n} colours pass on this background`;
  };

  RD.field('np-list', '#ff6f59\n#2fa8a0\n#8a7ff0\n#d99a00\n#3a3f58');
  RD.field('np-bg', '#ffffff');
  RD.field('np-target');
  ['np-list', 'np-bg', 'np-target'].forEach(id => $(id).addEventListener('input', run));
  $('np-pick').addEventListener('input', e => { RD.set('np-bg', e.target.value); run(); });
  $('np-out').addEventListener('click', e => { if (e.target.dataset.hex) RD.copy(e.target, e.target.dataset.hex); });
  $('np-copy').addEventListener('click', e => { if (css) RD.copy(e.target, css); });
  RD.show['near-pass'] = run;
}
