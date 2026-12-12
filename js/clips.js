// Mochi's Escape site: the looping gameplay clips. Nothing downloads until they are nearly on screen, and they
// pause when they leave it. With animations off they stay on their still picture, with the player's own controls.
(() => {
  "use strict";
  const clips = [...document.querySelectorAll(".clip video")];
  if (!clips.length) return;
  if (document.documentElement.classList.contains("no-motion") || !window.IntersectionObserver) {
    clips.forEach((v) => { v.controls = true; });
    return;
  }
  const seen = new IntersectionObserver((entries) => entries.forEach(({ target: v, isIntersecting }) => {
    if (!isIntersecting) { v.pause(); return; }
    const p = v.play();
    if (p) p.catch((err) => { if (err.name === "NotAllowedError") v.controls = true; });   // a phone saving power may refuse to autoplay
  }), { rootMargin: "200px 0px" });
  clips.forEach((v) => seen.observe(v));
})();
