// Squint: views a screenshot through visual conditions, using CSS and SVG filters.
{
  const { $ } = RD;
  // Colour vision matrices at full severity: Machado, Oliveira and Fernandes, 2009.
  const EYES = {
    protan: [.152286, 1.052583, -.204868, .114503, .786281, .099216, -.003882, -.048116, 1.051998],
    deutan: [.367322, .860646, -.227968, .280085, .672501, .047413, -.01182, .04294, .968881],
    tritan: [1.255528, -.076749, -.178779, -.078411, .930809, .147602, .004733, .691367, .3039],
  };
  const MODES = [
    ['blur', 'Blurred', 'Can you still tell what matters most? If everything turns to the same grey, the layout needs a clearer order.'],
    ['glare', 'In sunlight', 'Pale text and thin lines go first. Look for anything you can no longer read.'],
    ['dim', 'Dim screen', 'Dark themes suffer most here. Check that panels still separate from the background.'],
    ['grey', 'No colour', 'Anything that relied on colour alone, such as a red or green dot, now needs a label or a shape.'],
    ['protan', 'Protanopia', 'Reds look darker and drift towards brown. Check errors, alerts and charts.'],
    ['deutan', 'Deuteranopia', 'Red and green become hard to tell apart. Check status colours and charts.'],
    ['tritan', 'Tritanopia', 'Blue and green, and yellow and pink, move closer together. Check links and highlights.'],
  ];
  let mode = 'deutan', url = '';

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute';
  svg.innerHTML = '<filter id="sq-eye"><feColorMatrix type="matrix"/></filter>';
  document.body.append(svg);

  const sample = () => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = 1200; c.height = 760;
    const box = (x, y, w, h, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    const say = (t, x, y, size, f, w = 500) => { g.fillStyle = f; g.font = `${w} ${size}px system-ui, sans-serif`; g.fillText(t, x, y); };
    box(0, 0, 1200, 760, 0, '#f7f7f9'); box(0, 0, 230, 760, 0, '#24304f');
    say('Parcelboard', 30, 56, 26, '#fff', 700);
    ['Today', 'Routes', 'Drivers', 'Returns', 'Reports'].forEach((t, i) => { if (!i) box(16, 92, 198, 46, 10, '#3d4d7a'); say(t, 34, 122 + i * 52, 20, i ? '#8f9abb' : '#fff'); });
    say('Deliveries today', 270, 66, 34, '#1c2233', 700); say('Updated 4 minutes ago', 270, 98, 18, '#b0b5c2');
    [['On time', '412', '#2e9e4f'], ['Late', '37', '#d64545'], ['Waiting', '58', '#e0a020']].forEach(([t, n, f], i) => { box(270 + i * 300, 128, 280, 130, 14, '#fff'); g.fillStyle = f; g.beginPath(); g.arc(300 + i * 300, 164, 9, 0, 7); g.fill(); say(t, 320 + i * 300, 171, 20, '#5c6377'); say(n, 292 + i * 300, 232, 46, '#1c2233', 700); });
    box(270, 284, 580, 436, 14, '#fff'); say('Late by area', 296, 326, 22, '#1c2233', 700);
    [['North', 300, '#d64545'], ['Harbour', 210, '#2e9e4f'], ['Old town', 390, '#d64545'], ['Airport', 130, '#2e9e4f'], ['West', 250, '#b07a2a']].forEach(([t, w, f], i) => { say(t, 296, 386 + i * 66, 19, '#5c6377'); box(400, 362 + i * 66, w, 36, 6, f); });
    box(870, 284, 280, 436, 14, '#fff'); say('Needs a call', 896, 326, 22, '#1c2233', 700);
    ['Route 14', 'Route 22', 'Route 31', 'Route 40'].forEach((t, i) => { say(t, 896, 380 + i * 62, 20, '#1c2233'); g.fillStyle = i % 2 ? '#2e9e4f' : '#d64545'; g.beginPath(); g.arc(1112, 374 + i * 62, 9, 0, 7); g.fill(); });
    box(896, 640, 228, 52, 10, '#cfd6ea'); say('Message drivers', 934, 673, 20, '#fff', 600);
    return c.toDataURL();
  };

  const draw = () => {
    const p = $('sq-power').value / 100, split = +$('sq-split').value, b = $('sq-b');
    $('sq-val').textContent = Math.round(p * 100) + '%';
    let f = 'none';
    if (EYES[mode]) {
      const m = EYES[mode].map((v, i) => v * p + (i % 4 ? 0 : 1 - p));
      svg.querySelector('feColorMatrix').setAttribute('values', `${m.slice(0, 3).join(' ')} 0 0 ${m.slice(3, 6).join(' ')} 0 0 ${m.slice(6).join(' ')} 0 0 0 0 0 1 0`);
      f = 'url(#sq-eye)';
    } else if (mode === 'blur') f = `blur(${p * b.clientWidth / 70}px)`;
    else if (mode === 'grey') f = `grayscale(${p})`;
    else if (mode === 'dim') f = `brightness(${1 - p * .82})`;
    else f = `contrast(${1 - p * .45}) brightness(${1 + p * .25})`;
    b.style.filter = f;
    $('sq-glare').style.background = mode === 'glare' ? `linear-gradient(115deg,rgb(255 255 255/${p * .25}) 20%,rgb(255 255 255/${p * .85}) 52%,rgb(255 255 255/${p * .35}) 80%)` : 'none';
    $('sq-over').style.clipPath = `inset(0 0 0 ${split}%)`;
    $('sq-bar').style.left = split + '%';
    $('sq-tip').textContent = MODES.find(m => m[0] === mode)[2];
    document.querySelectorAll('#sq-modes button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === mode));
  };
  const use = u => { url = u; $('sq-a').src = $('sq-b').src = u; };

  $('sq-modes').innerHTML = MODES.map(([id, name]) => `<button type="button" class="quiet" data-m="${id}">${name}</button>`).join('');
  $('sq-modes').addEventListener('click', e => { if (e.target.dataset.m) { mode = e.target.dataset.m; draw(); } });
  $('sq-b').addEventListener('load', draw);
  ['sq-power', 'sq-split'].forEach(id => { RD.field(id); $(id).addEventListener('input', draw); });
  $('sq-reset').addEventListener('click', () => use(sample()));
  RD.takeImage('sq-file', 'squint', use);
  RD.show.squint = () => { if (!url) use(sample()); draw(); };
}
