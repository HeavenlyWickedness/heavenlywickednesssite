/* Interactive hero: layered WebGL parallax, cursor depth, sky haze. */
(function () {
  var root = document.querySelector("[data-hero]");
  if (!root) return;

  var still = root.querySelector(".hero-still");
  function revealStill() {
    if (still) still.classList.add("is-shown");
  }
  if (still) {
    if (still.complete && still.naturalWidth) {
      requestAnimationFrame(function () { requestAnimationFrame(revealStill); });
    } else {
      still.addEventListener("load", function () {
        requestAnimationFrame(function () { requestAnimationFrame(revealStill); });
      });
    }
  }

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) {
    revealStill();
    return;
  }
  var parallax = root.querySelector(".threshold-parallax") || root;
  var widths = (root.getAttribute("data-widths") || "1400,2000,3200").split(",").map(function (n) { return parseInt(n, 10); });
  var portrait = window.matchMedia && window.matchMedia("(orientation: portrait)").matches;

  function pickUrl(prefix) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var need = Math.ceil(Math.max(window.innerWidth, window.innerHeight * 1.46) * dpr * 1.08);
    var w = widths[widths.length - 1];
    for (var i = 0; i < widths.length; i++) {
      if (widths[i] >= need) { w = widths[i]; break; }
    }
    return prefix + "-" + w + ".webp";
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  var targetX = 0, targetY = 0, curX = 0, curY = 0;
  var scrollYpx = 0;
  var pointerOn = false;
  var isTouch = ("ontouchstart" in window) || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0);
  var useGyro = false;
  var autoT = 0;
  var running = true;
  var visible = true;

  function onPointer(e) {
    pointerOn = true;
    var r = root.getBoundingClientRect();
    var cx = e.clientX;
    var cy = e.clientY;
    if (e.touches && e.touches[0]) { cx = e.touches[0].clientX; cy = e.touches[0].clientY; }
    targetX = clamp(((cx - r.left) / Math.max(r.width, 1)) * 2 - 1, -1, 1);
    targetY = clamp(((cy - r.top) / Math.max(r.height, 1)) * 2 - 1, -1, 1);
  }
  window.addEventListener("mousemove", onPointer, { passive: true });

  function onOrient(e) {
    if (e.gamma == null || e.beta == null) return;
    useGyro = true;
    pointerOn = true;
    targetX = clamp(e.gamma / 22, -1, 1);
    targetY = clamp((e.beta - 50) / 28, -1, 1);
  }
  window.addEventListener("deviceorientation", onOrient);

  var isTunnel = (root.getAttribute("data-preset") || "home") === "tunnel";
  var scrollVel = 0;
  var lastSY = window.scrollY || 0;
  var lastST = performance.now();
  var moshCur = 0;
  var moshBorn = performance.now();
  var copyEl = document.querySelector(".abduct-copy");

  function updateScroll() {
    var y = window.scrollY || 0;
    var cap = window.innerHeight * 0.1;
    scrollYpx = clamp(y * 0.28, 0, cap);
    var now = performance.now();
    var dt = Math.max(0.008, (now - lastST) / 1000);
    scrollVel = (y - lastSY) / dt;
    lastSY = y;
    lastST = now;
  }
  window.addEventListener("scroll", updateScroll, { passive: true });
  updateScroll();

  if (isTunnel && copyEl) {
    var main = copyEl.querySelector(".abduct-copy-main") || copyEl;
    var ghost = document.createElement("div");
    ghost.className = "abduct-copy-ghost";
    ghost.setAttribute("aria-hidden", "true");
    var clone = main.cloneNode(true);
    ghost.appendChild(clone);
    copyEl.appendChild(ghost);
    moshCur = 0.82;
  }

  function tickMosh(dt, now) {
    if (!isTunnel) return 0;
    var age = (now - moshBorn) / 1000;
    var reveal = 0;
    if (age < 1.2) {
      reveal = age < 0.16 ? 0.9 : Math.exp(-(age - 0.16) * 3.1) * 0.75;
    }
    var fromScroll = clamp(Math.abs(scrollVel) / 1700, 0, 1);
    var target = Math.max(reveal, fromScroll);
    moshCur = lerp(moshCur, target, 1 - Math.exp(-dt * 9));
    if (moshCur < 0.008) moshCur = 0;
    scrollVel *= Math.exp(-dt * 4.6);
    if (copyEl) {
      var sliceY = (20 + (now * 0.013) % 60);
      var sliceH = 6 + moshCur * 16;
      var sliceX = ((hashish(now * 0.04) - 0.5) * moshCur * 28);
      copyEl.style.setProperty("--mosh", moshCur.toFixed(3));
      copyEl.style.setProperty("--slice-y", sliceY.toFixed(1) + "%");
      copyEl.style.setProperty("--slice-h", sliceH.toFixed(1) + "%");
      copyEl.style.setProperty("--slice-x", sliceX.toFixed(1) + "px");
    }
    return moshCur;
  }
  function hashish(n) {
    var x = Math.sin(n * 127.1) * 43758.5453;
    return x - Math.floor(x);
  }

  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (ents) {
      visible = ents[0] && ents[0].isIntersecting;
    }, { threshold: 0.01 });
    io.observe(root);
  }
  document.addEventListener("visibilitychange", function () {
    running = document.visibilityState !== "hidden";
  });


  // Pixel travel at full cursor throw. Negative means the layer moves toward the cursor.
  // data-preset="home" is the default so the homepage markup can stay as it is.
  var PRESETS = {
    home: {
      keys: ["sky", "field", "figures"],
      pos: { portrait: 0.36, landscape: 0.40 },
      scroll: { sky: 1, field: 0.7, figures: 0.4 },
      amt: {
        // Scale is only a little over cover-fit, so desktop 16:9 keeps the standing
        // couple in frame. Travel is reduced to match, so parallax stays subtle
        // without needing a heavy zoom to hide the edges.
        sky:     { x: 48,  y: 28, scale: 1.08, zoom: 1.015, tilt: 0.07, haze: 0.016, ripple: 0.0075, grain: 0.028 },
        field:   { x: 24,  y: 16, scale: 1.05, zoom: 1.015, tilt: 0.05, haze: 0.003, ripple: 0.0,    grain: 0.02 },
        figures: { x: -10, y: -6, scale: 1.03, zoom: 1.01,  tilt: 0.02, haze: 0.0,   ripple: 0.0,    grain: 0.016 }
      }
    },
    tunnel: {
      keys: ["glow", "corridor", "figure"],
      pos: { portrait: 0.50, landscape: 0.50 },
      scroll: { glow: 1, corridor: 0.65, figure: 0.35 },
      amt: {
        glow:     { x: 96,  y: 52, scale: 1.36, zoom: 1.06,  tilt: 0.11, haze: 0.018, ripple: 0.008, grain: 0.016 },
        corridor: { x: 44,  y: 26, scale: 1.24, zoom: 1.05,  tilt: 0.07, haze: 0.003, ripple: 0.0,   grain: 0.01 },
        figure:   { x: -14, y: -8, scale: 1.16, zoom: 1.07,  tilt: 0.03, haze: 0.0,   ripple: 0.0,   grain: 0.008 }
      }
    }
  };
  var cfg = PRESETS[root.getAttribute("data-preset") || "home"] || PRESETS.home;
  var AMT = cfg.amt;
  var layerKeys = cfg.keys;
  var posAttr = root.getAttribute("data-pos");
  function layerPosX() {
    if (posAttr != null && posAttr !== "") return parseFloat(posAttr);
    return portrait ? cfg.pos.portrait : cfg.pos.landscape;
  }
  function scrollAmt(key) {
    return cfg.scroll[key] != null ? cfg.scroll[key] : 0.4;
  }

  function autoAmp() {
    return portrait ? 0.52 : 0.72;
  }

  function cssFallback() {
    root.classList.add("is-css-layers");
    var wrap = document.createElement("div");
    wrap.className = "hero-css-layers";
    wrap.style.perspective = "1400px";
    wrap.style.opacity = "0";
    wrap.style.transition = "opacity .7s ease";
    var order = layerKeys;
    var imgs = order.map(function (key) {
      var L = AMT[key];
      var im = document.createElement("img");
      im.className = "hero-layer is-" + key;
      im.alt = "";
      im.decoding = "async";
      var prefix = root.getAttribute("data-" + key);
      wrap.appendChild(im);
      return { el: im, key: key, L: L };
    });
    parallax.appendChild(wrap);
    var left = imgs.length;
    function layerReady() {
      left -= 1;
      if (left > 0) return;
      wrap.style.opacity = "1";
      if (still) still.classList.add("is-under");
    }
    imgs.forEach(function (item) {
      var im = item.el;
      var once = false;
      function done() {
        if (once) return;
        once = true;
        layerReady();
      }
      im.onload = done;
      im.onerror = done;
      im.src = pickUrl(root.getAttribute("data-" + item.key));
      if (im.complete && im.naturalWidth) done();
    });
    var last = 0;
    function paint(now) {
      if (!visible) { requestAnimationFrame(paint); return; }
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      autoT += dt;
      if (!pointerOn || (isTouch && !useGyro)) {
        var a = autoAmp();
        targetX = Math.sin(autoT * 0.32) * a;
        targetY = Math.cos(autoT * 0.2) * a * 0.4;
      }
      var ease = 1 - Math.exp(-dt * 4.4);
      curX = lerp(curX, targetX, ease);
      curY = lerp(curY, targetY, ease);
      tickMosh(dt, now);
      imgs.forEach(function (item) {
        var L = item.L;
        var px = -curX * L.x;
        var py = -curY * L.y + scrollYpx * scrollAmt(item.key);
        var rotY = (-curX * L.tilt * 70).toFixed(2);
        var rotX = (curY * L.tilt * 50).toFixed(2);
        item.el.style.transform = "translate3d(" + px.toFixed(2) + "px," + py.toFixed(2) + "px,0) rotateX(" + rotX + "deg) rotateY(" + rotY + "deg) scale(" + L.scale + ")";
      });
      requestAnimationFrame(paint);
    }
    requestAnimationFrame(paint);
  }

  var canvas = document.createElement("canvas");
  canvas.className = "hero-gl";
  canvas.setAttribute("aria-hidden", "true");
  parallax.appendChild(canvas);

  var glOpts = {
    alpha: false,
    antialias: false,
    premultipliedAlpha: true,
    depth: false,
    stencil: false,
    powerPreference: "high-performance"
  };
  var gl = canvas.getContext("webgl", glOpts);
  if (!gl) { cssFallback(); return; }
  var isGL2 = false;

  var vert = [
    "attribute vec2 a_pos;",
    "varying vec2 v_uv;",
    "void main(){",
    "  v_uv = a_pos * 0.5 + 0.5;",
    "  v_uv.y = 1.0 - v_uv.y;",
    "  gl_Position = vec4(a_pos, 0.0, 1.0);",
    "}"
  ].join("\n");

  var frag = [
    "precision mediump float;",
    "varying vec2 v_uv;",
    "uniform sampler2D u_tex;",
    "uniform vec2 u_view;",
    "uniform vec2 u_img;",
    "uniform vec2 u_pos;",
    "uniform vec2 u_shift;",
    "uniform float u_scale;",
    "uniform float u_time;",
    "uniform vec2 u_cursor;",
    "uniform vec2 u_tilt;",
    "uniform float u_zoom;",
    "uniform float u_haze;",
    "uniform float u_ripple;",
    "uniform float u_grain;",
    "uniform float u_alphaMul;",
    "uniform float u_mosh;",

    "float hash(vec2 p){",
    "  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);",
    "}",
    "float noise(vec2 p){",
    "  vec2 i = floor(p);",
    "  vec2 f = fract(p);",
    "  float a = hash(i);",
    "  float b = hash(i + vec2(1.0, 0.0));",
    "  float c = hash(i + vec2(0.0, 1.0));",
    "  float d = hash(i + vec2(1.0, 1.0));",
    "  vec2 u = f * f * (3.0 - 2.0 * f);",
    "  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;",
    "}",
    "float fbm(vec2 p){",
    "  float v = 0.0;",
    "  float a = 0.5;",
    "  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }",
    "  return v;",
    "}",

    "vec2 coverUv(vec2 screen){",
    "  vec2 s = u_cursor + (screen - u_cursor) / max(u_zoom, 0.001);",
    "  vec2 p = s * 2.0 - 1.0;",
    "  float z = 1.0 - p.x * u_tilt.x - p.y * u_tilt.y;",
    "  z = max(z, 0.62);",
    "  p /= z;",
    "  s = p * 0.5 + 0.5;",
    "  float viewA = u_view.x / max(u_view.y, 1.0);",
    "  float imgA = u_img.x / max(u_img.y, 1.0);",
    "  vec2 size;",
    "  if (imgA > viewA) { size = vec2(u_view.y * imgA, u_view.y); }",
    "  else { size = vec2(u_view.x, u_view.x / imgA); }",
    "  size *= u_scale;",
    "  vec2 origin = (u_view - size) * u_pos;",
    "  vec2 xy = s * u_view - u_shift;",
    "  return (xy - origin) / size;",
    "}",

    "void main(){",
    "  vec2 uv = coverUv(v_uv);",
    "  if (u_haze > 0.0) {",
    "    float t = u_time;",
    "    vec2 drift = vec2(t * 0.014, t * 0.005);",
    "    float n = fbm(uv * vec2(2.2, 1.35) + drift);",
    "    float m = fbm(uv * vec2(3.6, 2.2) - drift * 0.7 + 3.1);",
    "    float p = fbm(uv * vec2(6.4, 3.8) + vec2(-t * 0.022, t * 0.016) + 8.0);",
    "    uv += vec2(n - 0.5, m - 0.5) * u_haze;",
    "    uv += vec2(p - 0.5, n - 0.5) * u_haze * 0.5;",
    "  }",
    "  if (u_ripple > 0.0) {",
    "    vec2 d = v_uv - u_cursor;",
    "    float r = length(d);",
    "    vec2 dir = d / max(r, 0.001);",
    "    float wave = sin(r * 26.0 - u_time * 2.4) * exp(-r * 3.6);",
    "    float push = exp(-r * 2.5);",
    "    uv += dir * (wave * u_ripple + push * u_ripple * 0.6);",
    "  }",
    "  if (u_mosh > 0.001) {",
    "    vec2 blk = floor(v_uv * vec2(36.0, 20.0));",
    "    float hn = hash(blk + floor(u_time * 10.0));",
    "    float h2 = hash(blk + 13.7);",
    "    if (hn > 0.72) {",
    "      uv.x += (h2 - 0.5) * u_mosh * 0.09;",
    "      uv.y += (hash(blk + 4.2) - 0.5) * u_mosh * 0.02;",
    "    }",
    "    float row = hash(vec2(floor(v_uv.y * 42.0), floor(u_time * 7.0)));",
    "    if (row > 0.86) {",
    "      uv.x += (row - 0.5) * u_mosh * 0.16;",
    "    }",
    "  }",
    "  vec4 col;",
    "  if (u_mosh > 0.001) {",
    "    float sp = u_mosh * 0.007;",
    "    vec4 cr = texture2D(u_tex, uv + vec2(sp, 0.0));",
    "    vec4 cg = texture2D(u_tex, uv);",
    "    vec4 cb = texture2D(u_tex, uv - vec2(sp, 0.0));",
    "    col = vec4(cr.r, cg.g, cb.b, max(max(cr.a, cg.a), cb.a));",
    "    float streak = hash(vec2(floor(v_uv.y * 64.0), floor(u_time * 13.0)));",
    "    if (streak > 0.92) {",
    "      col.rgb += vec3(0.18, 0.04, 0.03) * u_mosh;",
    "    }",
    "  } else {",
    "    col = texture2D(u_tex, uv);",
    "  }",
    "  if (u_grain > 0.0) {",
    "    float g = hash(v_uv * u_view + u_time * 60.0) * 2.0 - 1.0;",
    "    col.rgb += g * u_grain * col.a;",
    "  }",
    "  col *= u_alphaMul;",
    "  if (col.a < 0.001) discard;",
    "  gl_FragColor = col;",
    "}"
  ].join("\n");

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn("hero shader", gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }
  var vs = compile(gl.VERTEX_SHADER, vert);
  var fs = compile(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) { cssFallback(); return; }
  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn("hero program", gl.getProgramInfoLog(prog));
    cssFallback();
    return;
  }
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1, 1, -1, -1, 1,
    -1, 1, 1, -1, 1, 1
  ]), gl.STATIC_DRAW);
  var aPos = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  var U = {};
  ["u_tex", "u_view", "u_img", "u_pos", "u_shift", "u_scale", "u_time", "u_cursor", "u_tilt", "u_zoom", "u_haze", "u_ripple", "u_grain", "u_alphaMul", "u_mosh"].forEach(function (n) {
    U[n] = gl.getUniformLocation(prog, n);
  });
  gl.uniform1i(U.u_tex, 0);

  function loadTex(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = function () {
        var tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        if (isGL2) {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.generateMipmap(gl.TEXTURE_2D);
        } else {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        }
        resolve({ tex: tex, w: img.naturalWidth, h: img.naturalHeight });
      };
      img.onerror = function () { reject(new Error("hero texture " + url)); };
      img.src = url;
    });
  }

  var layers = layerKeys.map(function (key) {
    return { key: key, url: pickUrl(root.getAttribute("data-" + key)), alpha: 1 };
  });
  layers.forEach(function (L) { L.amt = AMT[L.key]; });

  var dprCap = 1;
  function resize() {
    var r = root.getBoundingClientRect();
    dprCap = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(r.width * dprCap));
    var h = Math.max(1, Math.round(r.height * dprCap));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    canvas.style.width = r.width + "px";
    canvas.style.height = r.height + "px";
    gl.viewport(0, 0, canvas.width, canvas.height);
    portrait = window.matchMedia && window.matchMedia("(orientation: portrait)").matches;
  }
  resize();
  window.addEventListener("resize", resize);

  Promise.all(layers.map(function (L) { return loadTex(L.url).then(function (t) { L.tex = t.tex; L.iw = t.w; L.ih = t.h; }); }))
    .then(function () {
      canvas.classList.add("is-ready");
      if (still) still.classList.add("is-under");
      start();
    })
    .catch(function (err) {
      console.warn(err);
      canvas.remove();
      cssFallback();
    });

  function start() {
    var last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      if (!running || !visible) return;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      autoT += dt;
      if (!pointerOn || (isTouch && !useGyro)) {
        var a = autoAmp();
        targetX = Math.sin(autoT * 0.32) * a;
        targetY = Math.cos(autoT * 0.2) * a * 0.4;
      }
      var ease = 1 - Math.exp(-dt * 4.4);
      curX = lerp(curX, targetX, ease);
      curY = lerp(curY, targetY, ease);
      var moshNow = tickMosh(dt, now);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.04, 0.01, 0.01, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      var viewW = canvas.width / dprCap;
      var viewH = canvas.height / dprCap;
      var posX = layerPosX();
      var cursorUv = [curX * 0.5 + 0.5, curY * 0.5 + 0.5];
      var t = now * 0.001;

      for (var i = 0; i < layers.length; i++) {
        var L = layers[i];
        var A = L.amt;
        var sx = -curX * A.x;
        var sy = -curY * A.y + scrollYpx * scrollAmt(L.key);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, L.tex);
        gl.uniform2f(U.u_view, viewW, viewH);
        gl.uniform2f(U.u_img, L.iw, L.ih);
        gl.uniform2f(U.u_pos, posX, 0.5);
        gl.uniform2f(U.u_shift, sx, sy);
        gl.uniform1f(U.u_scale, A.scale);
        gl.uniform1f(U.u_time, t);
        gl.uniform2f(U.u_cursor, cursorUv[0], cursorUv[1]);
        gl.uniform2f(U.u_tilt, curX * A.tilt, curY * A.tilt);
        gl.uniform1f(U.u_zoom, A.zoom);
        gl.uniform1f(U.u_haze, A.haze);
        gl.uniform1f(U.u_ripple, A.ripple);
        gl.uniform1f(U.u_grain, A.grain);
        gl.uniform1f(U.u_alphaMul, L.alpha);
        gl.uniform1f(U.u_mosh, moshNow);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
    }
    requestAnimationFrame(frame);
  }
})();

