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

  // Icons start at the very top of the website and fall through the page: gravity, sideways drift,
  // spin, bounces off the screen edges and the landing spot, then they settle on their Figma positions.
  function dropIn(el, startFrac) {
    if (!el || reduceMotion) return;
    el.style.transform = '';
    const r = el.getBoundingClientRect();
    const L = r.left + scrollX, T = r.top + scrollY, w = r.width, h = r.height;
    const main = document.getElementById('top');
    const topPage = main.getBoundingClientRect().top + scrollY;
    const pageW = document.documentElement.clientWidth;
    let px = pageW * startFrac - w / 2, py = topPage;
    let vx = (startFrac < 0.5 ? 1 : -1) * (160 + Math.random() * 180), vy = 0;
    let angle = 0, va = (Math.random() - 0.5) * 5;
    const g = Math.max(2200, window.innerHeight * 3.2);   // gravity, px/s²
    const e = 0.5, friction = 0.86;
    let bounces = 0, settling = false, t0 = 0, last = performance.now();
    function apply() {
      el.style.transform = `translate(${(px - L).toFixed(2)}px, ${(py - T).toFixed(2)}px) rotate(${angle.toFixed(3)}rad)`;
    }
    function finish() { el.style.transform = 'none'; }
    apply();
    (function frame(now) {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      if (settling) {                                       // short ease onto the exact spot
        const k = Math.min(1, (now - t0) / 260), q = 1 - Math.pow(1 - k, 3);
        px = px + (L - px) * q * 0.5; py = py + (T - py) * q * 0.5;
        apply();
        if (k >= 1) return finish();
        return requestAnimationFrame(frame);
      }
      vy += g * dt;
      px += vx * dt; py += vy * dt;
      angle += va * dt; va *= 0.997;
      if (px < 0) { px = 0; vx = -vx * e; va *= -0.8; }                        // left wall
      if (px + w > pageW) { px = pageW - w; vx = -vx * e; va *= -0.8; }        // right wall
      if (py >= T) {                                                           // landing spot
        py = T;
        if (vy > 0) {
          vy = -vy * e; vx *= friction; va *= 0.8; bounces++;
        }
        vx += -(px - L) * 10 * dt;                                             // gentle pull onto the spot
        const calm = Math.abs(vy) < 60 && Math.abs(vx) < 30 && Math.abs(px - L) < 40;
        if (bounces >= 7 || calm) {
          angle = 0; settling = true; t0 = now; px = px; py = py;
          return requestAnimationFrame(frame);
        }
      }
      apply();
      requestAnimationFrame(frame);
    })(last);
  }
  dropIn(document.querySelector('.cube1'), 0.22);
  dropIn(document.querySelector('.cube2'), 0.74);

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
