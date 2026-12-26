// Small Fry: shows an icon at true size in real places and measures how well it survives.
{
  const { $, esc } = RD;
  const SAMPLE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><path d="M256 60L430 400H82z" fill="none" stroke="#26324f" stroke-width="14"/><path d="M256 60v340M170 230h172" stroke="#26324f" stroke-width="10"/><path d="M60 430q49-36 98 0t98 0 98 0 98 0" fill="none" stroke="#3f7fd6" stroke-width="16"/><circle cx="256" cy="150" r="24" fill="#f2a03d"/></svg>');
  let img = null;

  const scenes = (src, name) => {
    const i = (s, css = '') => `<img src="${esc(src)}" width="${s}" height="${s}" alt="" style="object-fit:contain;${css}">`;
    const tab = (bar, face, ink, page) => `<div class="scene tabs" style="background:${bar}"><div class="tab" style="background:${face};color:${ink}">${i(16)}<span>${name}</span><i>×</i></div><p style="background:${face};color:${ink}">${name} is open in this tab</p></div>`;
    return [
      ['wide', 'Browser tab, light, 16px', tab('#dee1e6', '#ffffff', '#202124')],
      ['wide', 'Browser tab, dark, 16px', tab('#202124', '#35363a', '#e8eaed')],
      ['', 'Home screen, 60px', `<div class="scene" style="background:linear-gradient(160deg,#5b7fd1,#8f6fb8)"><div class="home">${i(60, 'background:#000;border-radius:14px')}${name}</div></div>`],
      ['', 'Notification, 38px', `<div class="scene" style="background:#c9ced8"><div class="toast">${i(38, 'border-radius:9px')}<div><b>${name}</b><br>Your export is ready</div></div></div>`],
      ['', 'The same 16 pixels, enlarged', '<div class="scene pix" style="background:#ffffff"><canvas id="sf-pix" width="16" height="16"></canvas></div>'],
    ].map(([c, cap, html]) => `<figure class="${c}">${html}<figcaption>${cap}</figcaption></figure>`).join('');
  };

  const shrink = size => {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    c.width = c.height = size;
    const w = img.naturalWidth || size, h = img.naturalHeight || size, k = size / Math.max(w, h);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k);
    return g;
  };

  // Share of the icon's own area that stands out (1.5 to 1 or more) from a tab colour at 16px.
  const seen = (px, bg) => {
    let on = 0, all = 0;
    for (let i = 0; i < px.length; i += 4) {
      const a = px[i + 3] / 255;
      if (a < .08) continue;
      all += a;
      const mix = [0, 1, 2].map(k => px[i + k] * a + bg[k] * (1 - a));
      if (RD.color.ratio(mix, bg) >= 1.5) on += a;
    }
    return all ? on / all : 0;
  };

  const measure = () => {
    const small = shrink(16).getImageData(0, 0, 16, 16), S = 128, big = shrink(S).getImageData(0, 0, S, S).data;
    $('sf-pix').getContext('2d').putImageData(small, 0, 0);
    let x0 = S, x1 = -1, y0 = S, y1 = -1;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (big[(y * S + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0) { $('sf-checks').innerHTML = RD.checks([{ ok: false, title: 'The image is empty', text: 'Every pixel is transparent. Try another file.' }]); return; }
    const fill = Math.max(x1 - x0 + 1, y1 - y0 + 1) / S;
    const clear = [0, S - 1, S * (S - 1), S * S - 1].some(p => big[p * 4 + 3] < 250);
    const pct = v => Math.round(v * 100) + '%';
    const light = seen(small.data, [255, 255, 255]), dark = seen(small.data, [53, 54, 58]);
    const w = img.naturalWidth, h = img.naturalHeight;
    $('sf-checks').innerHTML = RD.checks([
      { ok: light >= .6, title: 'On a light tab', text: `${pct(light)} of the icon stands out at 16px.${light < .6 ? ' Use darker or thicker shapes.' : ''}` },
      { ok: dark >= .6, title: 'On a dark tab', text: `${pct(dark)} of the icon stands out at 16px.${dark < .6 ? ' Add a solid backing shape or a dark-mode version.' : ''}` },
      { ok: fill >= .8, title: 'Use of space', text: `The artwork fills ${pct(fill)} of its canvas.${fill < .8 ? ' Trim the margin so it looks bigger in tabs.' : ''}` },
      { ok: !clear, title: 'Home screen background', text: clear ? 'The corners are see-through, and a phone may fill them with black. Give the home screen version a solid background.' : 'The corners are solid, so phones can round them cleanly.' },
      { ok: !w || w === h, title: 'Shape', text: !w || w === h ? 'The image is square.' : `The image is ${w} by ${h}. Make it square so it isn't shrunk to fit.` },
    ]);
  };

  const draw = () => { $('sf-out').innerHTML = scenes(img.src, esc($('sf-name').value || 'Your app')); measure(); };
  const use = url => {
    const next = new Image();
    next.onload = () => { img = next; draw(); };
    next.onerror = () => { $('sf-checks').innerHTML = RD.checks([{ ok: false, title: "That file didn't open", text: 'Try a PNG, SVG, JPEG or WebP image.' }]); };
    next.src = url;
  };

  RD.field('sf-name');
  $('sf-name').addEventListener('input', () => img && draw());
  $('sf-reset').addEventListener('click', () => use(SAMPLE));
  RD.takeImage('sf-file', 'small-fry', use);
  RD.show['small-fry'] = () => { if (!img) use(SAMPLE); };
}
