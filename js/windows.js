/* The Last Light On: a five-minute evening behind every window of the hero and the night scene.
   The hero goes from day through sunset to night and back; each light is a whole picture (painting, windows,
   rooftop cats) and they fade into one another. One clock runs everything. Pictures and timing come from
   tools/story_export.py (img/windows/). The page's own background is the story's first moment, in daylight:
   if any of this is slow, missing or switched off, the page is whole. */
(() => {
  "use strict";
  const bg = document.querySelector(".hero__bg"), search = document.querySelector(".search");
  const saver = navigator.connection && navigator.connection.saveData;      // the visitor asked sites to use less data
  if (!bg || !search || !window.MOCHI_LIVE || saver || document.documentElement.classList.contains("no-motion")) return;

  const LOOP = 300, OPENS = 80, V = "?v=7", LIGHTS = ["day", "sunset", "night"], DIR = "img/windows/";      // the page opens at 1:20 on the story's clock
  const OVER = /^bulbs/;      // hangs in front of windows: on the upper layer, or a window repainting would cover it
  const IN_STORY = { sleep: "roof_grey", tail: "roof_cream", ear: "roof_tux", blink: "roof_tux" };      // rooftop cats with a story of their own need no sprite on top
  // Painting pixels: where the drone flies and Mochi runs. sky hides the drone behind the houses, clip keeps its beam on one roof.
  // run: Mochi from..to; seen: the gap between the houses; roofs: the two ledges she runs on; jumps: [from, to, height there, height here, how high], over the gap, and over the last side ledge and off behind the brick house.
  const FX = {
    hero: { y: 466, low: 540, w: 112, path: [560, 880, 985], beam: 720, mw: 50, open: [592, 912], eyes: [[1285.2, 811, 2.9], [1300, 810.4, 2.9]], clip: [612, 926],
      sky: [[500, 250], [500, 466], [536, 466], [584, 482], [584, 700], [919, 700], [919, 501], [960, 488], [1030, 488], [1030, 250]],
      run: [600, 950], seen: [612, 918.5], roofs: [632, 648], jumps: [[686, 750, 632, 648, 20], [862, 950, 648, 650, 29]] },
    mobile: { y: 1106, low: 1186, w: 100, path: [315, 620, 700], beam: 1420, mw: 50, open: [344, 650], eyes: [[920, 1424.4, 2.4], [932, 1425.6, 2.4]], clip: [353, 667],
      sky: [[262, 850], [262, 1097], [290, 1097], [336, 1112], [336, 1400], [657, 1400], [657, 1128], [697, 1120], [760, 1120], [760, 850]],
      run: [338, 694], seen: [353, 661.5], roofs: [1274, 1288], jumps: [[428, 494, 1274, 1288, 20], [606, 694, 1288, 1290, 29]] },
  };
  const phone = window.matchMedia("(max-width: 640px)");      // same breakpoint as the CSS painting swap

  // ---------- Loading: one scene at a time, only the one that is needed ----------
  const twice = async (job) => { try { return await job(); } catch { await new Promise((r) => setTimeout(r, 1500)); return job(); } };      // a shaky connection
  const picture = (src) => twice(async () => { const i = new Image(); i.src = src; await i.decode(); return i; });
  const file = (name) => picture(DIR + name + V);
  const scenes = {};
  function need(name) {
    if (scenes[name]) return scenes[name].ready ? scenes[name] : null;
    const S = scenes[name] = { ready: false };
    (async () => {
      // never windows without the painting behind them
      S.painting = getComputedStyle(FX[name] ? bg : search).backgroundImage;
      await picture(S.painting.match(/url\("?([^")]+)/)[1]);
      const d = await twice(async () => {
        const r = await fetch(`${DIR}${name}.json?v=8`);
        if (!r.ok) throw new Error(`${name}.json: ${r.status}`);
        return r.json();
      });
      S.img = await Promise.all(Array.from({ length: d.sheets }, (_, i) => file(`${name}_${i}.webp`)));
      if (FX[name]) {
        [S.drone, ...S.run] = await Promise.all(["dog_drone.webp", "mochi_run_extended.webp", "mochi_run_gathered.webp"].map(file));
        S.plates = {};
        for (const light of LIGHTS) S.plates[light] = await file(`${name}_${light}.webp`);
        [S.dawn, S.sun, S.gap, S.moon, S.stars, S.mask, ...S.clouds] = await Promise.all(["dawn", "sun", "gap", "moon", "stars", "mask", ...LIGHTS.map((l) => `clouds_${l}`)].map((p) => file(`${name}_${p}.webp`)));
        await Promise.all(window.MOCHI_LIVE[name].parts.filter((p) => !d.windows[IN_STORY[p.name]]).flatMap((p) => LIGHTS.map((light) => file(`${name}_${p.name}_${light}.webp`))));
      }
      S.cats = new Set(Object.keys(d.windows).filter((n) => n.startsWith("roof_"))); S.fps = d.fps; S.light = d.light; S.sky = d.sky; S.sunway = d.sunway;
      S.under = Object.entries(d.windows).filter(([n]) => !OVER.test(n)).map(([, w]) => w);
      S.over = Object.entries(d.windows).filter(([n]) => OVER.test(n)).map(([, w]) => w);
      S.ready = true;
    })().catch((e) => console.warn("Windows stay still:", e.message));
    return null;
  }

  // ---------- Drawing ----------
  let t = OPENS;
  const tick = (S) => Math.floor(t * S.fps) % (LOOP * S.fps);
  function frameAt(run, k) {
    let a = 0, b = run.length - 1;
    while (a < b) { const m = (a + b + 1) >> 1; if (run[m][0] <= k) a = m; else b = m - 1; }
    return run[a][1];
  }
  function stamp(S, g, w, f) {
    const [s, x, y] = w.at[f], [bx, by, bw, bh] = w.box;
    g.drawImage(S.img[s], x, y, bw, bh, bx, by, bw, bh);
  }
  function paint(S, g, list, shown, light) {      // only windows whose picture changed
    const k = tick(S);
    list.forEach((w, i) => {
      const run = light ? w.run[light] : w.run;
      if (!run) return;
      const f = frameAt(run, k);
      if (shown[i] === f) return;
      shown[i] = f;
      g.clearRect(...w.box);
      stamp(S, g, w, f);
    });
  }
  const ease = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
  const trace = (p, pts) => pts.forEach(([a, b], i) => (i ? p.lineTo(a, b) : p.moveTo(a, b)));
  // How far a light covers the one before it (same sum as score.py).
  function cover([[a, b], [c, d]]) { return t < (d + a) / 2 ? 1 - ease((t - c) / (d - c)) : ease((t - a) / (b - a)); }

  function visitors(S, F, c) {
    const H = c.canvas.height;
    if (t <= 153 || t >= 180.4) { if (c.used) c.clearRect(0, 0, c.canvas.width, H); c.used = false; return; }
    c.used = true;
    c.clearRect(0, 0, c.canvas.width, H);
    c.imageSmoothingQuality = "high";
    const roofOnly = () => { c.save(); c.beginPath(); c.rect(F.clip[0], 0, F.clip[1] - F.clip[0], H); c.clip(); };
    if (t < 179) {      // the drone rises behind the roofs, searches the block and leaves
      const [p0, p1, p2] = F.path;
      const x = t < 172 ? p0 + (p1 - p0) * ease((t - 156) / 16) : p1 + (p2 - p1) * (t - 172) / 7;
      const up = ease((t - 153) / 3.5) * (1 - ease((t - 173.5) / 5));
      const y = F.low + 30 + (F.y - F.low - 30) * up + Math.sin(t * 1.1) * 6;
      const [l, r] = F.open;      // the light shows only while its lamp is clear of the houses
      const a = Math.min(ease((t - 157) / 1.5), 1 - ease((t - 174) / 2), ease((x - l) / 26), ease((r - x) / 26)), aim = x + 60 + Math.sin(t * .9) * 60;
      if (a > 0) {
        const light = c.createLinearGradient(0, y, 0, F.beam + 160);
        light.addColorStop(0, "rgba(255,244,200,.62)"); light.addColorStop(.75, "rgba(255,240,190,.20)"); light.addColorStop(1, "rgba(255,240,190,0)");
        roofOnly();
        c.globalAlpha = a; c.fillStyle = light;
        c.beginPath(); trace(c, [[x - 7, y + 26], [x + 7, y + 26], [aim + 70, F.beam + 160], [aim - 70, F.beam + 160]]); c.fill();
        c.restore();
      }
      const sky = new Path2D(), h = F.w * 572 / 1014;
      trace(sky, F.sky);
      c.save(); c.clip(sky); c.translate(x, y); c.rotate(Math.sin(t * 1.3) * .05);
      c.drawImage(S.drone, -F.w / 2, -h / 2, F.w, h);
      c.restore();
    }
    if (t >= 174) {      // Mochi crosses the roof behind its back
      const x = F.run[0] + (F.run[1] - F.run[0]) * (t - 174) / 6.4, hop = F.jumps.find(([a, b]) => x > a && x < b);
      let y = F.roofs[x < F.jumps[0][1] ? 0 : 1], lean = 0;
      if (hop) {
        const [a, b, y0, y1, up] = hop, v = (x - a) / (b - a);
        y = y0 + (y1 - y0) * v - Math.sin(v * Math.PI) * up;
        lean = -Math.cos(v * Math.PI) * .22;      // nose up on the way up, down on the way down
      }
      const p = S.run[hop ? 0 : Math.floor(t * 7) % 2], h = F.mw * p.naturalHeight / p.naturalWidth;      // stretched out while in the air
      c.save(); c.beginPath(); c.rect(F.seen[0], 0, F.seen[1] - F.seen[0], H); c.clip();
      if (!hop) { c.fillStyle = "rgba(16,8,44,.42)"; c.beginPath(); c.ellipse(x, y - 1, F.mw * .4, 2.2, 0, 0, 7); c.fill(); }      // her shadow on the roof
      c.translate(x, y - h / 2); c.rotate(lean); c.drawImage(p, -F.mw / 2, -h / 2, F.mw, h); c.restore();
    }
  }

  // ---------- The two scenes on the page ----------
  function canvas(w, h) {
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h, className: "windows" });
    c.setAttribute("aria-hidden", "true");
    return c;
  }
  const show = (...cs) => requestAnimationFrame(() => cs.forEach((c) => c.classList.add("is-on")));
  let hero = null, night = null, heroSeen = true, nightNear = false, nightSeen = false;

  // One light: its painting, its windows, and the rooftop cats in its colours. Day is the page's own painting and cats.
  function stage(S, name, light, layer, size) {
    const A = canvas(size.w, size.h), B = canvas(size.w, size.h), box = document.createElement("div");
    let extra = null;
    box.className = "hero__light";
    {
      if (light !== "day") box.style.opacity = 0;
      const plate = S.plates[light].cloneNode();
      plate.alt = "";
      box.append(plate);
      if (light === "sunset") {      // at dawn its glow is where the sun comes up
        const dawn = S.dawn.cloneNode();
        dawn.alt = "";
        dawn.className = "hero__air"; dawn.style.visibility = "hidden";
        box.append(dawn);
        extra = { dawn };
      }
      if (light === "night") {
        const stars = S.stars.cloneNode(), [x, y, w, h] = MOONWAY[name].box, moon = Object.assign(document.createElement("canvas"), { width: w * 2, height: h * 2, className: "hero__moon" });
        stars.alt = "";
        stars.className = "hero__stars";
        Object.assign(moon.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
        const air = airCanvas(S, size);
        box.append(stars, moon, air);
        extra = { stars, moon: moon.getContext("2d"), at: -1, air: air.getContext("2d") };
      }
      box.append(A, B);
      for (const cat of layer.querySelectorAll(":scope > .live-part")) {      // the same cat in step with itself
        const twin = cat.cloneNode(), part = /_(\w+)_day\.webp/.exec(cat.getAttribute("src"))[1];
        if (S.cats.has(IN_STORY[part])) continue;
        twin.src = `${DIR}${name}_${part}_${light}.webp${V}`;
        box.append(twin);
      }
      layer.insertBefore(box, layer.querySelector(".live-birds"));
      const cats = [...layer.querySelectorAll(":scope > .live-part")].filter((c) => !S.cats.has(IN_STORY[/_(\w+)_day\.webp/.exec(c.getAttribute("src"))[1]]));
      box.querySelectorAll(".live-part").forEach((twin, i) => {
        const own = cats[i].getAnimations()[0], his = twin.getAnimations()[0];
        if (own && his) his.currentTime = own.currentTime;
      });
    }
    if (light === "night" && !S.cats.has("roof_tux")) {      // the cat on the roof does not miss a thing
      const [[x, y]] = FX[name].eyes, c = Object.assign(document.createElement("canvas"), { width: 28 * 4, height: 14 * 4, className: "hero__sun" });
      Object.assign(c.style, { left: x - 7 + "px", top: y - 7 + "px", width: "28px", height: "14px" });
      box.insertBefore(c, box.querySelector(".live-blink"));
      extra.eyes = c.getContext("2d");
    }
    return { light, box, a: A.getContext("2d"), b: B.getContext("2d"), under: [], over: [], level: -1, extra };
  }

  // The sun comes up behind the houses on the left, stands beside the title all day, and sets where it was painted; the moon and the stars come out as the sky darkens.
  // Its way is S.sunway, from score.py, because the still page shows it too. The moon is out when 1.
  // The moon comes up from behind the house on the right and climbs all night; the dawn pales it. [second, x, y] of its middle; box is the piece of sky it crosses.
  const MOONWAY = { hero: { box: [1000, 120, 260, 260], way: [[113, 1190, 322], [142, 1072, 262], [342, 1060, 192]] }, mobile: { box: [730, 230, 230, 640], way: [[113, 892, 800], [146, 806, 640], [342, 800, 490]] } };
  const MOON = [[0, 1], [42, 1], [53, 0], [108, 0], [118, 1], [300, 1]];
  const along = (path) => {
    let i = 0;
    while (i < path.length - 2 && t >= path[i + 1][0]) i++;
    const [t0, a] = path[i], [t1, b] = path[i + 1];
    return a + (b - a) * ease((t - t0) / (t1 - t0));
  };
  function sunCanvas(S) {
    const [x, y, w, h] = S.sky.gap, deep = y + h, wide = S.mask.naturalWidth, c = Object.assign(document.createElement("canvas"), { width: wide, height: deep, className: "hero__sun" });
    Object.assign(c.style, { left: 0, top: 0 });
    // where the sky is open: all of it, and at the horizon the notch between the roofs it sinks into
    const m = S.open = Object.assign(document.createElement("canvas"), { width: wide, height: deep }), g = m.getContext("2d"), cut = S.sky.air - y;
    g.drawImage(S.mask, 0, 0);
    g.drawImage(S.gap, 0, cut, w, h - cut, x, y + cut, w, h - cut);
    return c;
  }
  function drawSun(S, c) {
    const W = S.sunway;
    let i = 0;
    while (i < W.length - 2 && t >= W[i + 1][0]) i++;
    const [t0, x0, y0] = W[i], [t1, x1, y1] = W[i + 1], u = ease((t - t0) / (t1 - t0)), size = S.sky.sun[2], key = i + u;
    if (key === c.at) return;
    c.at = key;
    const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.fillStyle = "rgba(255,236,170,.13)";      // the glow falls away in flat steps, in the painting's manner
    for (const r of [.78, .68, .59]) { c.beginPath(); c.arc(x, y, size * r, 0, 7); c.fill(); }
    c.drawImage(S.sun, x - size / 2, y - size / 2);
    c.globalCompositeOperation = "destination-in";      // behind the roofs
    c.drawImage(S.open, 0, 0);
    c.globalCompositeOperation = "source-over";
  }
  // The clouds drift one way behind the houses, right round in five minutes: the same strip of sky in each light.
  function airCanvas(S, size) {
    const c = Object.assign(document.createElement("canvas"), { width: size.w, height: S.sky.air, className: "hero__air" });
    return c;
  }
  function drawAir(S, c, mix) {
    const W = c.canvas.width, x = Math.round(((t - OPENS + LOOP) % LOOP) / LOOP * W * 4) / 4,      // as painted when the page opens
      key = x + "|" + mix.map(([, a]) => a.toFixed(3)).join();
    if (c.at === key) return;
    c.at = key;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    for (const [i, a] of mix) if (a > 0) { c.globalAlpha = a; c.drawImage(S.clouds[i], x, 0); c.drawImage(S.clouds[i], x - W, 0); }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "destination-in";
    c.drawImage(S.mask, 0, 0);
  }
  function drawEyes(F, c) {
    const [p0, p1, p2] = F.path, [[x0, y0]] = F.eyes;
    const x = t < 153 || t > 182 ? x0 : t < 172 ? p0 + (p1 - p0) * ease((t - 156) / 16) : p1 + (p2 - p1) * Math.min((t - 172) / 7, 1);
    const look = Math.round(Math.max(-1, Math.min(1, (x - x0) / 400)) * 10) / 10;
    if (c.at === look) return;
    c.at = look;
    c.setTransform(4, 0, 0, 4, 0, 0);
    c.clearRect(0, 0, 28, 14);
    for (const [x, y, r] of F.eyes) {
      const X = x - x0 + 7, Y = y - y0 + 7;
      c.fillStyle = "#faec96"; c.beginPath(); c.ellipse(X, Y, r, r, 0, 0, 7); c.fill();
      c.fillStyle = "#1c0c2c"; c.beginPath(); c.ellipse(X + look * r * .5, Y, r * .34, r * .72, 0, 0, 7); c.fill();
    }
  }
  function drawMoon(S, e, name) {
    const out = along(MOON), { box: [bx, by, w, h], way } = MOONWAY[name], T = t < 80 ? t + LOOP : t;
    const i = T < way[1][0] ? 0 : 1, [t0, x0, y0] = way[i], [t1, x1, y1] = way[i + 1], v = Math.min(1, Math.max(0, (T - t0) / (t1 - t0))), u = i ? v : 1 - (1 - v) * (1 - v);
    const x = Math.round((x0 + (x1 - x0) * u - bx) * 4) / 4, y = Math.round((y0 + (y1 - y0) * u - by) * 4) / 4, key = [x, y, out].join();
    if (key === e.at) return;
    e.at = key;
    e.stars.style.opacity = out;
    const c = e.moon, d = S.sky.moon[2];
    c.canvas.style.opacity = out;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, w, h);
    c.drawImage(S.moon, x - d / 2, y - d / 2, d, d);
    c.globalCompositeOperation = "destination-in";      // behind the houses
    c.drawImage(S.mask, -bx, -by);
  }

  function drawHero() {
    const layer = bg.querySelector(".hero__live"), name = phone.matches ? "mobile" : "hero", S = need(name);
    if (!layer || !S) return false;
    if (!hero || hero.layer !== layer) {      // first time, or live.js rebuilt its layer for the other painting
      const size = window.MOCHI_LIVE[name], top = canvas(size.w, size.h);
      hero = { layer, birds: layer.querySelector(".live-birds"), top: top.getContext("2d"), stages: ["day", "sunset", "night"].map((l) => stage(S, name, l, layer, size)) };
      const sun = sunCanvas(S);
      hero.sun = sun.getContext("2d");
      const air = airCanvas(S, size);
      hero.air = air.getContext("2d");
      layer.insertBefore(sun, hero.stages[2].box);      // over the day and the sunset, under the night
      layer.insertBefore(air, hero.stages[2].box);      // and the clouds over the sun
      layer.append(top);
      bg.style.backgroundImage = S.painting;      // the same picture: brings it back if the page's own try failed
      show(...layer.querySelectorAll(".windows"));
    }
    const sunset = cover(S.light.sunset), dark = cover(S.light.night);
    const seen = { day: sunset < 1, sunset: sunset > 0 && dark < 1, night: dark > 0 }, level = { day: 1, sunset, night: dark };
    for (const s of hero.stages) {
      const v = seen[s.light] ? level[s.light] : 0;
      if (v !== s.level) { s.level = v; s.box.style.opacity = v; s.box.style.visibility = v ? "" : "hidden"; }
      if (!v) continue;
      if (s.light === "sunset") { const v = t < 80 ? "" : "hidden"; if (s.extra.dawn.style.visibility !== v) s.extra.dawn.style.visibility = v; }
      if (s.light === "night") { drawMoon(S, s.extra, name); drawAir(S, s.extra.air, [[2, 1]]); if (s.extra.eyes) drawEyes(FX[name], s.extra.eyes); }
      paint(S, s.a, S.under, s.under, s.light);
      paint(S, s.b, S.over, s.over, s.light);
    }
    if (dark < 1) { drawSun(S, hero.sun); drawAir(S, hero.air, [[0, 1 - sunset], [1, sunset]]); }
    const birds = String(1 - dark);      // asleep at night
    if (hero.birds && hero.birds.style.opacity !== birds) hero.birds.style.opacity = birds;
    visitors(S, FX[name], hero.top);
    return true;
  }
  // Phones frame this scene on the bench, between the houses: no window in view, nothing to fetch.
  // The window pictures sit in these stretches of the painting (left and right edge of each house's glass).
  const NIGHT_GLASS = [[156, 620], [1364, 1536]];
  function glassInView() {
    const css = getComputedStyle(search), s = +css.getPropertyValue("--s"), from = -css.getPropertyValue("--bgx") / s, to = from + search.clientWidth / s;
    return NIGHT_GLASS.some(([a, b]) => a < to && b > from);
  }
  function drawNight() {
    if (!night && !glassInView()) return false;
    const S = need("night");
    if (!S) return false;
    if (!night) {
      const C = canvas(1536, 1024);
      search.prepend(C);
      search.style.backgroundImage = S.painting;
      night = { g: C.getContext("2d"), shown: [] };
      show(C);
    }
    paint(S, night.g, S.under, night.shown);
    return true;
  }

  // The clock stands still while neither scene is on screen, and starts only once there is something to show.
  let last = 0;
  function step(now) {
    const dt = Math.min((now - last) / 1000, .25);
    last = now;
    const a = heroSeen && drawHero(), b = nightNear && drawNight();
    if (a || (b && nightSeen)) t = (t + dt) % LOOP;
    requestAnimationFrame(step);
  }
  const watch = (el, fn, rootMargin = "0px") => new IntersectionObserver((es) => fn(es[es.length - 1].isIntersecting), { rootMargin }).observe(el);
  phone.addEventListener("change", () => { bg.style.backgroundImage = ""; });      // the CSS picks the other painting
  const start = () => {
    watch(bg, (v) => { heroSeen = v; });
    watch(search, (v) => { nightSeen = v; });
    watch(search, (v) => { nightNear = v; }, "100% 0px");      // fetched one screen before you reach it
    requestAnimationFrame((now) => { last = now; step(now); });
  };
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);      // after the page itself

  const wrap = (s) => ((s % LOOP) + LOOP) % LOOP;
  window.mochiWindows = { get time() { return wrap(t - OPENS); }, set time(s) { t = wrap(s + OPENS); } };      // seconds since the page opened; for checking a moment by hand
})();
