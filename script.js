// planeta — page behaviour: our wave shader, the contribution grid, and the cursor-following eyes.
(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Contribution grid: 53 weeks x 7 days. Sample levels until the GitHub username is connected.
  (function buildContributions() {
    const grid = document.getElementById('contrib');
    if (!grid) return;
    const levels = ['#1a1a1a', '#3a3a3a', '#6a6a6a', '#b0b0b0', '#ffffff'];
    for (let w = 0; w < 53; w++) {
      const col = document.createElement('div');
      for (let d = 0; d < 7; d++) {
        const cell = document.createElement('span');
        cell.style.background = levels[Math.floor(Math.random() * levels.length)];
        col.appendChild(cell);
      }
      grid.appendChild(col);
    }
  })();

  // Hero type in the reference style: the first letters are smooth italic serif, and each following
  // letter is progressively pixelated and broken up, so the word degrades from left to right.
  function glitchText(el, centered = true) {
    if (!el) return;
    const text = el.textContent;
    el.style.color = 'transparent';
    if (centered) { el.style.left = '50%'; el.style.transform = 'translateX(-50%)'; }   // centred hero text
    el.style.width = 'max-content';
    el.style.whiteSpace = 'nowrap';
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
    el.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const seeded = (i, x, y) => { const v = Math.sin(i * 127.1 + x * 311.7 + y * 74.7) * 43758.5453; return v - Math.floor(v); };
    const draw = () => {
      const box = el.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.max(2, Math.round(box.width * dpr)), H = Math.max(2, Math.round(box.height * dpr));
      canvas.width = W; canvas.height = H;
      const fontPx = parseFloat(getComputedStyle(el).fontSize) * dpr;
      const off = document.createElement('canvas'); off.width = W; off.height = H;
      const octx = off.getContext('2d');
      octx.font = `italic 400 ${fontPx}px "Times New Roman", Georgia, serif`;
      octx.textBaseline = 'top'; octx.fillStyle = '#fff';
      const ox = centered ? Math.max(0, (W - octx.measureText(text).width) / 2) : 0;   // centre, or keep left edge
      octx.fillText(text, ox, 0);
      const img = octx.getImageData(0, 0, W, H).data;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      // One continuous sweep left to right: the smooth start hands over to pixels gradually.
      const textEnd = Math.min(W, Math.ceil(ox + octx.measureText(text).width));
      const smoothEnd = ox + (textEnd - ox) * 0.22;                    // this part stays smooth
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, smoothEnd, H); ctx.clip();
      ctx.drawImage(off, 0, 0); ctx.restore();
      const maxBlock = Math.max(3, Math.round(fontPx * 0.035));
      const span = Math.max(1, textEnd - smoothEnd);
      let x = Math.floor(smoothEnd);
      while (x < textEnd) {
        const t = Math.min(1, (x - smoothEnd) / span);                 // 0 at the smooth edge, 1 at the end
        const block = Math.max(1, Math.round(1 + t * maxBlock));       // block size grows continuously
        const drop = t * 0.22;                                         // missing pixels increase with it
        for (let by = 0; by < H; by += block) {
          const cx = Math.min(W - 1, x + (block >> 1)), cy = Math.min(H - 1, by + (block >> 1));
          if (img[(cy * W + cx) * 4 + 3] < 128) continue;
          if (seeded(7, x, by) < drop) continue;
          ctx.fillRect(x, by, block, block);
        }
        x += block;
      }
    };
    draw();
    window.addEventListener('resize', draw);
  }
  glitchText(document.querySelector('#hero h1'));
  glitchText(document.querySelector('#hero p'));
  glitchText(document.querySelector('#about h2'), false);
  glitchText(document.querySelector('#github h2'), false);

  // ---------- Custom cursor: a pixel ink splat that grows on hover and transforms on click ----------
  (function customCursor() {
    if (!window.matchMedia('(pointer: fine)').matches || reduceMotion) return;
    const style = document.createElement('style');
    style.textContent = 'html.custom-cursor, html.custom-cursor * { cursor: none !important; }';
    document.head.appendChild(style);
    document.documentElement.classList.add('custom-cursor');

    const SIZE = 180, G = 45, CELL = 4;                       // canvas px, grid cells, cell px
    const c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = `position:fixed;left:0;top:0;width:${SIZE}px;height:${SIZE}px;pointer-events:none;z-index:9999`;
    document.body.appendChild(c);
    const ctx = c.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = SIZE * dpr; c.height = SIZE * dpr;

    function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    // A splat: a dense core with tapering spikes, drawn on the pixel grid.
    function makeSplat(seed) {
      const r = rng(seed), cells = new Map();
      const put = (x, y) => cells.set(x + ',' + y, [x, y]);
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36 - r() * 6) put(x, y);
      const spikes = 5 + Math.floor(r() * 3);
      for (let k = 0; k < spikes; k++) {
        const a = r() * Math.PI * 2, len = 10 + Math.floor(r() * 10);
        for (let t = 0; t <= len; t++) {
          const rad = 5 + t, x = Math.round(Math.cos(a) * rad), y = Math.round(Math.sin(a) * rad);
          put(x, y);
          const w = Math.round((1 - t / len) * 2);
          for (let q = 1; q <= w; q++) { put(x + Math.round(-Math.sin(a) * q), y + Math.round(Math.cos(a) * q)); }
        }
      }
      return [...cells.values()];
    }
    let splat = makeSplat(1 + Math.floor(Math.random() * 1e6));
    let mx = -999, my = -999, cx = mx, cy = my;
    let scale = 1, targetScale = 1, pulse = 0, rot = 0, spin = 0.004;

    window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; });
    document.addEventListener('pointerover', (e) => { if (e.target.closest && e.target.closest('a, button, [role="button"], input, textarea')) targetScale = 1.5; });
    document.addEventListener('pointerout', (e) => { if (e.target.closest && e.target.closest('a, button, [role="button"], input, textarea')) targetScale = 1; });
    window.addEventListener('pointerdown', () => { splat = makeSplat(Math.floor(Math.random() * 1e9)); pulse = 1; spin = (Math.random() < 0.5 ? -1 : 1) * 0.16; targetScale = 2; });
    window.addEventListener('pointerup', () => { targetScale = 1.2; });

    (function frame() {
      cx += (mx - cx) * 0.35; cy += (my - cy) * 0.35;
      pulse *= 0.9;
      scale += (targetScale + pulse * 0.6 - scale) * 0.2;
      spin *= 0.97; rot += spin + 0.002;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = '#ffffff';
      const cs = CELL * scale, c0 = SIZE / 2;
      const co = Math.cos(rot), si = Math.sin(rot);
      for (const [x, y] of splat) {
        const rx = x * co - y * si, ry = x * si + y * co;
        ctx.fillRect(c0 + rx * cs - cs / 2, c0 + ry * cs - cs / 2, cs, cs);
      }
      c.style.transform = `translate(${(cx - SIZE / 2).toFixed(1)}px, ${(cy - SIZE / 2).toFixed(1)}px)`;
      requestAnimationFrame(frame);
    })();
  })();

  // The cube's eyes follow the cursor.
  if (!reduceMotion) {
    document.querySelectorAll('.cube1').forEach((host) => {
      const eyes = Array.from(host.querySelectorAll('rect.eye'));
      if (!eyes.length) return;
      const base = eyes.map((r) => ({ x: +r.getAttribute('x'), y: +r.getAttribute('y') }));
      window.addEventListener('pointermove', (e) => {
        const box = host.getBoundingClientRect();
        const dx = e.clientX - (box.left + box.width / 2);
        const dy = e.clientY - (box.top + box.height / 2);
        const dist = Math.hypot(dx, dy) || 1;
        const k = Math.min(10, dist / 40) / dist * (355 / box.width) * 1.5;
        eyes.forEach((r, i) => {
          r.setAttribute('x', (base[i].x + dx * k).toFixed(2));
          r.setAttribute('y', (base[i].y + dy * k).toFixed(2));
        });
      });
    });
  }

  // ---------- Light ribbons: one spectral, glowing curve per section (WebGL) ----------
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FRAG = `
    precision highp float;
    uniform vec2 uRes;          // canvas size, px
    uniform float uT;           // time, s
    uniform float uTh;          // ribbon half-thickness, px
    uniform vec4 uRib[3];       // x: centre y (px), y: amplitude (px), z: phase, w: unused
    void main(){
      vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);   // top-left origin
      float x = px.x / uRes.x;
      vec3 sum = vec3(0.0);
      for (int i = 0; i < 3; i++) {
        vec4 r = uRib[i];
        float yc = r.x + r.y * sin(x * 6.2831 * 0.9 + uT * 0.35 + r.z) + r.y * 0.25 * sin(x * 6.2831 * 2.3 - uT * 0.2 + r.z * 1.7);
        float d = px.y - yc;                                  // signed distance to the curve
        float core = exp(-pow(d / (uTh * 0.22), 2.0));        // white-hot centre
        float halo = exp(-pow(d / (uTh * 0.95), 2.0));        // coloured body
        float ring = exp(-pow(d / (uTh * 2.1), 2.0)) * 0.22;  // soft outer glow
        // spectrum across the band: red/orange above, yellow at the rim, cyan/blue below
        vec3 above = mix(vec3(1.0, 0.22, 0.08), vec3(1.0, 0.82, 0.30), smoothstep(-uTh * 1.1, -uTh * 0.1, d));
        vec3 below = mix(vec3(0.35, 0.92, 1.0), vec3(0.25, 0.42, 1.0), smoothstep(uTh * 0.1, uTh * 1.1, d));
        vec3 spec = d < 0.0 ? above : below;
        float fade = max(smoothstep(0.42, 0.04, x), smoothstep(0.58, 0.96, x));   // ribbons live in the corners
        sum += (spec * (halo * 0.95 + ring) + vec3(1.0) * core * 1.1) * fade;
      }
      vec3 bg = vec3(0.047);
      gl_FragColor = vec4(min(bg + sum, vec3(1.0)), 1.0);
    }`;

  function initWaves() {
    const canvas = document.getElementById('waves');
    const main = document.getElementById('top');
    if (!canvas || !main) return;
    const gl = canvas.getContext('webgl', { antialias: false });
    if (!gl) return;
    function sh(type, src) {
      const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o));
      return o;
    }
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr); gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(pr, 'uRes'), uT = gl.getUniformLocation(pr, 'uT');
    const uTh = gl.getUniformLocation(pr, 'uTh'), uRib = gl.getUniformLocation(pr, 'uRib');
    let ribbons = new Float32Array(12);

    function layout() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const mb = main.getBoundingClientRect();
      canvas.width = Math.max(2, Math.round(mb.width * dpr));
      canvas.height = Math.max(2, Math.round(mb.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTh, canvas.width * 0.02);
      const secs = Array.from(main.querySelectorAll('[data-waves]'));
      ribbons = new Float32Array(12);
      secs.slice(0, 3).forEach((sec, i) => {
        const b = sec.getBoundingClientRect();
        const top = (b.top - mb.top) * dpr, h = b.height * dpr;
        ribbons.set([top + h * 0.55, h * 0.24, i * 2.1, 0], i * 4);
      });
      gl.uniform4fv(uRib, ribbons);
    }
    layout();
    window.addEventListener('resize', layout);

    const t0 = performance.now();
    function draw(now) {
      gl.uniform1f(uT, reduceMotion ? 0 : (now - t0) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduceMotion) requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }
  initWaves();
})();
