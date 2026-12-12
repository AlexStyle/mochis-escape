// Mochi's Escape site: the Animations button. The device's own "reduce motion" setting decides the first visit;
// a click here wins over it and is remembered on this device only. Loaded in <head>, before anything is drawn,
// because site.js and live.js read the `no-motion` class once, when they start. A click reloads the page.
(() => {
  "use strict";
  const KEY = "mochi-animations", BACK = "mochi-section";
  const root = document.documentElement;
  const read = (store, key) => { try { return window[store].getItem(key); } catch { return null; } };   // storage can be blocked
  const write = (store, key, v) => { try { window[store].setItem(key, v); return true; } catch { return false; } };

  // ?animations=on|off carries the choice when the browser blocks storage.
  const asked = new URLSearchParams(location.search).get("animations");
  const choice = /^(on|off)$/.test(asked) ? asked : read("localStorage", KEY);
  const on = choice ? choice === "on" : !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add(on ? "motion-on" : "no-motion");

  const back = read("sessionStorage", BACK);
  if (back !== null) history.scrollRestoration = "manual";   // the page is longer with animations, so a pixel position would miss

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector(".motion");
    if (!button) return;
    button.hidden = false;
    button.setAttribute("aria-pressed", String(on));
    button.title = on ? "Turn animations off" : "Turn animations on";
    button.querySelector(".motion__state").textContent = on ? "on" : "off";
    const sections = () => [...document.querySelectorAll("main section")];
    button.addEventListener("click", () => {
      const at = sections().filter((s) => s.getBoundingClientRect().top <= window.innerHeight * 0.4).length - 1;
      write("sessionStorage", BACK, String(Math.max(at, 0)));
      const url = new URL(location.href), next = on ? "off" : "on";
      url.searchParams.delete("animations");
      if (!write("localStorage", KEY, next)) url.searchParams.set("animations", next);
      url.hash = "";
      if (url.href === location.href) location.reload(); else location.replace(url.href);
    });
    if (back === null) return;
    window.addEventListener("load", () => setTimeout(() => {    // after the scroll scenes have measured themselves
      const s = sections()[Number(back)];
      if (s && Number(back) > 0) window.scrollTo(0, window.mochiPageTop ? window.mochiPageTop(s) : s.getBoundingClientRect().top + window.scrollY);
      if (window.ScrollTrigger) requestAnimationFrame(() => window.ScrollTrigger.update());   // it can miss this one jump
      try { sessionStorage.removeItem(BACK); } catch { /* blocked */ }
      history.scrollRestoration = "auto";
    }, 60));
  });
})();
