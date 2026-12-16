/* Echolane waitlist — smooth scroll (Lenis) + scroll animations (GSAP ScrollTrigger).
   Everything here is optional polish: if a library fails to load, or the visitor
   prefers reduced motion, the page simply shows without animation. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;
  var showAll = function () { root.classList.remove("js-motion"); };
  var NAV_OFFSET = -96;

  // ---------- smooth scroll ----------
  var lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new window.Lenis({ duration: 1.15, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
    window.echolaneLenis = lenis;
  }

  // in-page links (#register, #faq …) glide instead of jumping
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href");
    if (id.length < 2) return;
    var el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    var target = id === "#register" ? document.getElementById("regCard") : el;
    if (lenis) lenis.scrollTo(target, { offset: id === "#join" ? 0 : NAV_OFFSET });
    else target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    if (id === "#register") setTimeout(function () { var f = document.getElementById("fullName"); if (f && !f.closest("[hidden]")) f.focus({ preventScroll: true }); }, reduce ? 0 : 900);
  });

  // after a successful sign-up, bring the confirmation into view
  document.addEventListener("waitlist:done", function () {
    var card = document.getElementById("regCard");
    if (lenis) lenis.scrollTo(card, { offset: NAV_OFFSET }); else card.scrollIntoView({ block: "start" });
  });

  // run a frame loop only while its section is on screen
  function whileVisible(el, step) {
    var on = false, last = 0, id = 0;
    function frame(t) { var dt = last ? Math.min(t - last, 50) / 1000 : 0; last = t; step(dt, t / 1000); id = requestAnimationFrame(frame); }
    new IntersectionObserver(function (es) {
      var vis = es[0].isIntersecting;
      if (vis && !on) { on = true; last = 0; id = requestAnimationFrame(frame); }
      if (!vis && on) { on = false; cancelAnimationFrame(id); }
    }, { rootMargin: "100px" }).observe(el);
  }

  // ---------- footer waves: lines flow continuously ----------
  (function () {
    var svg = document.querySelector(".waves");
    if (!svg || reduce) return;
    var paths = svg.querySelectorAll("path"), W = 1440, n = paths.length;
    whileVisible(svg, function (dt, t) {
      for (var i = 0; i < n; i++) {
        var amp = 18 + i * 2.2, ph = i * .42, y0 = 40 + i * 15, d = "";
        var a = t * (.45 + i * .015), b = t * (1.1 - i * .025);
        for (var x = 0; x <= W; x += 12) {
          var y = y0 + Math.sin(x / 210 + ph + a) * amp * (0.85 + 0.15 * Math.sin(t * .5 + i)) + Math.sin(x / 90 + ph * 2 - b) * 4;
          d += (x ? "L" : "M") + x + " " + y.toFixed(1);
        }
        paths[i].setAttribute("d", d);
      }
    });
  })();

  // ---------- creator cards: endless conveyor along the arc ----------
  var conveyor = (function () {
    var box = document.querySelector(".end-cards");
    if (!box || reduce) return null;
    var originals = Array.prototype.slice.call(box.querySelectorAll(".ec"));
    if (!originals.length) return null;
    var cards = [], pitch = 0, total = 0, offset = 0, boost = 0, hover = false, cw = 0, ch = 0;

    function layout() {
      cards.forEach(function (c) { if (c.dataset.clone) c.remove(); });
      originals.forEach(function (c) { c.style.position = "absolute"; c.style.left = "0"; c.style.top = "0"; });
      var gap = parseFloat(getComputedStyle(box).columnGap) || 16;
      cw = originals[0].offsetWidth; ch = originals[0].offsetHeight; pitch = cw + gap;
      cards = originals.slice();
      while (cards.length * pitch < box.clientWidth + pitch * 3) {
        originals.forEach(function (c) { var k = c.cloneNode(true); k.dataset.clone = "1"; box.appendChild(k); cards.push(k); });
      }
      total = cards.length * pitch;
      var edge = (box.clientWidth / 2 + pitch) / pitch;
      box.style.height = (ch + Math.min(edge * edge * 4, 60) + (parseFloat(getComputedStyle(box).paddingBottom) || 0)) + "px";
      place();
    }
    function place() {
      var mid = box.clientWidth / 2;
      for (var k = 0; k < cards.length; k++) {
        var x = ((k * pitch + offset) % total + total) % total - pitch;
        var d = (x + cw / 2 - mid) / pitch;
        cards[k].style.transform = "translate3d(" + x.toFixed(1) + "px," + (d * d * 4).toFixed(1) + "px,0) rotate(" + (d * 2.6).toFixed(2) + "deg)";
      }
    }
    layout();
    var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(layout, 150); });
    box.addEventListener("pointerenter", function () { hover = true; });
    box.addEventListener("pointerleave", function () { hover = false; });
    var speed = 0;
    whileVisible(box, function (dt) {
      var target = hover ? 8 : 38;                           // px per second; eases down on hover
      speed += (target - speed) * Math.min(1, dt * 3);
      boost *= Math.pow(.05, dt);                             // scroll nudges fade out
      offset -= (speed + boost) * dt;                         // moves right-to-left
      place();
    });
    return { nudge: function (v) { boost = Math.min(boost + Math.abs(v) * 6, 420); } };
  })();
  if (lenis && conveyor) lenis.on("scroll", function (e) { conveyor.nudge(e.velocity || 0); });

  // ---------- animations ----------
  if (reduce || !window.gsap || !window.ScrollTrigger) {
    showAll();
    if (lenis) { (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(0); }
    return;
  }
  var gsap = window.gsap, ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);

  if (lenis) {
    lenis.on("scroll", ST.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  var q = function (s) { return gsap.utils.toArray(s); };
  var ease = "power3.out";

  // hero: copy lines rise in, then the registration card
  var tl = gsap.timeline({ defaults: { ease: ease } });
  tl.fromTo(".nav", { y: -24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .7 })
    .fromTo(q('[data-reveal="hero"]'), { y: 36, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .9, stagger: .09 }, "-=.35")
    .fromTo('[data-reveal="card"]', { y: 60, autoAlpha: 0, scale: .97 }, { y: 0, autoAlpha: 1, scale: 1, duration: 1 }, "-=.8");

  // hero spiral turns very slowly, and sinks a little as you scroll away
  gsap.to(".wl-sp", { rotate: 360, duration: 240, ease: "none", repeat: -1 });
  gsap.to(".wl-sp", { yPercent: 12, ease: "none", scrollTrigger: { trigger: ".wl-hero", start: "top top", end: "bottom top", scrub: true } });

  // section headings + blocks
  q('[data-reveal="up"]').forEach(function (el) {
    gsap.fromTo(el, { y: 48, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1, ease: ease, scrollTrigger: { trigger: el, start: "top 85%" } });
  });

  // groups (perk cards, FAQ rows) come in one after another
  var groups = new Map();
  q('[data-reveal="stagger"]').forEach(function (el) { var p = el.parentElement; if (!groups.has(p)) groups.set(p, []); groups.get(p).push(el); });
  groups.forEach(function (els, parent) {
    gsap.fromTo(els, { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .85, ease: ease, stagger: .1, scrollTrigger: { trigger: parent, start: "top 82%" } });
  });

  // perk card photo + spiral drift (parallax)
  gsap.fromTo(".pkimg", { yPercent: 8 }, { yPercent: -6, ease: "none", scrollTrigger: { trigger: ".pk", start: "top bottom", end: "bottom top", scrub: true } });
  gsap.fromTo(".pksp", { rotate: -25 }, { rotate: 25, ease: "none", scrollTrigger: { trigger: ".pk", start: "top bottom", end: "bottom top", scrub: true } });

  // ending: the card conveyor rises into view (the cards themselves are moved by the loop above)
  gsap.from(".end-cards", { y: 80, autoAlpha: 0, duration: 1.2, ease: "power4.out", scrollTrigger: { trigger: ".end-cards", start: "top 95%" } });
  gsap.to(".end-sp", { rotate: 30, ease: "none", scrollTrigger: { trigger: ".end", start: "top bottom", end: "bottom top", scrub: true } });

  // ending waves swell in as the footer arrives
  gsap.from(".waves", { autoAlpha: 0, yPercent: 15, duration: 1.4, ease: "power2.out", scrollTrigger: { trigger: ".wave-band", start: "top 98%" } });

  // nothing hidden must stay hidden if a trigger never fires (e.g. very tall screens)
  window.addEventListener("load", function () { ST.refresh(); });
  root.classList.add("motion-ready");
})();
