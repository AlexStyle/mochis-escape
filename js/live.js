/* Living hero: the painting's own cats breathe, sway, blink and twitch, and ink birds cross the sky.
   Sprites and positions come from tools/make_live_layers.py (js/live_layout.js), in painting pixels.
   The layer sits inside .hero__bg, so it shares the painting's intro, cover sizing and scroll drift. */
(() => {
  const L = window.MOCHI_LIVE;
  const bg = document.querySelector(".hero__bg");
  if (!L || !bg) return;
  const reduce = document.documentElement.classList.contains("no-motion");   // set by motion.js
  const phone = window.matchMedia("(max-width: 640px)");  // same breakpoint as the CSS painting swap
  const SVG = "http://www.w3.org/2000/svg";
  const WING_UP = "M-7,1 Q-3.6,-4.2 0,0.4 Q3.6,-4.2 7,1";
  const WING_DOWN = "M-7,2.6 Q-3.6,0.6 0,0.4 Q3.6,0.6 7,2.6";
  let layer = null, timers = [], tweens = [], shot = null, onScreen = true;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  function clear() {
    timers.forEach(clearTimeout); timers = [];
    tweens.forEach((t) => t.kill()); tweens = [];
    if (layer) layer.remove();
    layer = null;
  }

  function build() {
    clear();
    shot = phone.matches ? "mobile" : "hero";
    const S = L[shot];
    layer = document.createElement("div");
    layer.className = "hero__live";
    layer.style.width = S.w + "px";
    layer.style.height = S.h + "px";

    const parts = {};
    for (const p of S.parts) {
      const [x, y, w, h] = p.box;
      const img = new Image();
      img.src = `img/live/${shot}_${p.name}_day.webp?v=1`;      // sunset's and night's copies: js/windows.js
      img.alt = "";
      img.className = `live-part live-${p.anim}`;
      Object.assign(img.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
      if (p.pivot) img.style.transformOrigin = `${p.pivot[0] - x}px ${p.pivot[1] - y}px`;
      layer.appendChild(img);
      parts[p.name] = img;
    }

    // Birds: ink strokes clipped to the open sky, so they come out from behind one building and go behind another.
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "live-birds");
    svg.setAttribute("viewBox", `0 0 ${S.w} ${S.h}`);
    svg.setAttribute("width", S.w);
    svg.setAttribute("height", S.h);
    const clipId = `sky-${shot}`;
    svg.innerHTML = `<defs><clipPath id="${clipId}"><polygon points="${S.sky.map((p) => p.join(",")).join(" ")}"/></clipPath></defs>`;
    const flock = document.createElementNS(SVG, "g");
    flock.setAttribute("clip-path", `url(#${clipId})`);
    svg.appendChild(flock);
    const birds = S.birds.map((path, i) => {
      const g = document.createElementNS(SVG, "g");
      const wing = document.createElementNS(SVG, "path");
      wing.setAttribute("d", WING_UP);
      g.appendChild(wing);
      flock.appendChild(g);
      const start = reduce ? S.birds_static[i] : [path[0], path[1]];
      g.setAttribute("transform", `translate(${start[0]} ${start[1]})`);
      return { g, wing, path };
    });
    layer.appendChild(svg);
    bg.appendChild(layer);
    fit();
    if (reduce) return;

    const all = (anim) => {
      const own = layer;
      if (!own.querySelector(`.live-${anim}`)) return null;
      const each = (fn) => own.querySelectorAll(`.live-${anim}`).forEach((el) => fn(el.classList));
      return { add: (c) => each((l) => l.add(c)), remove: (c) => each((l) => l.remove(c)) };
    };

    // Blink: a quick close, sometimes twice.
    const blink = () => {
      const b = all("blink");      // day, sunset and night each have their own copy of him (js/windows.js)
      if (!b) return;
      if (onScreen) {
        b.add("on");
        later(() => b.remove("on"), 130);
        if (Math.random() < 0.25) later(() => { b.add("on"); later(() => b.remove("on"), 120); }, 320);
      }
      later(blink, rnd(2600, 6200));
    };
    later(blink, rnd(1200, 3000));

    // Ear twitch now and then.
    const twitch = () => {
      const e = all("twitch");
      if (!e) return;
      if (onScreen) {
        e.remove("twitch"); void layer.offsetWidth; e.add("twitch");
      }
      later(twitch, rnd(3800, 9000));
    };
    later(twitch, rnd(2000, 5000));

    // Birds: flap a few beats, glide, flap again, while crossing the sky; then come round again later.
    const g = window.gsap;
    birds.forEach((b, i) => {
      let flapping = true;
      const beat = () => {
        if (onScreen) b.wing.setAttribute("d", flapping && b.wing.getAttribute("d") === WING_UP ? WING_DOWN : WING_UP);
        if (Math.random() < 0.08) flapping = !flapping;
        later(beat, flapping ? rnd(150, 210) : rnd(700, 1300));
      };
      later(beat, rnd(0, 400));
      if (!g) return;
      const [x0, y0, x1, y1] = b.path;
      const pos = { t: 0 };
      const fly = () => {
        pos.t = 0;
        const bob = rnd(5, 10), phase = rnd(0, 6.28), dur = rnd(30, 44);
        tweens.push(g.to(pos, {
          t: 1, duration: dur, ease: "none", delay: i === 0 && !tweens.length ? rnd(0, 2) : rnd(4, 14),
          onUpdate: () => {
            const x = x0 + (x1 - x0) * pos.t;
            const y = y0 + (y1 - y0) * pos.t + Math.sin(pos.t * 9 + phase) * bob;
            b.g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
          },
          onComplete: fly,
        }));
      };
      // the first pass starts part-way across, so the sky is not empty when the page opens
      b.g.setAttribute("transform", `translate(${x0} ${y0})`);
      pos.t = 0;
      const first = rnd(0.25, 0.55) + i * 0.08;
      tweens.push(g.fromTo(pos, { t: first }, {
        t: 1, duration: rnd(30, 44) * (1 - first), ease: "none",
        onUpdate: () => {
          const x = x0 + (x1 - x0) * pos.t, y = y0 + (y1 - y0) * pos.t + Math.sin(pos.t * 9 + i) * 7;
          b.g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        },
        onComplete: fly,
      }));
    });
  }

  // Same geometry as CSS background-size: cover with the painting's background-position.
  function fit() {
    if (!layer) return;
    const S = L[shot];
    const W = bg.clientWidth, H = bg.clientHeight;
    const s = Math.max(W / S.w, H / S.h * (S.zoom || 1));
    const x = (W - S.w * s) * S.pos[0], y = (H - S.h * s) * S.pos[1];
    layer.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
  }

  // Pause everything while the hero is scrolled away.
  new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (layer) layer.classList.toggle("paused", !onScreen);
    tweens.forEach((t) => (onScreen ? t.resume() : t.pause()));
  }).observe(bg);

  window.addEventListener("resize", fit);
  phone.addEventListener("change", build);
  build();
})();
