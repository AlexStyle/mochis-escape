/* Store buttons. Until a store has a real listing, its button says "Coming soon" with a neutral icon.
   When the listing is live, fill in `url`: the button becomes the store's own badge, untouched.
   `soon: true` shows the badge without a link, with "Coming soon" under it: the designer's choice for the App
   Store and Google Play, 2026-12-11, knowing Apple's rules ask for a listing or pre-order first. Set it to false
   to go back to the plain "Coming soon" button.
   To see all the badges before that, open http://localhost:5179/?badges (works on this computer only).

   Why not just the logos (checked on the official pages, 2026-12-11):
   - Apple: "Don't use the standalone Apple logo"; only the supplied badge, only for an app on the App Store or open
     for pre-order there, at least 40 px high, never animated or changed, first in the row.
     https://developer.apple.com/app-store/marketing/guidelines/
   - Google: the Play icon is not for marketing; use the "Get it on" / "Pre-register on Google Play" badge, at least
     as big as the others, with a quarter of its height clear around it.
     https://partnermarketinghub.withgoogle.com/brands/google-play/google-play/lockups-icons-badges/
   - Steam: only Valve's own logo file, standing alone, with the (R) and the attribution line `legal` below.
     https://partner.steamgames.com/doc/marketing/branding */
(() => {
  "use strict";
  const STORES = {
    ios: { url: "", soon: true, badge: "img/badges/app-store.svg", alt: "Download on the App Store" },
    android: { url: "", soon: true, badge: "img/badges/google-play.png", alt: "Get it on Google Play" },
    pc: { url: "", badge: "img/badges/steam.svg", alt: "Steam",
      legal: "Steam and the Steam logo are trademarks and/or registered trademarks of Valve Corporation in the U.S. and/or other countries." },
  };
  // A look at the badges before launch: never on the public site, where the stores do not allow it yet.
  const preview = ["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("badges");
  for (const [id, s] of Object.entries(STORES)) {
    if (!s.badge || !(s.url || s.soon || preview)) continue;
    document.querySelectorAll(`.store[data-store="${id}"]`).forEach((old) => {
      const a = document.createElement(s.url ? "a" : "span");
      a.className = `store-badge store-badge--${id}`;
      if (s.url) a.href = s.url;
      const img = new Image();
      img.src = s.badge;
      img.alt = s.alt;
      a.append(img);
      if (!s.url && s.soon) {
        const note = document.createElement("small");
        note.className = "store-badge__soon";
        note.textContent = "Coming soon";
        a.append(note);
      }
      old.replaceWith(a);
    });
    if (s.legal) {
      const p = document.createElement("p");
      p.className = "store-legal";
      p.textContent = `\u00a9${new Date().getFullYear()} Valve Corporation. ${s.legal}`;
      document.querySelector(".footer")?.append(p);
    }
  }
})();
