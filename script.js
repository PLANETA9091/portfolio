// planeta — page behaviour: our wave shader, the contribution grid, and the cursor-following eyes.
(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.planetaCursor = window.planetaCursor || { x: -9999, y: -9999 };   // cursor splat's drawn position

  // The GitHub mark, pixelated: rasterised onto a grid and drawn as hard-edged squares,
  // the same way as the about cube.
  (function pixelGithubMark() {
    const host = document.querySelector('#github .cube2');
    if (!host) return;
    const N = 20, d = 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12';
    const cv = document.createElement('canvas'); cv.width = N; cv.height = N;
    const ctx = cv.getContext('2d');
    ctx.setTransform(N / 24, 0, 0, N / 24, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fill(new Path2D(d));
    const px = ctx.getImageData(0, 0, N, N).data;
    let rects = '';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (px[(y * N + x) * 4 + 3] > 127) rects += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    }
    host.innerHTML = `<svg viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges" aria-label="GitHub" role="img" class="block h-full w-full"><g fill="#ffffff">${rects}</g></svg>`;
  })();

  // Contribution days: hover shows the date and activity level in a tooltip that follows the cursor.
  (function contribTooltip() {
    const grid = document.getElementById('contrib');
    if (!grid || reduceMotion) return;
    const tip = document.createElement('div');
    tip.className = 'gh-tip';
    document.body.appendChild(tip);
    grid.addEventListener('pointerover', (e) => {
      const t = e.target.closest && e.target.closest('span[data-tip]');
      if (!t) return;
      tip.textContent = t.dataset.tip;
      tip.style.display = 'block';
    });
    grid.addEventListener('pointermove', (e) => {
      tip.style.left = e.clientX + 'px';
      tip.style.top = e.clientY + 'px';
    });
    grid.addEventListener('pointerout', (e) => {
      if (!e.target.closest || !e.target.closest('span[data-tip]')) return;
      tip.style.display = 'none';
    });
  })();

  // Contribution grid: the real calendar from contrib-data.js (refresh with tools/update_contributions.py).
  (function buildContributions() {
    const grid = document.getElementById('contrib');
    const data = window.PLANETA_CONTRIB;
    if (!grid || !data || !data.days || !data.days.length) return;
    const levels = ['#1a1a1a', '#3a3a3a', '#6a6a6a', '#b0b0b0', '#ffffff'];
    const first = new Date(data.days[0][0] + 'T00:00:00Z').getUTCDay();   // weeks start on Sunday
    const weeks = [];
    data.days.forEach(([date, level], i) => {
      const idx = i + first, w = Math.floor(idx / 7), d = idx % 7;
      (weeks[w] = weeks[w] || [])[d] = { date, level };
    });
    weeks.forEach((week) => {
      const col = document.createElement('div');
      for (let d = 0; d < 7; d++) {
        const cell = document.createElement('span');
        const day = week[d];
        cell.style.background = day ? levels[day.level] : 'transparent';
        if (day) cell.dataset.tip = `${day.date} · ${day.level ? 'activity level ' + day.level : 'no activity'}`;
        col.appendChild(cell);
      }
      grid.appendChild(col);
    });
  })();

  // Hero type in the reference style: the first letters are smooth italic serif, and each following
  // letter is progressively pixelated and broken up, so the word degrades from left to right.
  function glitchText(el, centered = true, smooth = 0.22, maxBlockPx = 0, animate = false) {
    if (!el) return;
    const text = el.textContent;
    el.style.color = 'transparent';
    el.style.userSelect = 'none';                // selecting a heading must not reveal the hidden text
    el.style.fontFamily = '"Times New Roman", Georgia, serif';   // same face as the drawn text, so the box matches
    el.style.fontStyle = 'italic';
    if (centered) { el.style.left = '50%'; el.style.transform = 'translateX(-50%)'; }   // centred hero text
    el.style.width = 'max-content';
    el.style.whiteSpace = 'nowrap';
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
    el.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const seeded = (i, x, y) => { const v = Math.sin(i * 127.1 + x * 311.7 + y * 74.7) * 43758.5453; return v - Math.floor(v); };
    let wipe = animate ? 0 : Infinity, lastEnd = 0, pixelK = 0;
    let lastImg = null, lastW = 0, lastH = 0, mouse = null, scheduled = false;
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
      const animating = animate && wipe < Infinity;
      const smoothEnd = ox + (textEnd - ox) * (animating ? 0 : smooth);   // during the intro nothing is smooth
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, smoothEnd, H); ctx.clip();
      ctx.drawImage(off, 0, 0); ctx.restore();
      const maxBlock = animating ? Math.round(4 + 14 * pixelK) : (maxBlockPx || Math.max(3, Math.round(fontPx * 0.035)));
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
      lastEnd = textEnd;
      if (wipe < Infinity) {                                   // the wipe hides what has not appeared yet
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillRect(wipe, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
      }
      lastImg = img; lastW = W; lastH = H;
      // cursor lens: the text under the pointer breaks into pixel blocks
      if (mouse && wipe === Infinity && !(animate && pixelK > 0)) {
        const dpr2 = Math.min(window.devicePixelRatio || 1, 2);
        const R = 130 * dpr2, B = Math.max(5, Math.round(8 * dpr2));
        const tNow = performance.now() / 1000, tick = Math.floor(tNow * 8);
        // blocks join the lens by distance plus a per-block offset, so the edge is ragged and pixel-stepped
        ctx.fillStyle = '#ffffff';
        const x0 = Math.max(0, Math.floor((mouse.x - R) / B) * B), x1 = Math.min(W, mouse.x + R);
        const y0 = Math.max(0, Math.floor((mouse.y - R) / B) * B), y1 = Math.min(H, mouse.y + R);
        for (let by = y0; by < y1; by += B) for (let bx = x0; bx < x1; bx += B) {
          const bcx = bx + B / 2, bcy = by + B / 2;
          // a living blob: the radius wobbles with angle and time, and the pixel edge re-rolls ~8x per second
          const ang = Math.atan2(bcy - mouse.y, bcx - mouse.x);
          const Rt = R * (1 + 0.38 * Math.sin(3 * ang + tNow * 1.8) + 0.2 * Math.sin(5 * ang - tNow * 1.1));
          const jitter = (seeded(tick, bx / B, by / B) - 0.5) * B * 3;   // seeded(i, x, y): time step, then cell
          if (Math.hypot(bcx - mouse.x, bcy - mouse.y) > Rt + jitter) continue;
          ctx.clearRect(bx, by, B, B);
          const cx = Math.min(W - 1, bx + (B >> 1)), cy = Math.min(H - 1, by + (B >> 1));
          if (img[(cy * W + cx) * 4 + 3] > 127) ctx.fillRect(bx, by, B, B);
        }
      }
    };
    if (!reduceMotion) {
      window.addEventListener('pointermove', (e) => {
        const b = el.getBoundingClientRect(), dpr3 = Math.min(window.devicePixelRatio || 1, 2), R = 130;
        const inside = e.clientX > b.left - R && e.clientX < b.right + R && e.clientY > b.top - R && e.clientY < b.bottom + R;
        mouse = inside ? { x: (e.clientX - b.left) * dpr3, y: (e.clientY - b.top) * dpr3 } : null;
        if (mouse && !scheduled) {                             // keep animating while the cursor is near
          scheduled = true;
          (function loop() {
            draw();
            if (mouse) requestAnimationFrame(loop); else { scheduled = false; draw(); }
          })();
        }
      });
    }
    draw();
    if (animate && !reduceMotion) {
      const t0 = performance.now();
      (function step(now) {
        const k = Math.min(1, (now - t0) / 1100);
        const kq = Math.floor(k * 9) / 9;                       // ticks in 9 discrete steps
        pixelK = 1 - kq;                                        // blocks start large and resolve
        wipe = Math.ceil((kq * (lastEnd + 8)) / 6) * 6;
        draw();
        if (k < 1) requestAnimationFrame(step); else { wipe = Infinity; pixelK = 0; draw(); }
      })(t0);
    }
    window.addEventListener('resize', draw);
  }
  glitchText(document.querySelector('#hero h1'), true, 0.22, 0, true);
  glitchText(document.querySelector('#hero p'), true, 0.22, 0, true);
  glitchText(document.querySelector('#about .about-title'), false, 0.85, 2);   // gentler, so it stays readable
  glitchText(document.querySelector('#github .about-title'), false, 0.85, 2);
  glitchText(document.querySelector('#pentest .about-title'), false, 0.85, 2);

  // ---------- Link hover: pixel ink spreads from the cursor and covers the whole link ----------
  (function linkInk() {
    if (!window.matchMedia('(pointer: fine)').matches || reduceMotion) return;
    const CELL = 8;                                                    // pixel size, css px
    const layer = document.createElement('canvas');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:fixed;pointer-events:none;z-index:9998;image-rendering:pixelated;display:none;mix-blend-mode:difference';
    document.body.appendChild(layer);
    const ctx = layer.getContext('2d');
    let el = null, box = null, ent = { x: 0, y: 0 }, start = 0, grow = 0, raf = 0;
    const seeded = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    function paint(now) {
      if (!el) { grow = Math.max(0, grow - 0.12); }                    // pull back when the cursor leaves
      else { grow = Math.min(1, (now - start) / 420); }                 // spread over ~420 ms
      const W = box.width, H = box.height;
      const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
      ctx.clearRect(0, 0, layer.width, layer.height);
      ctx.fillStyle = '#ffffff';
      const maxR = Math.hypot(W, H);
      const r = grow * maxR;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const cx = x * CELL + CELL / 2, cy = y * CELL + CELL / 2;
        const d = Math.hypot(cx - ent.x, cy - ent.y);
        const ragged = (seeded(x, y) - 0.5) * CELL * 6;                // web-like, uneven front
        if (d < r + ragged) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
      if (grow > 0 || el) raf = requestAnimationFrame(paint);
      else { layer.style.display = 'none'; box = null; }
    }
    function place() {
      if (!box) return;
      layer.style.left = box.left + 'px'; layer.style.top = box.top + 'px';
      layer.width = Math.ceil(box.width); layer.height = Math.ceil(box.height);
      layer.style.width = box.width + 'px'; layer.style.height = box.height + 'px';
    }
    const target = (e) => e.target.closest && e.target.closest('a, button, [role="button"]');
    document.addEventListener('pointerover', (e) => {
      const t = target(e);
      if (!t || t === el) return;
      el = t; box = t.getBoundingClientRect();
      ent = { x: e.clientX - box.left, y: e.clientY - box.top };
      start = performance.now(); grow = 0;
      place(); layer.style.display = 'block';
      cancelAnimationFrame(raf); raf = requestAnimationFrame(paint);
    });
    document.addEventListener('pointerout', (e) => {
      const t = target(e);
      if (!t || t !== el) return;
      if (t.contains(e.relatedTarget)) return;
      el = null;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(paint);
    });
    window.addEventListener('scroll', () => { if (el) { box = el.getBoundingClientRect(); place(); } }, { passive: true });
  })();

  // ---------- Smooth scrolling: wheel input eases toward its target (mouse users only) ----------
  (function smoothScroll() {
    if (reduceMotion || !window.matchMedia('(pointer: fine)').matches) return;
    let target = window.scrollY, current = window.scrollY, running = false, animating = false;
    const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;
    function tick() {
      current += (target - current) * 0.12;
      animating = true;
      window.scrollTo(0, current);
      if (Math.abs(target - current) > 0.5) { requestAnimationFrame(tick); return; }
      window.scrollTo(0, target); running = false; animating = false;
    }
    window.addEventListener('wheel', (e) => {
      if (e.ctrlKey) return;                                    // keep pinch-zoom alone
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1;
      target = Math.max(0, Math.min(maxScroll(), target + e.deltaY * unit));
      if (!running) { running = true; current = window.scrollY; requestAnimationFrame(tick); }
    }, { passive: false });
    // Keep the target in sync when the page scrolls some other way (keys, scrollbar, anchors).
    window.addEventListener('scroll', () => { if (!animating && !running) target = window.scrollY; });
  })();

  // ---------- Pixel reveal: blocks of content step into view as they scroll on screen ----------
  (function pixelReveal() {
    const sel = '#about .about-head, #about .about-text, #github .about-head, #github .about-text, #github .gh-link, #github .gh-block, #pentest .about-head, #pentest .about-text, #pentest .skills, #contact .email-btn';
    const els = Array.from(document.querySelectorAll(sel));
    if (!els.length || reduceMotion || !('IntersectionObserver' in window)) return;
    els.forEach((el) => el.classList.add('px-reveal'));
    // Observe the sections, not the clipped elements: a fully clipped element never counts as visible.
    const sections = Array.from(new Set(els.map((el) => el.closest('section')).filter(Boolean)));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.querySelectorAll('.px-reveal').forEach((el) => el.classList.add('is-in'));
        io.unobserve(e.target);
      });
    }, { threshold: 0.15 });
    sections.forEach((sec) => io.observe(sec));
  })();

  // ---------- Custom cursor: a 100% pixelated ink splat, drawn by a WebGL shader ----------
  // The fragment shader quantises every pixel to a fixed grid before evaluating the splat, so all edges
  // are whole pixels. It grows on hover and press, and a click reseeds the spikes and spins it.
  (function customCursor() {
    if (!window.matchMedia('(pointer: fine)').matches || reduceMotion) return;
    const style = document.createElement('style');
    style.textContent = 'html.custom-cursor, html.custom-cursor * { cursor: none !important; }';
    document.head.appendChild(style);
    document.documentElement.classList.add('custom-cursor');

    const SIZE = 360, GRID = 90;                               // canvas css px, pixel grid cells (same pixel size, more room)
    const c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = `position:fixed;left:0;top:0;width:${SIZE}px;height:${SIZE}px;pointer-events:none;z-index:9999`;
    document.body.appendChild(c);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = SIZE * dpr; c.height = SIZE * dpr;
    const gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) { c.remove(); document.documentElement.classList.remove('custom-cursor'); return; }

    const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    const FRAG = `
      precision highp float;
      uniform vec2 uRes;      // canvas px
      uniform float uG;       // grid cells across the canvas
      uniform float uScale;   // grows on hover / press
      uniform float uRot;     // spin, radians
      uniform float uSeed;    // spike layout
      uniform vec2 uVel;      // cursor velocity, css px per frame
      uniform float uSel;     // 1 while selecting text or dragging: the splat stretches
      uniform vec2 uEdge;     // unused (kept for the squash off)
      uniform float uAttract; // 0..1: spikes bend toward the email button
      uniform vec2 uAttractDir;  // unit direction from the cursor to the button
      uniform vec2 uCenter;   // cursor, css px
      uniform vec2 uView;     // viewport, css px
      float hash(float n){ return fract(sin(n * 12.9898 + uSeed * 78.233) * 43758.5453); }
      void main(){
        vec2 uv = gl_FragCoord.xy / uRes;
        uv = (floor(uv * uG) + 0.5) / uG;                     // 100% pixelated: snap to the grid
        vec2 p = (uv - 0.5) * 4.0 / uScale;                    // canvas is 2x, so the shape keeps its size
        float cr = cos(-uRot), sr = sin(-uRot);
        p = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y);
        p = vec2(p.x * (1.0 - 0.3 * uSel), p.y / (1.0 + 1.2 * uSel));   // stretched while selecting
        p = vec2(p.x * (1.0 - 0.6 * uEdge.x), p.y * (1.0 - 0.6 * uEdge.y));   // compresses against the edge it presses
        float sp = length(uVel);                              // stretch along the motion, squash across it
        if (sp > 0.01) {
          vec2 dir = uVel / sp, perp = vec2(-dir.y, dir.x);
          float k = clamp(sp * 0.035, 0.0, 0.9);
          float along = dot(p, dir) * (1.0 + k), across = dot(p, perp) / (1.0 + k * 0.6);
          p = dir * along + perp * across;
        }
        float r = length(p);
        float a = atan(p.y, p.x);
        float ink = 0.0;
        if (r < 0.2) ink = 1.0;                               // dense core
        for (int k = 0; k < 7; k++) {                         // tapering spikes
          float fk = float(k);
          float ak = hash(fk) * 6.2831853;
          float lk = 0.45 + 0.5 * hash(fk + 7.0);
          // a spike that would leave the viewport folds inward, so the splat's tips stay on screen
          vec2 dirW = vec2(cos(ak + uRot), sin(ak + uRot));
          float reach = lk * 90.0 * uScale;
          vec2 tip = uCenter + dirW * reach;
          vec2 over = max(vec2(0.0), tip - uView) + max(vec2(0.0), -tip);
          float fold = clamp((over.x + over.y) / reach, 0.0, 1.0);
          vec2 inward = normalize(uView * 0.5 - uCenter + vec2(0.001));
          vec2 dirF = normalize(mix(dirW, inward, fold));
          dirF = normalize(mix(dirF, uAttractDir, uAttract));   // pulled toward the button
          ak = atan(dirF.y, dirF.x) - uRot;
          float d = abs(mod(a - ak + 3.14159265, 6.2831853) - 3.14159265);
          float w = 0.09 * (1.0 - r / lk);
          if (r < lk && d * r < w) ink = 1.0;
        }
        gl_FragColor = vec4(ink, ink, ink, ink);             // premultiplied white
      }`;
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
    const U = {
      res: gl.getUniformLocation(pr, 'uRes'), g: gl.getUniformLocation(pr, 'uG'),
      scale: gl.getUniformLocation(pr, 'uScale'), rot: gl.getUniformLocation(pr, 'uRot'),
      seed: gl.getUniformLocation(pr, 'uSeed'), vel: gl.getUniformLocation(pr, 'uVel'),
      center: gl.getUniformLocation(pr, 'uCenter'), view: gl.getUniformLocation(pr, 'uView'),
      attract: gl.getUniformLocation(pr, 'uAttract'), attractDir: gl.getUniformLocation(pr, 'uAttractDir'),
      sel: gl.getUniformLocation(pr, 'uSel'), edge: gl.getUniformLocation(pr, 'uEdge'),
    };
    gl.uniform2f(U.res, c.width, c.height);
    gl.uniform1f(U.g, GRID);
    gl.uniform1f(U.seed, Math.random() * 100);

    let mx = -999, my = -999, cx = mx, cy = my;
    let scale = 0.6, targetScale = 0.6, pulse = 0, rot = 0, spin = 0.004;
    let sel = 0, dragging = false, edgeX = 0, edgeY = 0;
    window.addEventListener('pointerdown', () => { dragging = true; });
    window.addEventListener('pointerup', () => { dragging = false; });
    let vx = 0, vy = 0, prevX = mx, prevY = my;
    const interactive = 'a, button, [role="button"], input, textarea';
    window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; c.style.visibility = 'visible'; });
    c.style.visibility = 'hidden';                          // no cursor until the pointer has moved
    document.addEventListener('pointerover', (e) => { if (e.target.closest && e.target.closest(interactive)) targetScale = 0.9; });
    document.addEventListener('pointerout', (e) => { if (e.target.closest && e.target.closest(interactive)) targetScale = 0.6; });
    window.addEventListener('pointerdown', () => {
      gl.uniform1f(U.seed, Math.random() * 100);            // a click gives the splat a new shape
      pulse = 0.5; spin = (Math.random() < 0.5 ? -1 : 1) * 0.16; targetScale = 0.85;
    });
    window.addEventListener('pointerup', () => { targetScale = 0.6; });

    (function frame() {
      cx += (mx - cx) * 0.35; cy += (my - cy) * 0.35;
      vx = vx * 0.7 + (cx - prevX) * 0.3; vy = vy * 0.7 + (cy - prevY) * 0.3;   // smoothed velocity
      prevX = cx; prevY = cy;
      pulse *= 0.9;
      scale += (targetScale + pulse * 0.4 - scale) * 0.2;
      spin *= 0.97; rot += spin + 0.002 + Math.min(0.02, Math.hypot(vx, vy) * 0.0015);   // turns a little as it moves
      gl.uniform2f(U.vel, vx, vy);
      // selecting text (or dragging) stretches the splat; touching an edge squashes it
      const selecting = dragging || (window.getSelection && window.getSelection().toString().length > 0);
      sel += ((selecting ? 1 : 0) - sel) * 0.15;
      gl.uniform1f(U.sel, sel);
      edgeX = 0; edgeY = 0;
      // attraction: spikes bend toward the email button when the cursor is near it
      const btn = document.getElementById('email');
      let att = 0, adx = 0, ady = 1;
      if (btn) {
        const br = btn.getBoundingClientRect();
        const bx = br.left + br.width / 2, by = br.top + br.height / 2;
        const dist = Math.hypot(bx - cx, by - cy);
        att = Math.max(0, 1 - dist / 260) * 0.85;
        adx = (bx - cx) / (dist || 1); ady = (by - cy) / (dist || 1);
      }
      gl.uniform1f(U.attract, att);
      gl.uniform2f(U.attractDir, adx, ady);
      gl.uniform2f(U.center, cx, cy);
      gl.uniform2f(U.view, window.innerWidth, window.innerHeight);
      gl.uniform2f(U.edge, edgeX, edgeY);
      window.planetaCursor.x = cx; window.planetaCursor.y = cy;
      gl.viewport(0, 0, c.width, c.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(U.scale, scale);
      gl.uniform1f(U.rot, rot);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      c.style.transform = `translate(${(cx - SIZE / 2).toFixed(1)}px, ${(cy - SIZE / 2).toFixed(1)}px)`;
      requestAnimationFrame(frame);
    })();
  })();

  // The cube's eyes step one whole pixel at a time toward the cursor.
  document.querySelectorAll('.cube1').forEach((host) => {
    const eyes = Array.from(host.querySelectorAll('rect.eye'));
    if (!eyes.length || reduceMotion) return;
    window.addEventListener('pointermove', (e) => {
      const box = host.getBoundingClientRect();
      const dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height / 2);
      const ox = Math.max(-1, Math.min(1, Math.round(dx / 80))), oy = Math.max(-1, Math.min(1, Math.round(dy / 80)));
      eyes.forEach((r) => { r.setAttribute('x', +r.dataset.x + ox); r.setAttribute('y', +r.dataset.y + oy); });
    });
  });
  // ---------- Light ribbons: one spectral, glowing curve per section (WebGL) ----------
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FRAG = `
    precision highp float;
    uniform vec2 uRes;          // canvas size, px
    uniform float uT;           // time, s
    uniform float uTh;          // ribbon half-thickness, px
    uniform vec4 uRib[4];       // x: centre y (px), y: amplitude (px), z: phase, w: variant (0 base, 1 github, 2 scan)
    uniform float uCell;        // pixel-grid cell size, px
    uniform vec2 uMouse;        // cursor, canvas px, top-left origin
    uniform float uR;           // cursor influence radius, px
    void main(){
      vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);   // top-left origin
      vec2 dm = uMouse - px;
      float infl = exp(-dot(dm, dm) / (uR * uR));                 // 1 at the cursor, 0 far away
      px = (floor(px / uCell) + 0.5) * uCell;                     // snapped to the grid, so the thread steps
      float x = px.x / uRes.x;
      vec3 sum = vec3(0.0);
      float xm = ((floor(uMouse.x / uCell) + 0.5) * uCell) / uRes.x;   // anchor on the same pixel grid as the ribbon
      for (int i = 0; i < 4; i++) {
        vec4 r = uRib[i];
        // variants: 0 base (hero), 1 github (faster), 2 scan (fast, tight), 3 about (slow, large)
        float isG = step(0.5, r.w) * step(r.w, 1.5), isS = step(1.5, r.w) * step(r.w, 2.5), isA = step(2.5, r.w);
        float kf = 1.0 + isG * 1.1 + isS * 2.2 - isA * 0.4;
        float af = 1.0 - isG * 0.45 - isS * 0.65 + isA * 0.6;
        float yb = r.x + r.y * af * sin(x * 6.2831 * 0.9 * kf + uT * 0.35 + r.z) + r.y * af * 0.25 * sin(x * 6.2831 * 2.3 * kf - uT * 0.2 + r.z * 1.7);
        float ybm = r.x + r.y * af * sin(xm * 6.2831 * 0.9 * kf + uT * 0.35 + r.z) + r.y * af * 0.25 * sin(xm * 6.2831 * 2.3 * kf - uT * 0.2 + r.z * 1.7);
        // how strongly this ribbon is connected to the cursor: it must be near it vertically
        float link = exp(-pow((uMouse.y - ybm) / (uR * 2.2), 2.0));   // the thread reaches the ribbon from farther away
        // a narrow thread bends the ribbon up to the cursor
        float yc = yb;                                              // the ribbon itself does not bend
        float d = px.y - yc;
        float core = exp(-pow(d / (uTh * 0.22), 2.0));
        float halo = exp(-pow(d / (uTh * 0.95), 2.0));
        float ring = exp(-pow(d / (uTh * 2.1), 2.0)) * 0.22;
        vec3 above = mix(vec3(1.0, 0.22, 0.08), vec3(1.0, 0.82, 0.30), smoothstep(-uTh * 1.1, -uTh * 0.1, d));
        vec3 below = mix(vec3(0.35, 0.92, 1.0), vec3(0.25, 0.42, 1.0), smoothstep(uTh * 0.1, uTh * 1.1, d));
        vec3 spec = d < 0.0 ? above : below;
        if (isS > 0.5) spec = mix(vec3(0.25, 1.0, 0.5), vec3(0.6, 0.95, 0.9), smoothstep(-uTh, uTh, d));   // green scan tint
        if (isA > 0.5) spec = mix(vec3(0.85, 0.93, 1.0), vec3(0.7, 0.72, 0.8), smoothstep(-uTh, uTh, d));   // about: cool silver-white
        float fade = max(smoothstep(0.42, 0.04, x), smoothstep(0.58, 0.96, x));
        sum += (spec * (halo * 0.95 + ring) + vec3(1.0) * core * 1.1) * fade;
        if (isS > 0.5) {
          // pentest: three thin jittering strands plus a moving scan-bar band, so it reads as a scanner
          for (int st = 0; st < 3; st++) {
            float fs = float(st);
            float ys = yc + (fs - 1.0) * uTh * 2.4 + sin(uT * 0.35 + fs * 2.0 + x * 4.0) * uTh * 0.25;
            float ds = px.y - ys;
            sum += vec3(0.3, 1.0, 0.55) * exp(-pow(ds / (uTh * 0.25), 2.0)) * 0.9 * fade;
          }
          float band = exp(-pow((px.y - yc) / (uTh * 6.0), 2.0));
          float bars = step(0.6, fract(px.y / (uCell * 3.0) - uT * 0.12));
          sum += vec3(0.1, 0.5, 0.3) * bars * band * 0.35 * fade;
        }
        // the connecting thread: a bright line from the ribbon to the cursor
        vec2 A = vec2(uMouse.x, ybm), B = uMouse;
        vec2 ab = B - A;
        float t = clamp(dot(px - A, ab) / max(dot(ab, ab), 1.0), 0.0, 1.0);
        float dseg = length(px - (A + ab * t));
        float taper = 1.0 - 0.5 * t;                                  // thinner toward the cursor
        float core2 = exp(-pow(dseg / (uTh * 0.35 * taper), 2.0)) * link;
        float beam = exp(-pow(dseg / (uTh * 1.5 * taper), 2.0)) * link;   // soft light halo
        // coloured like the ribbon: warm where it leaves the ribbon, cool toward the cursor
        vec3 bodyCol = (uMouse.y < ybm) ? vec3(1.0, 0.5, 0.2) : vec3(0.3, 0.7, 1.0);   // the ribbon's own colour on that side
        if (isS > 0.5) bodyCol = vec3(0.3, 1.0, 0.55);
        if (isA > 0.5) bodyCol = vec3(0.8, 0.9, 1.0);
        vec3 beamCol = mix(bodyCol, vec3(1.0, 0.98, 0.94), t);   // matches the ribbon at the anchor, whitens toward the cursor
        sum += beamCol * (core2 * 0.3 + beam * 0.15);
      }
      sum *= 1.0 + infl * 1.4;                                     // brighter near the cursor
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
    const uCell = gl.getUniformLocation(pr, 'uCell');
    const uMouse = gl.getUniformLocation(pr, 'uMouse'), uR = gl.getUniformLocation(pr, 'uR');
    let pointer = { x: -9999, y: -9999 };
    window.addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; });
    // the cursor splat publishes its drawn position, so the beam ends exactly on it
    window.planetaCursor = window.planetaCursor || { x: -9999, y: -9999 };
    let ribbons = new Float32Array(16);

    function layout() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const mb = main.getBoundingClientRect();
      canvas.width = Math.max(2, Math.round(mb.width * dpr));
      canvas.height = Math.max(2, Math.round(mb.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTh, canvas.width * 0.02);
      gl.uniform1f(uCell, 8 * dpr);                               // grid cell: 8 css px
      gl.uniform1f(uR, 220 * dpr);
      const secs = Array.from(main.querySelectorAll('[data-waves]'));
      ribbons = new Float32Array(16);
      secs.slice(0, 4).forEach((sec, i) => {
        const b = sec.getBoundingClientRect();
        const top = (b.top - mb.top) * dpr, h = b.height * dpr;
        ribbons.set([top + h * 0.55, h * 0.24, i * 2.1, [0, 3, 1, 2][i]], i * 4);   // hero, about, github, pentest
      });
      gl.uniform4fv(uRib, ribbons);
    }
    layout();
    window.addEventListener('resize', layout);

    const t0 = performance.now();
    function draw(now) {
      const mb = main.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const pc = window.planetaCursor;
      gl.uniform2f(uMouse, (pc.x - mb.left) * dpr, (pc.y - mb.top) * dpr);   // beam ends on the cursor splat
      gl.uniform1f(uT, reduceMotion ? 0 : (now - t0) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduceMotion) requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }
  initWaves();
})();
