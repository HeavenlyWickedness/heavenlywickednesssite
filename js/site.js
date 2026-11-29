(function () {
  var doc = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Header turns solid once you leave the opening.
  var hdr = document.querySelector(".hdr");
  function onScroll() { if (hdr) hdr.classList.toggle("is-solid", window.scrollY > window.innerHeight * 0.6); }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // Full screen menu with focus handling and Escape to close.
  var btn = document.querySelector(".menu-btn");
  var menu = document.getElementById("menu");
  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.setAttribute("aria-label", open ? "Close Menu" : "Open Menu");
    menu.setAttribute("aria-hidden", open ? "false" : "true");
    menu.querySelectorAll("a").forEach(function (a) { a.tabIndex = open ? 0 : -1; });
    if (open) { var f = menu.querySelector("a"); if (f) setTimeout(function () { f.focus(); }, 50); }
    else btn.focus();
  }
  if (btn && menu) {
    menu.querySelectorAll("a").forEach(function (a) { a.tabIndex = -1; });
    btn.addEventListener("click", function () { setMenu(!document.body.classList.contains("menu-open")); });
    document.addEventListener("keydown", function (e) {
      if (!document.body.classList.contains("menu-open")) return;
      if (e.key === "Escape") { setMenu(false); return; }
      if (e.key === "Tab") {
        var items = [btn].concat([].slice.call(menu.querySelectorAll("a")));
        var i = items.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
        else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
      }
    });
  }

  // Hero scroll depth is owned by hero.js when the layered hero is present.
  var parallax = document.querySelector(".threshold-parallax");
  if (parallax && !reduce && !document.querySelector("[data-hero]")) {
    var ticking = false;
    function paintHero() {
      ticking = false;
      var y = window.scrollY;
      var cap = window.innerHeight * 0.08;
      var t = y * 0.22;
      if (t > cap) t = cap;
      if (t < 0) t = 0;
      parallax.style.transform = "translate3d(0," + t.toFixed(1) + "px,0)";
    }
    function onHeroScroll() { if (!ticking) { ticking = true; requestAnimationFrame(paintHero); } }
    window.addEventListener("scroll", onHeroScroll, { passive: true });
    paintHero();
  }

  // Slow reveals on scroll.
  var targets = document.querySelectorAll("[data-reveal], .scene");
  if (!reduce && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.05 });
    targets.forEach(function (t) { io.observe(t); });
  } else {
    targets.forEach(function (t) { t.classList.add("is-in"); });
  }

  // Product gallery
  document.querySelectorAll("[data-gallery]").forEach(function (gal) {
    var main = gal.querySelector("[data-gallery-main]");
    gal.querySelectorAll("[data-gallery-thumb]").forEach(function (b) {
      b.addEventListener("click", function () {
        main.srcset = b.getAttribute("data-srcset");
        main.alt = b.querySelector("img").alt;
        gal.querySelectorAll("[data-gallery-thumb]").forEach(function (x) { x.removeAttribute("aria-current"); });
        b.setAttribute("aria-current", "true");
      });
    });
  });

  // Size and ship-to pickers. Each size and region pair has its own Stripe Payment Link.
  document.querySelectorAll("[data-buy-box]").forEach(function (root) {
    var buy = root.querySelector("[data-buy]");
    var price = document.querySelector("[data-price]");
    var sizes = root.querySelectorAll("[data-size]");
    var regions = root.querySelectorAll("[data-region]");
    function region() {
      var r = root.querySelector("[data-region][aria-pressed='true']");
      return (r && r.getAttribute("data-region")) || "us";
    }
    function selectedSize() {
      return root.querySelector("[data-size][aria-pressed='true']:not([disabled])") || root.querySelector("[data-size]:not([disabled])");
    }
    function apply() {
      var src = selectedSize() || buy;
      var href = src.getAttribute("data-link-" + region());
      if (href) buy.setAttribute("href", href);
      var sz = selectedSize();
      if (price && sz && sz.dataset.amount) price.textContent = sz.dataset.amount;
    }
    sizes.forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.disabled) return;
        sizes.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        apply();
      });
    });
    regions.forEach(function (b) {
      b.addEventListener("click", function () {
        regions.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        apply();
      });
    });
    apply();
  });

  // Forms with no backend yet show the live site success copy.
  document.querySelectorAll("form[data-local-form]").forEach(function (form) {
    if (form.closest(".abduct-copy-ghost")) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.classList.contains("is-success")) return;
      var take = form.querySelector(".abduct-btn");
      if (take && !reduce) {
        take.classList.remove("is-hovering");
        take.classList.add("is-leaving");
        setTimeout(function () { form.classList.add("is-success"); }, 300);
      } else {
        form.classList.add("is-success");
      }
    });
  });

  // Abduct Me: split Take Me into letters and lift them on hover, focus, press, and submit.
  document.querySelectorAll(".abduct-btn").forEach(function (btn) {
    if (btn.closest(".abduct-copy-ghost")) return;
    var raw = (btn.textContent || "").trim();
    if (!raw || btn.querySelector(".abduct-btn-label")) return;
    btn.setAttribute("aria-label", raw);
    btn.textContent = "";
    var label = document.createElement("span");
    label.className = "abduct-btn-label";
    label.setAttribute("aria-hidden", "true");
    var i = 0;
    raw.toUpperCase().split("").forEach(function (ch) {
      var s = document.createElement("span");
      if (ch === " ") {
        s.className = "abduct-space";
        s.innerHTML = "&nbsp;";
      } else {
        s.className = "abduct-letter";
        s.style.setProperty("--i", String(i));
        s.textContent = ch;
        i += 1;
      }
      label.appendChild(s);
    });
    var echo = document.createElement("span");
    echo.className = "abduct-btn-echo";
    echo.setAttribute("aria-hidden", "true");
    echo.textContent = raw.toUpperCase();
    btn.appendChild(label);
    btn.appendChild(echo);
    if (reduce) return;
    function enter() { if (!btn.classList.contains("is-leaving")) btn.classList.add("is-hovering"); }
    function leave() { btn.classList.remove("is-hovering"); }
    btn.addEventListener("pointerenter", enter);
    btn.addEventListener("pointerleave", leave);
    btn.addEventListener("focus", enter);
    btn.addEventListener("blur", function () { if (!btn.matches(":hover")) leave(); });
    btn.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "touch" || e.pointerType === "pen") enter();
    });
  });


  // Homepage Shop / Donate: a slow ooze warp with a light datamosh tear on hover, focus, or press.
  (function () {
    var buttons = document.querySelectorAll(".ooze-btn");
    if (!buttons.length) return;
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ooze-svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    buttons.forEach(function (btn, idx) {
      var raw = (btn.textContent || "").trim();
      if (!raw || btn.querySelector(".ooze-label")) return;
      btn.setAttribute("aria-label", raw);
      btn.textContent = "";
      var label = document.createElement("span");
      label.className = "ooze-label";
      label.setAttribute("aria-hidden", "true");
      label.textContent = raw;
      var ghost = document.createElement("span");
      ghost.className = "ooze-ghost";
      ghost.setAttribute("aria-hidden", "true");
      ghost.textContent = raw;
      var fid = "ooze-f-" + idx;
      var filter = document.createElementNS("http://www.w3.org/2000/svg", "filter");
      filter.setAttribute("id", fid);
      filter.setAttribute("x", "-40%");
      filter.setAttribute("y", "-40%");
      filter.setAttribute("width", "180%");
      filter.setAttribute("height", "180%");
      filter.setAttribute("color-interpolation-filters", "sRGB");
      var turb = document.createElementNS("http://www.w3.org/2000/svg", "feTurbulence");
      turb.setAttribute("type", "fractalNoise");
      turb.setAttribute("baseFrequency", "0.02 0.05");
      turb.setAttribute("numOctaves", "2");
      turb.setAttribute("seed", String(3 + idx));
      turb.setAttribute("result", "n");
      var anim = document.createElementNS("http://www.w3.org/2000/svg", "animate");
      anim.setAttribute("attributeName", "baseFrequency");
      anim.setAttribute("dur", "3s");
      anim.setAttribute("values", "0.016 0.04;0.034 0.08;0.016 0.04");
      anim.setAttribute("repeatCount", "indefinite");
      turb.appendChild(anim);
      var disp = document.createElementNS("http://www.w3.org/2000/svg", "feDisplacementMap");
      disp.setAttribute("in", "SourceGraphic");
      disp.setAttribute("in2", "n");
      disp.setAttribute("scale", "0");
      disp.setAttribute("xChannelSelector", "R");
      disp.setAttribute("yChannelSelector", "G");
      filter.appendChild(turb);
      filter.appendChild(disp);
      svg.appendChild(filter);
      ghost.style.filter = "url(#" + fid + ")";
      btn.appendChild(label);
      btn.appendChild(ghost);
      var rampTok = 0;
      function ramp(to, ms) {
        var from = parseFloat(disp.getAttribute("scale")) || 0;
        var t0 = performance.now();
        var tok = ++rampTok;
        function tick(now) {
          if (tok !== rampTok) return;
          var p = Math.min(1, (now - t0) / ms);
          var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          disp.setAttribute("scale", String(from + (to - from) * e));
          if (p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }
      function enter() {
        btn.classList.add("is-hovering");
        if (!reduce) ramp(7, 1100);
      }
      function leave() {
        btn.classList.remove("is-hovering");
        if (!reduce) ramp(0, 1100);
      }
      btn.addEventListener("pointerenter", enter);
      btn.addEventListener("pointerleave", leave);
      btn.addEventListener("focus", enter);
      btn.addEventListener("blur", function () { if (!btn.matches(":hover")) leave(); });
      btn.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "touch" || e.pointerType === "pen") enter();
      });
    });
    if (svg.childNodes.length) document.body.appendChild(svg);
  })();

  // Gazette: full article folds open beneath the quote.
  document.querySelectorAll("[data-gazette-toggle]").forEach(function (btn) {
    var panel = document.getElementById(btn.getAttribute("aria-controls"));
    var label = btn.querySelector("[data-gazette-label]");
    if (!panel) return;
    function set(open) {
      panel.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      label.textContent = open ? "Close the article" : "Read the full article";
      if (open) panel.removeAttribute("inert"); else panel.setAttribute("inert", "");
      panel.setAttribute("aria-hidden", open ? "false" : "true");
    }
    set(false);
    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") !== "true";
      set(open);
      if (open) setTimeout(function () {
        // Bring the start of the article up to the lower part of the screen, keeping the image in view.
        var y = panel.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.8;
        if (y > window.scrollY + 8) window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
      }, 200);
    });
  });

  // Cast sequence: the section pins and scroll drives each actor in turn.
  // f runs 0..n as you scroll; actor i wipes in around f = i, then bleeds into colour and is named.
  (function () {
    var sec = document.querySelector("[data-cast]");
    if (!sec) return;
    var frames = [].slice.call(sec.querySelectorAll("[data-cast-frame]"));
    var ticks = [].slice.call(sec.querySelectorAll("[data-cast-go]"));
    var now = sec.querySelector("[data-cast-now]");
    var track = sec.querySelector(".cast-track");
    var n = frames.length;
    if (reduce || !n || !track) {
      frames.forEach(function (f) { f.classList.add("is-named"); });
      return;
    }
    sec.classList.add("is-seq");
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function ease(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    var vh = 1, top = 0, ticking = false, last = -1, inView = false;
    function measure() {
      vh = sec.querySelector(".cast-pin").offsetHeight || window.innerHeight;
      top = track.getBoundingClientRect().top + window.scrollY;
    }
    function render() {
      ticking = false;
      var f = clamp((window.scrollY - top) / vh, -1, n);
      var cur = 0;
      frames.forEach(function (fr, i) {
        var w = i === 0 ? 1 : ease(i - 0.3, i + 0.12, f);
        var next = i + 1 < n ? ease(i + 0.7, i + 1.12, f) : 0;
        var c = ease(i + (i === 0 ? -0.05 : 0.12), i + 0.62, f);
        if (w > 0.5) cur = i;
        fr.style.setProperty("--w", w.toFixed(4));
        fr.style.setProperty("--g", (1 - c).toFixed(3));
        fr.style.setProperty("--b", (1 - next * 0.55).toFixed(3));
        fr.style.setProperty("--s", (1.07 - 0.07 * ease(i - 0.3, i + 0.9, f)).toFixed(4));
        fr.classList.toggle("is-off", w <= 0 || next >= 1);
        fr.classList.toggle("is-named", f > i + 0.18 && f < i + 0.95 || (i === n - 1 && f > i + 0.18));
        if (ticks[i]) ticks[i].firstChild.style.setProperty("--p", clamp(f - i + 0.3, 0, 1).toFixed(3));
      });
      if (cur !== last) {
        last = cur;
        if (now) now.textContent = (cur < 9 ? "0" : "") + (cur + 1);
        ticks.forEach(function (t, i) { if (i === cur) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current"); });
      }
      var r = sec.querySelector(".cast-pin").getBoundingClientRect();
      var pinned = r.top <= 1 && r.bottom >= vh - 1;
      document.body.classList.toggle("in-cast", pinned);
    }
    function onScrollCast() { if (!ticking && inView) { ticking = true; requestAnimationFrame(render); } }
    measure(); render();
    window.addEventListener("scroll", onScrollCast, { passive: true });
    window.addEventListener("resize", function () { measure(); render(); });
    window.addEventListener("load", function () { measure(); render(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        inView = en[0].isIntersecting;
        if (inView) { measure(); render(); } else document.body.classList.remove("in-cast");
      }, { rootMargin: "50% 0px 50% 0px" }).observe(track);
    } else inView = true;
    function go(i) { measure(); window.scrollTo({ top: top + (i + 0.55) * vh, behavior: "smooth" }); }
    ticks.forEach(function (t, i) { t.addEventListener("click", function () { go(i); }); });
    // Arrow keys step through actors while a cast control has focus.
    sec.addEventListener("keydown", function (e) {
      if (!e.target.closest || !e.target.closest(".cast-ticks")) return;
      var i = ticks.indexOf(e.target);
      if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); i = Math.min(n - 1, i + 1); ticks[i].focus(); go(i); }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); i = Math.max(0, i - 1); ticks[i].focus(); go(i); }
    });
  })();

  // Background clip: loads only near the viewport, silent and looping. Reduced motion keeps the still.
  document.querySelectorAll("[data-lazy-video]").forEach(function (v) {
    if (reduce) return;
    function start() {
      var srcs = [].slice.call(v.querySelectorAll("source"));
      var small = window.matchMedia("(max-width: 900px)").matches;
      srcs.forEach(function (s) {
        var m = s.getAttribute("media");
        if ((m && !small) || (!m && small)) { s.remove(); return; }
        s.removeAttribute("media");
        s.src = s.getAttribute("data-src");
      });
      v.muted = true;
      v.load();
      v.addEventListener("playing", function () { v.classList.add("is-playing"); }, { once: true });
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    }
    if (!("IntersectionObserver" in window)) { start(); return; }
    var started = false;
    new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (e.isIntersecting && !started) { started = true; start(); }
        else if (started) { if (e.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); }
      });
    }, { rootMargin: "300px 0px" }).observe(v);
  });


  // Closing ask group photo: a small pointer-follow zoom, fine pointers only.
  (function () {
    var wrap = document.querySelector("[data-ask-shot]");
    if (!wrap || reduce) return;
    var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine) return;
    var img = wrap.querySelector("img");
    if (!img) return;
    function move(e) {
      var r = wrap.getBoundingClientRect();
      var x = ((e.clientX - r.left) / r.width) * 2 - 1;
      var y = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (x < -1) x = -1; if (x > 1) x = 1;
      if (y < -1) y = -1; if (y > 1) y = 1;
      img.style.transform = "perspective(900px) rotateX(" + (-y * 1.5).toFixed(2) + "deg) rotateY(" + (x * 2).toFixed(2) + "deg) scale(1.03) translate3d(" + (x * 8).toFixed(1) + "px," + (y * 6).toFixed(1) + "px,0)";
    }
    function leave() { img.style.transform = ""; }
    wrap.addEventListener("pointermove", move);
    wrap.addEventListener("pointerleave", leave);
  })();

})();
