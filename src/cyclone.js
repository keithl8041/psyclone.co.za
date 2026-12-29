// A funnel of characters on a canvas. Used in the header, and full screen for the Konami code.
const SYMBOLS = '{}[]<>/\\|;:=+*#%&~$_()';

export function cyclone(canvas, words, { count = 420, still = false, full = false } = {}) {
  const ctx = canvas.getContext('2d');
  const letters = words.join('').replace(/\s/g, '').toLowerCase();
  const parts = Array.from({ length: count }, (_, i) => ({
    h: Math.sqrt((i + 0.5) / count),
    a: i * 2.399963,
    r: 0.8 + ((i * 7919) % 100) / 250,
    ch: i % 3 ? SYMBOLS[(i * 13) % SYMBOLS.length] : letters[i % letters.length],
  }));
  let width = 0, height = 0, frame = 0, lean = 0, target = 0, last = 0, t = 0;
  let colours = [];

  function measure() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement);
    colours = ['--accent', '--accent-2', '--dim'].map((v) => css.getPropertyValue(v).trim());
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    const cx = full || width < 700 ? width / 2 : width * 0.74;
    const reach = Math.min(width * (full ? 0.48 : 0.36), height * 0.75);
    lean += (target - lean) * 0.05;
    for (const [i, p] of parts.entries()) {
      const angle = p.a + t * (2.1 - p.h * 1.5);
      const radius = (0.04 + p.h ** 1.7) * reach * p.r;
      const depth = Math.sin(angle);
      const sway = Math.sin(t * 0.9 + p.h * 4) * 16 * (1.2 - p.h) + lean * (1 - p.h) * 90;
      const y = height * (0.95 - p.h * 0.8) + depth * radius * 0.2;
      ctx.globalAlpha = 0.25 + (depth + 1) * 0.36;
      ctx.fillStyle = colours[i % 3];
      // Half-pixel steps: browsers cache every size they meet, and endless new ones slow the page to a crawl.
      ctx.font = `${Math.round((10 + p.h * 5 + depth * 3) * 2) / 2}px ui-monospace, Consolas, monospace`;
      ctx.fillText(p.ch, cx + Math.cos(angle) * radius + sway, y);
    }
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    t += Math.min(now - last, 50) / 1000;
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  const start = () => { if (!frame && !still) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(frame); frame = 0; };
  const refresh = () => { measure(); draw(); };

  refresh();
  const resize = new ResizeObserver(refresh);
  resize.observe(canvas);
  start();
  return {
    start, stop, refresh,
    lean: (x) => { target = x; },
    destroy() { stop(); resize.disconnect(); },
  };
}
