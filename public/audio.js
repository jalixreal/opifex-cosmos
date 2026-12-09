/* Opifex Cosmos Audio — Procedural Space Ambient Synth, NASA Planet Drone Resonances, Hand-Reactive Filter & Sci-Fi SFX */
(function () {
  let ctx = null;
  let masterGain = null;
  let ambientOn = false;
  let sfxOn = true;
  let padOsc1 = null;
  let padOsc2 = null;
  let padFilter = null;
  let padGain = null;

  const PLANET_FREQS = {
    world: [55, 110.2],
    orbit: [65.4, 98.0],
    gargantua: [36.7, 55.1],
    saturn: [49.0, 147.8],
    jupiter: [43.6, 87.3],
    mars: [73.4, 110.0],
    sky: [82.4, 123.5],
    terrain: [61.7, 92.5],
    craft: [58.3, 116.5],
  };

  function ensureCtx() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.7;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function startAmbient(profile = 'world') {
    ensureCtx();
    if (padOsc1) stopAmbient();
    const [f1, f2] = PLANET_FREQS[profile] || PLANET_FREQS.world;

    padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 340;
    padFilter.Q.value = 2.2;

    padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.001, ctx.currentTime);
    padGain.gain.exponentialRampToValueAtTime(0.085, ctx.currentTime + 1.2);

    padOsc1 = ctx.createOscillator();
    padOsc2 = ctx.createOscillator();
    padOsc1.type = 'sawtooth';
    padOsc2.type = 'triangle';
    padOsc1.frequency.value = f1;
    padOsc2.frequency.value = f2;

    padOsc1.connect(padFilter);
    padOsc2.connect(padFilter);
    padFilter.connect(padGain);
    padGain.connect(masterGain);

    padOsc1.start();
    padOsc2.start();
    ambientOn = true;
  }

  function stopAmbient() {
    if (padGain && ctx) {
      try { padGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35); } catch {}
    }
    setTimeout(() => {
      try { padOsc1?.stop(); padOsc2?.stop(); } catch {}
      padOsc1 = null;
      padOsc2 = null;
    }, 380);
    ambientOn = false;
  }

  function setProfile(profile) {
    if (!ambientOn || !padOsc1 || !ctx) return;
    const [f1, f2] = PLANET_FREQS[profile] || PLANET_FREQS.world;
    padOsc1.frequency.exponentialRampToValueAtTime(f1, ctx.currentTime + 0.8);
    padOsc2.frequency.exponentialRampToValueAtTime(f2, ctx.currentTime + 0.8);
  }

  function reactToHand(energy) {
    if (!ambientOn || !padFilter || !ctx) return;
    const targetFreq = Math.max(220, Math.min(1800, 320 + energy * 1200));
    padFilter.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.08);
  }

  function playSfx(type = 'select') {
    if (!sfxOn) return;
    try {
      ensureCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(masterGain);
      const now = ctx.currentTime;
      if (type === 'select') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.08);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.start(now);
        osc.stop(now + 0.13);
      } else if (type === 'warp') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.38);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
        osc.start(now);
        osc.stop(now + 0.44);
      } else if (type === 'mode') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(690, now + 0.16);
        gain.gain.setValueAtTime(0.065, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.12);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.14);
      }
    } catch {}
  }

  window.OPIFEX_AUDIO = {
    toggleAmbient(profile) {
      if (ambientOn) { stopAmbient(); return false; }
      startAmbient(profile);
      return true;
    },
    isAmbientOn: () => ambientOn,
    setProfile,
    reactToHand,
    toggleSfx() { sfxOn = !sfxOn; return sfxOn; },
    isSfxOn: () => sfxOn,
    playSfx,
  };
})();
