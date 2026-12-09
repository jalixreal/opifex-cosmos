/* Opifex Cosmos Ultimate HUD Suite:
   - Jarvis Voice (TR SpeechRecognition) & Text AI Command Co-Pilot
   - 3 Themes (Opifex Violet / NASA Blue / Tactical Green)
   - Fullscreen AR Hologram Mode & Palm-Hold Cradle Toggle
   - Air Draw (Neon Mid-Air / Mouse Drawing Canvas)
   - Iron Man Radial Ring Menu
   - Spatial Floating Draggable Hologram Panels (PC System Monitor + Live Earth Pulse + World Clocks + ISS Live PiP)
   - OSINT / Ping / Opifex SOC Cyber Radar + 2-Point Laser Measure + Encyclopedia + Cinematic Autopilot
*/
(function () {
  window.initCosmosUltimateHud = function (cosmos) {
    // ==================== 1. THEMES (Opifex Violet / NASA Blue / Tactical Green) ====================
    const THEMES = ['violet', 'nasa', 'tactical'];
    let themeIdx = 0;
    function setTheme(name) {
      document.documentElement.dataset.theme = name;
      themeIdx = Math.max(0, THEMES.indexOf(name));
      document.querySelectorAll('.theme-btn').forEach((b) => b.classList.toggle('active', b.dataset.theme === name));
      window.OPIFEX_AUDIO?.playSfx('select');
    }
    document.querySelectorAll('.theme-btn').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.theme)));

    // ==================== 2. AR FULLSCREEN HOLOGRAM & PALM CRADLE ====================
    let arMode = false;
    let palmHoldMode = false;
    const arBgImg = document.getElementById('ar-bg-img');
    const btnAr = document.getElementById('btn-ar-mode');
    const btnPalm = document.getElementById('btn-palm-hold');

    function setArMode(on) {
      arMode = on;
      document.body.classList.toggle('ar-active', on);
      btnAr?.classList.toggle('active', on);
      cosmos.setTransparentBg(on);
      if (on && arBgImg) {
        arBgImg.src = `/api/mjpeg?ar=${Date.now()}`;
        arBgImg.classList.remove('hidden');
      } else if (arBgImg) {
        arBgImg.src = '';
        arBgImg.classList.add('hidden');
      }
      window.OPIFEX_AUDIO?.playSfx('mode');
    }
    btnAr?.addEventListener('click', () => setArMode(!arMode));

    function setPalmHold(on) {
      palmHoldMode = on;
      btnPalm?.classList.toggle('active', on);
      window.OPIFEX_PALM_HOLD = on;
      if (!on) cosmos.resetPalmTransform();
      window.OPIFEX_AUDIO?.playSfx('select');
    }
    btnPalm?.addEventListener('click', () => setPalmHold(!palmHoldMode));

    // ==================== 3. AIR DRAW NEON CANVAS ====================
    const drawCanvas = document.getElementById('air-draw-canvas');
    const drawCtx = drawCanvas ? drawCanvas.getContext('2d') : null;
    let airDrawOn = false;
    let drawingMouse = false;
    let lastDrawPt = null;
    const btnAirDraw = document.getElementById('btn-air-draw');
    const btnClearDraw = document.getElementById('btn-clear-draw');

    function resizeDraw() {
      if (!drawCanvas) return;
      drawCanvas.width = window.innerWidth;
      drawCanvas.height = window.innerHeight;
    }
    resizeDraw();
    window.addEventListener('resize', resizeDraw);

    function drawNeonStroke(x, y, startNew = false) {
      if (!drawCtx) return;
      if (startNew || !lastDrawPt) {
        lastDrawPt = { x, y };
        return;
      }
      drawCtx.strokeStyle = '#38bdf8';
      drawCtx.shadowColor = '#7c6cff';
      drawCtx.shadowBlur = 12;
      drawCtx.lineWidth = 3.2;
      drawCtx.lineCap = 'round';
      drawCtx.beginPath();
      drawCtx.moveTo(lastDrawPt.x, lastDrawPt.y);
      drawCtx.lineTo(x, y);
      drawCtx.stroke();
      lastDrawPt = { x, y };
    }

    function clearDrawing() {
      if (drawCtx && drawCanvas) drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
      lastDrawPt = null;
    }

    btnAirDraw?.addEventListener('click', () => {
      airDrawOn = !airDrawOn;
      btnAirDraw.classList.toggle('active', airDrawOn);
      drawCanvas?.classList.toggle('interactive', airDrawOn);
      lastDrawPt = null;
    });
    btnClearDraw?.addEventListener('click', clearDrawing);

    drawCanvas?.addEventListener('pointerdown', (e) => {
      if (!airDrawOn) return;
      drawingMouse = true;
      drawNeonStroke(e.clientX, e.clientY, true);
    });
    window.addEventListener('pointerup', () => { drawingMouse = false; lastDrawPt = null; });
    drawCanvas?.addEventListener('pointermove', (e) => {
      if (airDrawOn && drawingMouse) drawNeonStroke(e.clientX, e.clientY, false);
    });

    // ==================== 4. IRON MAN RADIAL RING MENU ====================
    const radialMenu = document.getElementById('radial-menu');
    function openRadialMenu(x, y) {
      if (!radialMenu) return;
      radialMenu.style.left = `${Math.max(110, Math.min(window.innerWidth - 110, x))}px`;
      radialMenu.style.top = `${Math.max(110, Math.min(window.innerHeight - 110, y))}px`;
      radialMenu.classList.remove('hidden');
      window.OPIFEX_AUDIO?.playSfx('select');
    }
    function closeRadialMenu() {
      radialMenu?.classList.add('hidden');
    }
    document.querySelectorAll('.radial-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.act;
        if (act === 'ar') setArMode(!arMode);
        else if (act === 'palm') setPalmHold(!palmHoldMode);
        else if (act === 'gargantua') cosmos.setMode('gargantua');
        else if (act === 'exploded') cosmos.setMode('exploded');
        else if (act === 'sandbox') cosmos.setMode('sandbox');
        else if (act === 'theme') setTheme(THEMES[(themeIdx + 1) % THEMES.length]);
        closeRadialMenu();
      });
    });
    document.getElementById('btn-radial-trigger')?.addEventListener('click', () => {
      if (radialMenu?.classList.contains('hidden')) openRadialMenu(window.innerWidth / 2, window.innerHeight / 2);
      else closeRadialMenu();
    });

    // ==================== 5. SPATIAL FLOATING HOLOGRAM PANELS ====================
    const spatialLayer = document.getElementById('spatial-layer');
    document.getElementById('btn-spatial-toggle')?.addEventListener('click', (e) => {
      const on = spatialLayer.classList.toggle('hidden') === false;
      e.currentTarget.classList.toggle('active', on);
      if (on) refreshSpatialData();
    });

    // Make spatial cards draggable!
    document.querySelectorAll('.spatial-card').forEach((card) => {
      const head = card.querySelector('.spatial-head');
      if (!head) return;
      let drag = false, ox = 0, oy = 0;
      head.addEventListener('pointerdown', (e) => {
        drag = true;
        const r = card.getBoundingClientRect();
        ox = e.clientX - r.left;
        oy = e.clientY - r.top;
      });
      window.addEventListener('pointerup', () => { drag = false; });
      window.addEventListener('pointermove', (e) => {
        if (!drag) return;
        card.style.left = `${e.clientX - ox}px`;
        card.style.top = `${e.clientY - oy}px`;
        card.style.right = 'auto';
        card.style.bottom = 'auto';
      });
    });

    async function refreshSpatialData() {
      try {
        const sys = await (await fetch('/api/system')).json();
        const el = document.getElementById('spatial-sys-body');
        if (el) {
          el.innerHTML = `
            <div><b>RAM:</b> ${sys.ramUsedGb} / ${sys.ramTotalGb} GB (${sys.ramPct}%)</div>
            <div><b>CPU:</b> ${sys.cores} Çekirdek</div>
            <div><b>Çalışma:</b> ${sys.uptimeMin} dk · ${sys.host}</div>
          `;
        }
      } catch {}
    }
    setInterval(() => {
      if (spatialLayer && !spatialLayer.classList.contains('hidden')) refreshSpatialData();
    }, 5000);

    // Live World Clocks + Live Earth Pulse Counter
    const basePop = 8_245_120_000;
    const startTs = Date.now();
    function tickClocksAndPulse() {
      const now = new Date();
      const fmt = (tz) => new Intl.DateTimeFormat('tr-TR', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(now);
      const clockBar = document.getElementById('world-clocks');
      if (clockBar) {
        clockBar.innerHTML = `
          <span><b>ANT</b> ${fmt('Europe/Istanbul')}</span>
          <span><b>LON</b> ${fmt('Europe/London')}</span>
          <span><b>NYC</b> ${fmt('America/New_York')}</span>
          <span><b>TYO</b> ${fmt('Asia/Tokyo')}</span>
        `;
      }
      const pulseEl = document.getElementById('earth-pulse-body');
      if (pulseEl) {
        const elapsedSec = (Date.now() - startTs) / 1000;
        const pop = Math.round(basePop + elapsedSec * 2.3);
        const moon = cosmos.getMoonPhaseInfo();
        pulseEl.innerHTML = `
          <div><b>Nüfus:</b> ${pop.toLocaleString('tr-TR')}</div>
          <div><b>Uzaydaki İnsan:</b> 10 (ISS 7 · Tiangong 3)</div>
          <div><b>Ay Evresi:</b> ${moon.label} (%${moon.illum})</div>
        `;
      }
    }
    tickClocksAndPulse();
    setInterval(tickClocksAndPulse, 1500);

    // ==================== 6. OSINT / PING / SOC CYBER / ENCYCLOPEDIA / LASER MEASURE ====================
    const osintForm = document.getElementById('osint-form');
    const osintInput = document.getElementById('osint-input');
    osintForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = osintInput.value.trim();
      if (!q) return;
      try {
        const d = await (await fetch(`/api/osint?q=${encodeURIComponent(q)}`)).json();
        if (d.ok) {
          cosmos.setMode('world');
          const m = cosmos.drawLaserArc(36.89, 30.71, d.lat, d.lon, 0x38bdf8, false);
          cosmos.focusLatLon(d.lat, d.lon, 2.2);
          cosmos.showInspect({
            kind: `OSINT & PING RADARI · ${d.pingMs ? d.pingMs + ' ms' : 'AKTİF'}`,
            title: `${d.target} (${d.ip})`,
            detail: `${d.city}, ${d.country} · ${d.isp || ''} · ${m.km.toLocaleString('tr-TR')} km`,
          });
        } else {
          cosmos.showInspect({ kind: 'OSINT', title: q, detail: d.error || 'Çözümlenemedi' });
        }
      } catch {}
    });

    document.getElementById('btn-soc-bridge')?.addEventListener('click', async () => {
      try {
        const soc = await (await fetch('/api/soc-feed')).json();
        cosmos.setMode('world');
        soc.events.forEach((ev, i) => {
          cosmos.drawLaserArc(ev.lat, ev.lon, soc.targetLat, soc.targetLon, ev.severity === 'high' ? 0xff4d73 : 0xffb547, i > 0);
        });
        cosmos.focusLatLon(36.89, 30.71, 2.7);
        cosmos.showInspect({
          kind: 'OPIFEX SOC / HONEYPOT KÖPRÜSÜ',
          title: `${soc.events.length} Canlı Siber Akış · Yerel Hit: ${soc.localHoneypotHits}`,
          detail: 'Frankfurt · Virginia · Singapur · Moskova · Tokyo → Antalya HQ',
        });
      } catch {}
    });

    // 2-Point Laser Measure (Antalya -> Any Selected City/Target)
    document.getElementById('btn-measure-tokyo')?.addEventListener('click', () => {
      cosmos.setMode('world');
      const m = cosmos.drawLaserArc(36.89, 30.71, 35.68, 139.69, 0x3ddc97, false);
      cosmos.showInspect({ kind: '3D LAZER ÖLÇÜM', title: 'Antalya ↔ Tokyo', detail: `${m.km.toLocaleString('tr-TR')} km · Uçuş: ~${m.flightHours} saat · Saat Farkı: +${m.tzDiff}s` });
    });

    // Mars & Moon Apollo/Curiosity Landings Quick Explorer
    document.getElementById('btn-mars-apollo')?.addEventListener('click', () => {
      cosmos.setMode('orbit');
      cosmos.focusPlanet('mars');
      cosmos.showInspect({
        kind: 'MARS & AY YÜZEY İNİŞ NOKTALARI',
        title: 'Curiosity (Gale) · Perseverance (Jezero) · Olympus Mons (21.9 km)',
        detail: 'Ay: Apollo 11 Sükûnet Denizi (0.67°N, 23.47°E) · Tycho Krateri',
      });
    });

    // Live Weather + RainViewer Radar Fetch
    document.getElementById('btn-weather-live')?.addEventListener('click', async () => {
      const w = await (await fetch('/api/weather?lat=36.89&lon=30.71')).json();
      cosmos.setWeatherRadar(w.radarPath);
      cosmos.showInspect({
        kind: 'CANLI HAVA & YAĞIŞ RADARI (OPEN-METEO + RAINVIEWER)',
        title: `Antalya: ${w.tempC !== null ? w.tempC + '°C' : '--'} · Rüzgâr: ${w.windKmh ?? '--'} km/s`,
        detail: w.radarPath ? 'Canlı RainViewer yağış radarı uydu haritasına eklendi!' : 'Anlık telemetri güncellendi.',
      });
    });

    // Encyclopedia Wikipedia lookup for active inspect target
    document.getElementById('btn-wiki-lookup')?.addEventListener('click', async () => {
      const title = document.getElementById('inspect-title')?.textContent?.split('(')[0]?.split(',')[0]?.trim() || 'Antalya';
      const w = await (await fetch(`/api/wiki?q=${encodeURIComponent(title)}`)).json();
      cosmos.showInspect({ kind: 'COSMOS ANSİKLOPEDİ (WIKIPEDIA)', title: w.title || title, detail: w.extract || '' });
    });

    // ==================== 7. CINEMATIC AUTOPILOT TOUR ====================
    let autopilotTimer = null;
    const autopilotSteps = [
      () => cosmos.applyPreset('turkey'),
      () => cosmos.applyPreset('iss'),
      () => cosmos.setMode('exploded'),
      () => cosmos.setMode('orbit'),
      () => cosmos.focusPlanet('saturn'),
      () => cosmos.setMode('gargantua'),
      () => cosmos.setMode('sky'),
      () => cosmos.applyPreset('global'),
    ];
    let autoStep = 0;
    const btnAuto = document.getElementById('btn-autopilot');
    btnAuto?.addEventListener('click', () => {
      if (autopilotTimer) {
        clearInterval(autopilotTimer);
        autopilotTimer = null;
        btnAuto.classList.remove('active');
        return;
      }
      btnAuto.classList.add('active');
      autopilotSteps[autoStep % autopilotSteps.length]();
      autoStep++;
      autopilotTimer = setInterval(() => {
        autopilotSteps[autoStep % autopilotSteps.length]();
        autoStep++;
      }, 6500);
    });

    // ==================== 8. JARVIS VOICE (TR) & TEXT COMMAND CO-PILOT ====================
    const jarvisForm = document.getElementById('jarvis-form');
    const jarvisInput = document.getElementById('jarvis-input');
    const jarvisMic = document.getElementById('btn-jarvis-mic');

    function executeJarvisCommand(raw) {
      const cmd = String(raw || '').toLowerCase().trim();
      if (!cmd) return;
      window.OPIFEX_AUDIO?.playSfx('select');

      if (cmd.includes('kara delik') || cmd.includes('gargantua')) cosmos.setMode('gargantua');
      else if (cmd.includes('uzay') || cmd.includes('güneş sistemi') || cmd.includes('orbit')) cosmos.setMode('orbit');
      else if (cmd.includes('dünya') || cmd.includes('world')) cosmos.setMode('world');
      else if (cmd.includes('katman') || cmd.includes('çekirdek')) cosmos.setMode('exploded');
      else if (cmd.includes('gökyüzü') || cmd.includes('yıldız')) cosmos.setMode('sky');
      else if (cmd.includes('arazi') || cmd.includes('dağ') || cmd.includes('everest')) cosmos.setMode('terrain');
      else if (cmd.includes('oyun') || cmd.includes('uydu fırlat')) cosmos.setMode('game');
      else if (cmd.includes('sandbox') || cmd.includes('yerçekimi')) cosmos.setMode('sandbox');
      else if (cmd.includes('karşılaştır')) cosmos.setMode('compare');
      else if (cmd.includes('jwst') || cmd.includes('model')) cosmos.setMode('craft');
      else if (cmd.includes('mars')) { cosmos.setMode('orbit'); cosmos.focusPlanet('mars'); }
      else if (cmd.includes('satürn')) { cosmos.setMode('orbit'); cosmos.focusPlanet('saturn'); }
      else if (cmd.includes('jüpiter')) { cosmos.setMode('orbit'); cosmos.focusPlanet('jupiter'); }
      else if (cmd.includes('türkiye') || cmd.includes('antalya')) cosmos.applyPreset('turkey');
      else if (cmd.includes('iss')) cosmos.applyPreset('iss');
      else if (cmd.includes('ar ') || cmd.includes('hologram')) setArMode(!arMode);
      else if (cmd.includes('avuç')) setPalmHold(!palmHoldMode);
      else if (cmd.includes('fotoğraf') || cmd.includes('çek')) cosmos.takeSnapshot();
      else if (cmd.includes('tema') || cmd.includes('yeşil')) setTheme(cmd.includes('yeşil') ? 'tactical' : cmd.includes('nasa') ? 'nasa' : 'violet');
      else if (cmd.includes('müzik') || cmd.includes('ses')) window.OPIFEX_AUDIO?.toggleAmbient(cosmos.getMode());
      else {
        cosmos.showInspect({ kind: 'JARVIS ASİSTAN', title: `Komut işlendi: "${raw}"`, detail: 'Örnekler: "Gargantua", "Antalya", "Mars", "Katman", "AR", "Fotoğraf çek"' });
        return;
      }
      cosmos.showInspect({ kind: 'JARVIS KOMUTA', title: `"${raw}"`, detail: 'Komut başarıyla uygulandı.' });
    }

    jarvisForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      executeJarvisCommand(jarvisInput.value);
      jarvisInput.value = '';
    });

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec && jarvisMic) {
      const rec = new SpeechRec();
      rec.lang = 'tr-TR';
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript || '';
        jarvisInput.value = text;
        executeJarvisCommand(text);
        jarvisMic.classList.remove('active');
      };
      rec.onerror = () => jarvisMic.classList.remove('active');
      rec.onend = () => jarvisMic.classList.remove('active');
      jarvisMic.addEventListener('click', () => {
        jarvisMic.classList.add('active');
        try { rec.start(); } catch {}
      });
    }

    // ==================== 9. AMBIENT AUDIO & SUITE DRAWER TOGGLE ====================
    const btnAmbient = document.getElementById('btn-ambient');
    btnAmbient?.addEventListener('click', () => {
      const on = window.OPIFEX_AUDIO?.toggleAmbient(cosmos.getMode());
      btnAmbient.classList.toggle('active', Boolean(on));
    });

    const suiteDrawer = document.getElementById('suite-drawer');
    document.getElementById('btn-suite-toggle')?.addEventListener('click', (e) => {
      const open = suiteDrawer.classList.toggle('hidden') === false;
      e.currentTarget.classList.toggle('active', open);
    });

    // ISS Live NASA Stream PiP Modal/Toggle
    const issPip = document.getElementById('iss-live-pip');
    document.getElementById('btn-iss-stream')?.addEventListener('click', () => {
      issPip?.classList.toggle('hidden');
    });
    document.getElementById('btn-close-iss-pip')?.addEventListener('click', () => {
      issPip?.classList.add('hidden');
    });

    // Expose hooks for mirror.js (Air Draw + Radial Menu + Palm Hold)
    window.OPIFEX_HUD = {
      isAirDrawOn: () => airDrawOn,
      drawNeonStroke,
      endStroke: () => { lastDrawPt = null; },
      openRadialMenu,
      closeRadialMenu,
      isPalmHoldOn: () => palmHoldMode,
      setArMode,
      setPalmHold,
    };
  };
})();
