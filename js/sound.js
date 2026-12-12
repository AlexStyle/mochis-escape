// Mochi's Escape site: cozy sound. Off until the visitor clicks the Sound button.
// Lo-fi music loop plus a quiet cat purr that swells now and then. Web Audio loops are gapless,
// unlike <audio loop>. Nothing downloads until the first click.
(() => {
  "use strict";
  const button = document.querySelector(".sound:not(.motion)");
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!button || !AC) { if (button) button.hidden = true; return; }

  const opus = document.createElement("audio").canPlayType('audio/webm; codecs="opus"') !== "";
  const ext = opus ? "webm" : "mp3";
  // Exact loop lengths from art/audio/*.wav. MP3 files start with ~1105 samples of encoder delay, skipped here.
  const TRACKS = {
    music: { file: `audio/lofi_loop.${ext}`, length: 3488891 / 48000, gain: 0.55 },
    purr:  { file: `audio/purr_loop.${ext}`, length: 728640 / 48000, gain: 0.16 },
  };
  const MP3_DELAY = opus ? 0 : 1105 / 48000;
  const PURR_SWELL = 0.42;   // purr gain at the top of a swell

  let ctx = null, master = null, purrGain = null, loading = null, on = false, swellTimer = 0;

  async function load() {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    await Promise.all(Object.entries(TRACKS).map(async ([name, t]) => {
      const res = await fetch(t.file);
      const buf = await ctx.decodeAudioData(await res.arrayBuffer());
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      src.loopStart = MP3_DELAY; src.loopEnd = MP3_DELAY + t.length;
      const g = ctx.createGain(); g.gain.value = t.gain;
      src.connect(g).connect(master);
      src.start(0, MP3_DELAY);
      if (name === "purr") purrGain = g;
    }));
  }

  // Every 20-40 s the purr swells for a few seconds, like a cat settling on a lap, then settles back.
  function scheduleSwell() {
    clearTimeout(swellTimer);
    swellTimer = setTimeout(() => {
      if (!on || !purrGain) return;
      const t = ctx.currentTime, g = purrGain.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(PURR_SWELL, t + 4);
      g.setValueAtTime(PURR_SWELL, t + 7);
      g.linearRampToValueAtTime(TRACKS.purr.gain, t + 13);
      scheduleSwell();
    }, 20000 + Math.random() * 20000);
  }

  function fadeTo(value, seconds) {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(value, t + seconds);
  }

  function setUi() {
    button.setAttribute("aria-pressed", String(on));
    button.setAttribute("aria-label", on ? "Mute cozy music" : "Play cozy music");
  }

  button.addEventListener("click", async () => {
    on = !on; setUi();
    try {
      if (!ctx) { loading = loading || load(); await loading; }
      if (on) { await ctx.resume(); fadeTo(1, 2.5); scheduleSwell(); }
      else { fadeTo(0, 0.6); clearTimeout(swellTimer); setTimeout(() => { if (!on) ctx.suspend(); }, 700); }
    } catch (err) {
      console.warn("Sound could not start:", err);
      on = false; setUi();
    }
  });

  // Go quiet while the tab is hidden; pick up again on return if it was on.
  document.addEventListener("visibilitychange", () => {
    if (!ctx || !on) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });
})();
