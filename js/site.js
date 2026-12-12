// Mochi's Escape site: Lenis smooth scroll and GSAP scroll scenes over the painted art.
(() => {
  "use strict";
  const reduceMotion = document.documentElement.classList.contains("no-motion");   // set by motion.js

  // ---------- Searchlight scene layout ----------
  // Measured on img/night_rooftops.webp (1536x1024, v2): the walkway Mochi runs on, and the bench she slides under.
  const PAINT = { w: 1536, h: 1024, ground: 880, benchL: 925, benchR: 1240 };
  const MOCHI_W = 1446;        // widest pose (run_extended) in source pixels; see img/sizes.json
  const MOCHI_SCALE = 0.19;    // Mochi in painting pixels per source pixel: low enough to fit under the bench
  const scene = document.querySelector(".search");
  const mochi = scene.querySelector(".mochi");
  const turnEl = scene.querySelector(".mochi__turn");
  const rig = scene.querySelector(".search__rig");
  const cone = scene.querySelector(".beam__cone");
  const pool = scene.querySelector(".beam__pool");
  const dust = scene.querySelector(".dust");
  const goals = [...scene.querySelectorAll(".mission__goals li")];
  const detectEl = scene.querySelector(".detect");
  const detectState = scene.querySelector(".detect__state");
  const timeEl = scene.querySelector(".spycam__time");
  // The drone's lens in its own image (dog_drone.webp 1014x572): glass centre and half-width, as fractions.
  const LENS = { x: 0.478, y: 0.918, half: 0.074 };
  const poses = {};
  scene.querySelectorAll(".mochi__pose").forEach((img) => { poses[img.dataset.pose] = img; });
  let geo = null;

  function layoutSearch() {
    const vw = scene.clientWidth, vh = scene.clientHeight;
    const s = Math.max(vw / PAINT.w, vh / PAINT.h);          // cover
    const benchC = (PAINT.benchL + PAINT.benchR) / 2;
    // Keep the bench about 62% across on narrow screens, never past the painting's edges.
    const bgx = Math.min(0, Math.max(vw - PAINT.w * s, vw * 0.62 - benchC * s));
    const k = MOCHI_SCALE * s;
    scene.style.setProperty("--s", s);
    scene.style.setProperty("--bgx", bgx);
    scene.style.setProperty("--ground", (PAINT.h - PAINT.ground) * s);
    scene.style.setProperty("--k", k);
    const saved = rig.style.transform;
    rig.style.transform = "none";                                   // measure the drone where CSS puts it
    const sceneBox = scene.getBoundingClientRect(), rigBox = rig.getBoundingClientRect();
    rig.style.transform = saved;
    geo = {
      vw, vh, s, mw: MOCHI_W * k,
      benchL: bgx + PAINT.benchL * s, benchR: bgx + PAINT.benchR * s, benchC: bgx + benchC * s,
      groundY: vh - (PAINT.h - PAINT.ground) * s,
      lensX: rigBox.left - sceneBox.left + rigBox.width * LENS.x,
      lensY: rigBox.top - sceneBox.top + rigBox.height * LENS.y,
      lensHalf: rigBox.width * LENS.half,
      poolR: Math.max(150 * s, MOCHI_W * k * 0.55),
    };
    scene.querySelector(".beam").setAttribute("viewBox", `0 0 ${vw} ${vh}`);
  }

  let curPose = "run_extended";
  function setPose(name) {
    if (name === curPose) return;
    poses[curPose].classList.remove("is-on");
    poses[name].classList.add("is-on");
    curPose = name;
  }

  // Which way Mochi faces: 1 = right (scrolling down), -1 = left (scrolling back up). She keeps facing the way she
  // last ran. A few pixels of travel are needed before she turns, so a jittery finger or wheel cannot make her flicker.
  const TURN_AFTER = 0.006;    // of the pinned scroll: about 10 px
  const face = { dir: 1, v: 1, turning: false, farP: 0 };
  function drawFace() {
    const v = Math.sign(face.v || 1) * Math.max(Math.abs(face.v), 0.4);      // never paper-thin halfway round
    const hop = curPose === "slide" ? 0 : (1 - Math.abs(face.v)) * -14 * geo.s;
    turnEl.style.transform = `translateY(${hop}px) scaleX(${v})`;
  }
  function steer(p) {
    if ((p - face.farP) * face.dir >= 0) { face.farP = p; return; }          // still going the same way
    if (Math.abs(p - face.farP) < TURN_AFTER) return;
    face.dir = -face.dir;
    face.farP = p;
    face.turning = true;
    gsap.to(face, { v: face.dir, duration: 0.24, ease: "power2.inOut", overwrite: true, onUpdate: drawFace,
      onComplete: () => { face.turning = false; renderSearch(live.p); drawFace(); } });
  }

  function puff(x) {
    if (reduceMotion || !window.gsap) return;
    const d = document.createElement("div");
    d.className = "puff";
    d.style.left = x + "px";
    d.style.top = geo.groundY + "px";
    dust.appendChild(d);
    gsap.fromTo(d, { scale: 0.4, autoAlpha: 1 }, { scale: 1.3, x: -30 * geo.s * face.dir, y: -10 * geo.s, autoAlpha: 0, duration: 0.45, ease: "power2.out", onComplete: () => d.remove() });
  }

  const lerp = (a, b, t) => a + (b - a) * Math.min(Math.max(t, 0), 1);
  let lastStep = null;
  const smooth = (t) => t * t * (3 - 2 * t);

  // Where the light lands, as the drone scans: back and forth over the right of the roof while Mochi runs in,
  // onto the bench (p = 0.5) while she hides under it, then away to the left while she runs off to the right.
  function beamTarget(p) {
    const g = geo, W = g.vw;
    const keys = [[0, W * 0.92], [0.14, W * 0.64], [0.26, W * 0.95], [0.5, g.benchC], [0.75, W * 0.08], [0.9, W * 0.34], [1, W * 0.12]];
    for (let i = 1; i < keys.length; i++) {
      if (p <= keys[i][0]) {
        const [p0, x0] = keys[i - 1], [p1, x1] = keys[i];
        return x0 + (x1 - x0) * smooth((p - p0) / (p1 - p0));
      }
    }
    return keys[keys.length - 1][1];
  }

  const live = { p: 0.5, hover: 0, detect: 0, mochiX: 0, hidden: false };
  const pad = (n) => String(n).padStart(2, "0");

  // Draw the drone, its beam and the light pool. Called by renderSearch and on every frame while the drone hovers.
  function drawBeam() {
    const g = geo;
    if (!g) return;
    const tx = beamTarget(live.p);
    const lx = g.lensX, ly = g.lensY + live.hover;
    const ang = Math.atan2(tx - lx, g.groundY - ly);                       // 0 = straight down
    const tilt = Math.max(-10, Math.min(10, -ang * 180 / Math.PI * 0.3)); // the drone leans toward its light
    rig.style.transform = `translateY(${live.hover}px) rotate(${tilt}deg)`;
    const c = Math.cos(tilt * Math.PI / 180), sn = Math.sin(tilt * Math.PI / 180);
    const ax = lx - g.lensHalf * c, ay = ly - g.lensHalf * sn, bx = lx + g.lensHalf * c, by = ly + g.lensHalf * sn;
    const r = g.poolR, gy = g.groundY;
    cone.setAttribute("points", `${ax},${ay} ${bx},${by} ${tx + r},${gy} ${tx - r},${gy}`);
    pool.setAttribute("cx", tx); pool.setAttribute("cy", gy);
    pool.setAttribute("rx", r * 1.15); pool.setAttribute("ry", r * 0.3);
    // Detection: how close the light is to Mochi while she is out in the open.
    const mc = live.mochiX + g.mw / 2;
    const raw = live.hidden ? 0 : Math.max(0, 1 - Math.abs(tx - mc) / (r * 3.2));
    live.detect += (raw - live.detect) * 0.18;
    const d = live.detect;
    detectEl.style.setProperty("--detect", d.toFixed(3));
    const near = Math.abs(tx - mc) < r * 3.2;
    const st = live.hidden && near ? "hidden" : d < 0.12 ? "sneak" : d < 0.4 ? "careful" : "close";
    if (detectState.dataset.s !== st) {
      detectState.dataset.s = st;
      detectState.textContent = { hidden: "Hidden", sneak: "Sneaking", careful: "Careful...", close: "Too close!" }[st];
    }
    const searching = tx > g.benchL && tx < g.benchR;               // the light is on the bench: the drone is curious
    scene.classList.toggle("is-searching", searching);
    scene.style.setProperty("--eye", (0.3 + 0.6 * Math.max(searching ? 0.7 : 0, d)).toFixed(2));
  }

  // p runs 0..1 over the pinned scroll. Run to the bench, slide under it while the beam passes, pop up, run off.
  // Scrolling back up she runs the same path the other way, ducking under the bench from its right side.
  function renderSearch(p) {
    const g = geo, mw = g.mw;
    const xStart = -mw * 1.1, xSlideIn = g.benchL - mw, xSlideOut = g.benchR - mw, xEnd = g.vw + mw * 0.2;
    let x;
    if (p < 0.36) x = lerp(xStart, xSlideIn, p / 0.36);                                // run in
    else if (p < 0.62) { const t = (p - 0.36) / 0.26; x = lerp(xSlideIn, xSlideOut, 1 - (1 - t) * (1 - t)); }   // slide, slowing down
    else if (p < 0.66) x = xSlideOut;                                                  // pop up
    else x = lerp(xSlideOut, xEnd, (p - 0.66) / 0.34);                                 // run off
    // Going right she is down until 0.62. Going left she goes down as her nose reaches the bench's right end, and stays
    // down until 0.38, when the light has moved off the bench: standing up any sooner would put her right in it.
    const sliding = face.dir > 0 ? p >= 0.36 && p < 0.62 : p > 0.38 && x < g.benchR;
    let pose, step;
    if (sliding) {
      pose = "slide";
      step = 100 + Math.floor((x - xSlideIn) / (g.benchR - g.benchL) * 5);
    } else if (face.turning || (face.dir > 0 && p >= 0.62 && p < 0.66)) {              // tucked in: turning, or popping up
      pose = "run_gathered";
      step = 200;
    } else {
      const out = p >= 0.62;
      const n = Math.floor((x - (out ? xSlideOut : xStart)) / (mw * 0.45));
      step = (out ? 300 : 0) + n;
      pose = n % 2 ? "run_gathered" : "run_extended";
    }
    setPose(pose);
    const bob = pose === "run_gathered" ? -8 * g.s : 0;
    mochi.style.transform = `translate(${x}px, ${bob}px)`;
    live.p = p;
    live.mochiX = x;
    const mc = x + mw / 2;
    live.hidden = pose === "slide" && mc > g.benchL && mc < g.benchR;
    goals.forEach((li) => li.classList.toggle("done", p >= parseFloat(li.dataset.at)));
    const sec = Math.floor(p * 59), fr = Math.floor((p * 59 * 24) % 24);
    timeEl.textContent = `23:47:${pad(sec)}:${pad(fr)}`;
    if (lastStep !== null && step !== lastStep && (pose === "run_extended" || pose === "slide")) puff(x + mw * (face.dir > 0 ? 0.06 : 0.94));   // behind her back paws
    lastStep = step;
    drawBeam();
  }

  layoutSearch();
  renderSearch(0.5);   // the still frame without motion: Mochi under the bench, beam on the bench
  live.detect = 0;
  drawBeam();

  // ---------- Motion ----------
  if (reduceMotion || !window.gsap || !window.ScrollTrigger || !window.Lenis) {
    window.addEventListener("resize", () => { layoutSearch(); renderSearch(0.5); });
    return;
  }
  gsap.registerPlugin(ScrollTrigger, SplitText);

  // Where an element's top will be on the page. The wrapper around How to play is held still for a while, and anything
  // inside it is that much further down than it looks until the hold is over.
  const play = document.querySelector(".play");
  function pageTop(el) {
    const y = window.scrollY, hold = ScrollTrigger.getAll().find((t) => t.pin === play);
    const left = hold && el.closest(".play") && el !== play && !el.matches(".how") ? hold.end - Math.min(Math.max(y, hold.start), hold.end) : 0;
    return el.getBoundingClientRect().top + y + left;
  }
  window.mochiPageTop = pageTop;   // motion.js returns you to your section with it

  // Lenis drives the scroll; GSAP's ticker drives Lenis so both share one clock.
  // holdAt (set by How to play) is the furthest a wheel or trackpad swipe may go for now, or null.
  let holdAt = () => null;
  const lenis = new Lenis({ lerp: 0.1, virtualScroll: (e) => {
    if (e.event.type !== "wheel" || e.event.ctrlKey || e.deltaY <= 0) return true;      // down only; ctrl+wheel is zoom
    const limit = holdAt(), from = lenis.targetScroll;
    if (limit === null || from > limit + 2 || from + e.deltaY <= limit) return true;
    e.deltaY = Math.max(limit - from, 0);
    if (e.event.cancelable) e.event.preventDefault();      // Lenis leaves a step of 0 to the browser, which would scroll
    return true;
  } });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    const target = document.querySelector(a.getAttribute("href"));
    if (target) { e.preventDefault(); lenis.scrollTo(pageTop(target) - (target.id === "download" ? 100 : 0)); }
  }));

  // Hero intro: the painting settles, then the logo letters drop in like they're landing on a roof.
  const logoSplit = new SplitText(".logo .line", { type: "chars" });
  gsap.timeline({ defaults: { ease: "back.out(2.2)" } })
    .from(".hero__bg", { scale: 1.08, autoAlpha: 0, duration: 1.1, ease: "power2.out" })
    .from(logoSplit.chars, { yPercent: -120, rotate: () => gsap.utils.random(-25, 25), autoAlpha: 0, duration: 0.6, stagger: 0.035 }, "-=0.5")
    .from(".hero .store", { y: 24, autoAlpha: 0, duration: 0.45, stagger: 0.08, clearProps: "transform" }, "-=0.25");   // a leftover transform would put the hover ears in front

  // Hero parallax: the painting drifts slower than the page as you scroll away.
  gsap.to(".hero__bg", { yPercent: 12, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  gsap.to(".hero__copy", { yPercent: -25, autoAlpha: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "70% top", scrub: true } });
  gsap.to(".scroll-cue", { y: 8, repeat: -1, yoyo: true, duration: 0.8, ease: "sine.inOut" });

  // Story: the panel lands, each line pops in, the kittens bounce up.
  gsap.from(".story .panel", { y: 80, rotate: -2, autoAlpha: 0, duration: 0.8, ease: "power3.out",
    scrollTrigger: { trigger: ".story", start: "top 75%" } });
  gsap.from(".story__lead", { y: 16, autoAlpha: 0, duration: 0.5, ease: "power2.out",
    scrollTrigger: { trigger: ".story__lead", start: "top 85%" } });
  gsap.from(".story__lines p", { x: -30, autoAlpha: 0, duration: 0.5, stagger: 0.18, ease: "power2.out",
    scrollTrigger: { trigger: ".story__lines", start: "top 80%" } });
  gsap.from(".kittens", { y: 50, scale: 0.85, rotate: 5, autoAlpha: 0, duration: 0.7, delay: 0.5, ease: "back.out(2)",
    scrollTrigger: { trigger: ".story__lines", start: "top 80%" } });

  // Searchlight: pinned, scrubbed by scroll. The drone hovers on its own clock.
  const state = { p: 0 };
  renderSearch(0);
  gsap.to(state, {
    p: 1, ease: "none", onUpdate: () => { steer(state.p); renderSearch(state.p); },
    scrollTrigger: { trigger: scene, start: "top top", end: "+=200%", pin: true, scrub: 0.5 },
  });
  gsap.from(".mission", { autoAlpha: 0, x: -40, rotate: -6, duration: 0.6, ease: "back.out(1.8)", scrollTrigger: { trigger: scene, start: "top 60%" } });
  // The drone hovers on its own clock; the beam is redrawn every frame while the scene is on screen.
  gsap.to(live, { hover: 8, repeat: -1, yoyo: true, duration: 1.4, ease: "sine.inOut" });
  let onScreen = false;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(scene);
  gsap.ticker.add(() => { if (onScreen) drawBeam(); });
  ScrollTrigger.addEventListener("refresh", () => { layoutSearch(); renderSearch(state.p); });

  // How to play: each word swerves in like Mochi changing rows, then its card swerves in after it.
  const how = document.querySelector(".how"), cardsEl = how.querySelector(".cards");
  const howWords = gsap.utils.toArray(".how .h2 span");
  const howCards = gsap.utils.toArray(".how .card");
  // One swerve: race in from the side (1 = right, -1 = left), weave up, down and level out, leaning into each turn.
  function swerve(el, side, size) {
    return gsap.timeline()
      .fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.08, ease: "none" }, 0)
      .fromTo(el, { x: side * window.innerWidth * 0.7 }, { x: 0, duration: 0.75, ease: "power2.out" }, 0)
      .to(el, { duration: 0.8, ease: "none", keyframes: { y: [size, -size * 0.65, size * 0.3, 0], rotate: [0, side * 10, side * -6, 0], easeEach: "sine.inOut" } }, 0);
  }
  function swerveCard(card, side) {
    return swerve(card, side, 70)
      .fromTo(card.querySelector(".card__icon"), { scale: 0.5 }, { scale: 1, duration: 0.4, ease: "back.out(3)" }, 0.5);
  }
  gsap.matchMedia().add({ wide: "(min-width: 1150px) and (min-height: 600px)", narrow: "not all and (min-width: 1150px) and (min-height: 600px)" }, (ctx) => {
    if (ctx.conditions.wide) {
      // All four cards fit in one row: hold the page while the four pairs arrive, one pair per stretch of scroll.
      // The timeline chases the scroll position, so the order holds however fast you scroll, and it runs back on the way up.
      const tl = gsap.timeline({ paused: true }), stops = [0];
      howWords.forEach((word, i) => {
        tl.add(swerve(word, 1, 60), stops[i]).add(swerveCard(howCards[i], 1), stops[i] + 0.35);
        stops.push(tl.duration());
      });
      const at = [0, 0.35, 0.65, 0.95];     // screens scrolled since the section's top passed 45% of the window
      let beat = 0;
      const chase = (self) => {
        const gone = (self.scroll() - self.start) / window.innerHeight;
        const want = at.filter((d) => gone > d).length;
        if (want === beat) return;
        beat = want;
        const left = Math.abs(stops[want] - tl.time());
        gsap.to(tl, { time: stops[want], duration: Math.min(left, 1 + left * 0.2), ease: "none", overwrite: true });
      };
      // Touch flings cannot be held back below, so a touch screen gets a longer stretch to fling through.
      const pin = ScrollTrigger.create({ trigger: play, start: "top top", end: matchMedia("(pointer: coarse)").matches ? "+=140%" : "+=80%", pin: true });
      // One hard swipe could carry the page past the cards before they were in. The first time down, stop it where
      // the cards are still in place until the last one lands (never longer than 4 seconds), then let go for good.
      let seen = false, heldSince = 0;
      holdAt = () => {
        if (seen || lenis.targetScroll > pin.end + 2) return null;
        if (tl.time() >= tl.duration() - 0.25) { seen = true; return null; }
        if (!heldSince && lenis.targetScroll >= pin.end - 2) heldSince = performance.now();
        if (heldSince && performance.now() - heldSince > 4000) { seen = true; return null; }
        return pin.end - 1;
      };
      ScrollTrigger.create({ trigger: how, start: "top 45%", end: "+=135%", onUpdate: chase, onRefresh: chase, onLeave: chase, onLeaveBack: chase });
      return () => { holdAt = () => null; };
    } else {
      // Cards are stacked: the words come in together, then each card as you reach it, from alternate sides.
      const acts = [];
      const playAt = (tl, trigger, start) => {
        tl.pause(0);
        const go = (speed) => { if (tl.paused() || tl.reversed()) tl.timeScale(1 + gsap.utils.clamp(0, 2, (speed - 900) / 1000)).play(); };
        acts.push({ go, at: ScrollTrigger.create({ trigger, start, onEnter: (self) => go(Math.abs(self.getVelocity())), onLeaveBack: () => tl.timeScale(1).reverse() }) });
      };
      const words = gsap.timeline();
      howWords.forEach((word, i) => words.add(swerve(word, 1, 40), i * 0.22));
      playAt(words, how.querySelector(".h2"), "top 84%");
      // measured from the grid, because the cards themselves are parked off to the side
      howCards.forEach((card, i) => playAt(swerveCard(card, i % 2 ? 1 : -1), cardsEl, () => `top+=${card.offsetTop - cardsEl.offsetTop} 82%`));
      // A fling can pass a card before it has landed. So look ahead: the faster the page moves, the earlier the cards
      // start (and the quicker they come in), and they are in place when you get to them.
      ScrollTrigger.create({ trigger: how, start: "top 400%", end: "bottom top", onUpdate: (self) => {
        const speed = Math.min(self.getVelocity(), 5000);
        const ahead = (speed - 1400) * 0.5;      // pixels; nothing at an ordinary pace, so the swerve is still seen
        if (ahead > 0) acts.forEach(({ go, at }) => { if (self.scroll() < at.start && self.scroll() + ahead > at.start) go(speed); });
      } });
    }
  });

  // Final call.
  gsap.from(".clip", { y: 90, autoAlpha: 0, duration: 0.6, stagger: 0.12, ease: "back.out(1.5)", clearProps: "transform",
    scrollTrigger: { trigger: ".clips", start: "top 88%", pinnedContainer: play } });
  gsap.from(".final .h2, .final p, .final .store", { y: 40, autoAlpha: 0, duration: 0.5, stagger: 0.08, ease: "power2.out", clearProps: "transform",
    scrollTrigger: { trigger: "#download", start: "top 85%", pinnedContainer: play } });

  window.addEventListener("load", () => ScrollTrigger.refresh());
})();
