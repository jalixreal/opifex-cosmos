/* Opifex Cosmos Desktop v2 — Real-Time UTC Sun, NASA Earth + Clouds + Cities + ISS Orbit Track + Solar System + Sci-Fi SFX */
(function () {
  // Electron Window Controls
  const winBtns = document.getElementById('win-btns');
  if (window.OPIFEX_DESKTOP?.isElectron) {
    document.getElementById('win-min').addEventListener('click', () => window.OPIFEX_DESKTOP.minimize());
    document.getElementById('win-max').addEventListener('click', () => window.OPIFEX_DESKTOP.maximize());
    document.getElementById('win-fs').addEventListener('click', () => window.OPIFEX_DESKTOP.toggleFullscreen());
    document.getElementById('win-close').addEventListener('click', () => window.OPIFEX_DESKTOP.close());
  } else if (winBtns) {
    winBtns.classList.add('hidden');
  }

  // Subtle Web Audio Sci-Fi SFX
  let sfxEnabled = true;
  let audioCtx = null;
  function playSfx(type = 'select') {
    if (!sfxEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      const now = audioCtx.currentTime;
      if (type === 'select') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(1120, now + 0.09);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.14);
      } else if (type === 'mode') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.18);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(360, now + 0.12);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.14);
      }
    } catch {}
  }

  const sfxBtn = document.getElementById('btn-sfx');
  sfxBtn.addEventListener('click', () => {
    sfxEnabled = !sfxEnabled;
    sfxBtn.textContent = sfxEnabled ? '🔊' : '🔇';
  });

  // Three.js Setup
  const stage = document.getElementById('cosmos-stage');
  const scene = new THREE.Scene();

  const getSize = () => ({ w: stage.clientWidth || window.innerWidth, h: stage.clientHeight || (window.innerHeight - 44) });
  const initSize = getSize();

  const camera = new THREE.PerspectiveCamera(44, initSize.w / initSize.h, 0.05, 2400);
  camera.position.set(0, 0.3, 3.3);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(initSize.w, initSize.h);
  renderer.setClearColor(0x030308, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  stage.appendChild(renderer.domElement);

  const loader = new THREE.TextureLoader();
  const texEarthDay = loader.load('/textures/earth_day.jpg');
  const texEarthNight = loader.load('/textures/earth_night.jpg');
  const texEarthSpec = loader.load('/textures/earth_specular.jpg');
  const texEarthClouds = loader.load('/textures/earth_clouds.png');
  const texMoon = loader.load('/textures/moon.jpg');
  [texEarthDay, texEarthNight, texEarthSpec, texEarthClouds, texMoon].forEach((t) => { t.anisotropy = 8; });

  // Compute Real-Time UTC Sun Vector (or manual Solar Time Scrubber!)
  let solarOverrideHour = null;
  const solarSlider = document.getElementById('solar-slider');
  const solarLiveBtn = document.getElementById('btn-solar-live');

  function getUtcSolarSubpoint() {
    const now = new Date();
    const utcHours =
      solarOverrideHour !== null
        ? solarOverrideHour
        : now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
    const subSolarLon = (12 - utcHours) * 15;
    const dayOfYear = Math.floor((now - new Date(now.getUTCFullYear(), 0, 0)) / 86400000);
    const declination = 23.44 * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
    return { lat: declination, lon: subSolarLon, utcHours };
  }

  function setSolarHour(hour) {
    solarOverrideHour = ((hour % 24) + 24) % 24;
    if (solarSlider) solarSlider.value = solarOverrideHour.toFixed(1);
    if (solarLiveBtn) solarLiveBtn.classList.remove('active');
    earthShaderMat.uniforms.sunDirection.value.copy(computeUtcSunDir());
    if (inRealMap) drawMapDayNightTerminator();
  }

  function resetSolarLive() {
    solarOverrideHour = null;
    if (solarLiveBtn) solarLiveBtn.classList.add('active');
    const sub = getUtcSolarSubpoint();
    if (solarSlider) solarSlider.value = sub.utcHours.toFixed(1);
    earthShaderMat.uniforms.sunDirection.value.copy(computeUtcSunDir());
    if (inRealMap) drawMapDayNightTerminator();
  }

  if (solarSlider) {
    solarSlider.addEventListener('input', () => setSolarHour(Number(solarSlider.value)));
  }
  if (solarLiveBtn) {
    solarLiveBtn.addEventListener('click', () => { playSfx('select'); resetSolarLive(); });
  }

  // Haversine distance in km from Opifex HQ (Antalya: 36.89, 30.71)
  function distanceFromAntalyaKm(lat, lon) {
    const R = 6371;
    const dLat = ((lat - 36.89) * Math.PI) / 180;
    const dLon = ((lon - 30.71) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((36.89 * Math.PI) / 180) * Math.cos((lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  // Snapshot PNG capture with camera flash effect
  function takeSnapshot() {
    const flash = document.getElementById('snap-flash');
    if (flash) {
      flash.classList.remove('hidden');
      setTimeout(() => flash.classList.add('hidden'), 380);
    }
    playSfx('select');
    try {
      const link = document.createElement('a');
      link.download = `opifex-cosmos-${Date.now()}.png`;
      link.href = renderer.domElement.toDataURL('image/png');
      link.click();
      showInspect({ kind: 'EKRAN GÖRÜNTÜSÜ', title: 'Fotoğraf Kaydedildi', detail: 'PNG görüntüsü indirilenler klasörüne kaydedildi' });
    } catch {}
  }
  const snapBtn = document.getElementById('btn-snap');
  if (snapBtn) snapBtn.addEventListener('click', takeSnapshot);

  function computeUtcSunDir() {
    const sub = getUtcSolarSubpoint();
    return latLonToVec3(sub.lat, sub.lon, 1).normalize();
  }

  function latLonToVec3(lat, lon, radius = 1.0) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    return new THREE.Vector3(
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }

  scene.add(new THREE.AmbientLight(0x8fa4d8, 0.42));
  const sunDir = computeUtcSunDir();
  const dirLight = new THREE.DirectionalLight(0xfff5e4, 1.9);
  dirLight.position.copy(sunDir).multiplyScalar(12);
  scene.add(dirLight);

  // Milky Way Deep-Space Starfield
  function createStarfield() {
    const count = 4600;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const r = 140 + Math.random() * 640;
      const theta = Math.random() * Math.PI * 2;
      const u = Math.random() < 0.36 ? (Math.random() - 0.5) * 0.24 : 2 * Math.random() - 1;
      const phi = Math.acos(Math.max(-1, Math.min(1, u)));
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);
      const tint = Math.random();
      if (tint < 0.25) c.setRGB(0.74, 0.85, 1.0);
      else if (tint < 0.45) c.setRGB(1.0, 0.91, 0.78);
      else c.setRGB(0.88, 0.86, 1.0);
      const b = 0.52 + Math.random() * 0.48;
      col[i * 3] = c.r * b;
      col[i * 3 + 1] = c.g * b;
      col[i * 3 + 2] = c.b * b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.95, vertexColors: true, transparent: true, opacity: 0.94 }));
  }
  const stars = createStarfield();
  scene.add(stars);

  // ==================== WORLD GROUP ====================
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const earthShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      dayTex: { value: texEarthDay },
      nightTex: { value: texEarthNight },
      specTex: { value: texEarthSpec },
      sunDirection: { value: sunDir.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalObj;
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;
      void main() {
        vUv = uv;
        vNormalObj = normalize(normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vPosWorld = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D dayTex;
      uniform sampler2D nightTex;
      uniform sampler2D specTex;
      uniform vec3 sunDirection;
      varying vec2 vUv;
      varying vec3 vNormalObj;
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;

      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 L = normalize(sunDirection);
        vec3 V = normalize(cameraPosition - vPosWorld);

        // Use object-space normal vs UTC sun so real day/night stays geographically accurate as you rotate Earth!
        float ndotl = dot(normalize(vNormalObj), L);
        float dayFactor = smoothstep(-0.16, 0.24, ndotl);
        float twilight = exp(-pow((ndotl + 0.02) * 5.4, 2.0));

        vec3 dayCol = texture2D(dayTex, vUv).rgb;
        vec3 nightCol = texture2D(nightTex, vUv).rgb * vec3(1.3, 1.04, 0.74);
        float waterMask = texture2D(specTex, vUv).r;

        vec3 litDay = dayCol * (0.18 + 1.02 * max(ndotl, 0.0));
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 40.0) * waterMask * smoothstep(0.0, 0.3, ndotl);
        litDay += vec3(0.55, 0.74, 1.0) * spec * 0.5;

        vec3 col = mix(nightCol * 1.2, litDay, dayFactor);
        col += vec3(0.9, 0.38, 0.16) * twilight * 0.2;

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        col += mix(vec3(0.2, 0.5, 1.0), vec3(0.55, 0.45, 1.0), 0.35) * fresnel * (0.3 + 0.55 * dayFactor);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), earthShaderMat);
  worldGroup.add(earthMesh);

  const cloudMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.012, 72, 72),
    new THREE.MeshPhongMaterial({
      map: texEarthClouds,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  worldGroup.add(cloudMesh);

  const atmoMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      void main() {
        float intensity = pow(0.64 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
        gl_FragColor = vec4(0.32, 0.58, 1.0, 1.0) * intensity * 1.28;
      }
    `,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });
  worldGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.135, 64, 64), atmoMat));

  // Real Moon
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 48, 48),
    new THREE.MeshStandardMaterial({ map: texMoon, roughness: 0.9, metalness: 0.02 })
  );
  moonMesh.userData = {
    pickable: true,
    kind: 'UYDU · DÜNYA SİSTEMİ',
    title: 'Ay (Luna)',
    detail: '384.400 km uzaklık · 3.474 km çap · Senkron yörünge',
  };
  worldGroup.add(moonMesh);

  // Pickable registries
  const baseWorldPickables = [moonMesh];
  const worldPickables = [];
  const orbitPickables = [];

  // Layer: Interactive Global Cities
  const citiesGroup = new THREE.Group();
  worldGroup.add(citiesGroup);
  const CITIES = [
    { name: 'Antalya, Türkiye', lat: 36.89, lon: 30.71, info: 'Opifex Technologies HQ · 36.89°N, 30.71°E' },
    { name: 'İstanbul, Türkiye', lat: 41.01, lon: 28.97, info: 'Avrasya Fiber & Uçuş Kavşağı · 15.8M' },
    { name: 'Londra, Birleşik Krallık', lat: 51.51, lon: -0.13, info: 'Avrupa Finans & Denizaltı Kablo Merkezi' },
    { name: 'New York, ABD', lat: 40.71, lon: -74.01, info: 'Atlantik Veri & Finans Merkezi' },
    { name: 'San Francisco, ABD', lat: 37.77, lon: -122.42, info: 'Silikon Vadisi · Pasifik Omurgası' },
    { name: 'Tokyo, Japonya', lat: 35.68, lon: 139.69, info: 'Doğu Asya Teknoloji & Denizaltı Kavşağı' },
    { name: 'Dubai, BAE', lat: 25.2, lon: 55.27, info: 'Orta Doğu Küresel Havacılık Merkezi' },
    { name: 'Singapur', lat: 1.35, lon: 103.82, info: 'Asya-Pasifik Denizaltı Fiber Merkezi' },
    { name: 'Paris, Fransa', lat: 48.86, lon: 2.35, info: 'Batı Avrupa Merkezi · 48.86°N, 2.35°E' },
    { name: 'Seul, Güney Kore', lat: 37.57, lon: 126.98, info: 'Doğu Asya Fiber & Teknoloji Üssü' },
  ];
  CITIES.forEach((c) => {
    const pos = latLonToVec3(c.lat, c.lon, 1.014);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 10, 10),
      new THREE.MeshBasicMaterial({ color: c.name.includes('Antalya') ? 0xc084fc : 0x38bdf8 })
    );
    beacon.position.copy(pos);
    beacon.userData = {
      pickable: true,
      lat: c.lat,
      lon: c.lon,
      kind: c.name.includes('Antalya') ? 'OPIFEX MERKEZ' : 'KÜRESEL ŞEHİR',
      title: c.name,
      detail: c.info,
    };
    citiesGroup.add(beacon);
    baseWorldPickables.push(beacon);
  });

  // Layer: ISS + Full Sinusoidal Orbit Ring + LEO Satellites
  const issGroup = new THREE.Group();
  worldGroup.add(issGroup);

  const issHitMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.032, 0),
    new THREE.MeshBasicMaterial({ color: 0x3ddc97 })
  );
  issHitMesh.userData = {
    pickable: true,
    isIss: true,
    kind: 'CANLI UZAY İSTASYONU',
    title: 'ISS (Uluslararası Uzay İstasyonu)',
    detail: 'İrtifa: ~420 km · Hız: 27.600 km/s',
  };
  issGroup.add(issHitMesh);
  baseWorldPickables.push(issHitMesh);

  // Full glowing 51.6° inclined ISS orbit ring
  const issTrackPts = [];
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    const lat = Math.asin(Math.sin(51.6 * Math.PI / 180) * Math.sin(a)) * (180 / Math.PI);
    const lon = ((a * 180 / Math.PI) % 360) - 180;
    issTrackPts.push(latLonToVec3(lat, lon, 1.13));
  }
  issGroup.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(issTrackPts),
      new THREE.LineBasicMaterial({ color: 0x3ddc97, transparent: true, opacity: 0.32 })
    )
  );

  const leoSatellites = [];
  for (let i = 0; i < 44; i++) {
    const sat = new THREE.Mesh(
      new THREE.SphereGeometry(0.007, 6, 6),
      new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0x38bdf8 : 0xc4b5fd })
    );
    issGroup.add(sat);
    leoSatellites.push({
      mesh: sat,
      incl: (Math.random() - 0.5) * 1.85,
      speed: 0.22 + Math.random() * 0.35,
      phase: Math.random() * Math.PI * 2,
      radius: 1.08 + Math.random() * 0.14,
    });
  }

  let lastIssPos = { lat: 36, lon: 30 };
  async function refreshIss() {
    try {
      const resp = await fetch('/api/iss');
      const d = await resp.json();
      lastIssPos = { lat: d.lat, lon: d.lon };
      issHitMesh.position.copy(latLonToVec3(d.lat, d.lon, 1.13));
      issHitMesh.userData.lat = d.lat;
      issHitMesh.userData.lon = d.lon;
      issHitMesh.userData.detail = `Enlem: ${d.lat.toFixed(2)}° · Boylam: ${d.lon.toFixed(2)}° · İrtifa: ${Math.round(d.altKm)} km · ${Math.round(d.velKmh)} km/s`;
      document.getElementById('iss-lat').textContent = `${d.lat.toFixed(2)}°`;
      document.getElementById('iss-lon').textContent = `${d.lon.toFixed(2)}°`;
      document.getElementById('iss-alt').textContent = `${Math.round(d.altKm)} km`;
      document.getElementById('iss-vel').textContent = `${Math.round(d.velKmh)} km/s`;
    } catch {}
  }

  // Layer: Earthquakes with 3D Laser Spike Columns + Shockwaves
  const quakeGroup = new THREE.Group();
  worldGroup.add(quakeGroup);
  const quakePulses = [];

  async function loadEarthquakes() {
    try {
      const resp = await fetch('/api/earthquakes');
      const data = await resp.json();
      document.getElementById('quake-count').textContent = String(data.count || 0);

      while (quakeGroup.children.length) quakeGroup.remove(quakeGroup.children[0]);
      quakePulses.length = 0;
      worldPickables.length = 0;
      worldPickables.push(...baseWorldPickables);

      const feed = document.getElementById('quake-feed');
      feed.innerHTML = '';

      (data.items || []).forEach((q, idx) => {
        const isHigh = q.mag >= 4.5;
        const basePos = latLonToVec3(q.lat, q.lon, 1.008);
        const spikeLen = Math.max(0.03, (q.mag - 2.0) * 0.045);
        const tipPos = latLonToVec3(q.lat, q.lon, 1.008 + spikeLen);
        const color = isHigh ? 0xff4d73 : 0xffb547;

        // Vertical glowing spike
        quakeGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([basePos, tipPos]),
            new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 })
          )
        );

        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(isHigh ? 0.02 : 0.013, 10, 10),
          new THREE.MeshBasicMaterial({ color })
        );
        dot.position.copy(tipPos);
        dot.userData = {
          pickable: true,
          lat: q.lat,
          lon: q.lon,
          kind: `CANLI DEPREM · M${q.mag.toFixed(1)}`,
          title: q.place,
          detail: `Büyüklük: M${q.mag.toFixed(1)} · Derinlik: ${q.depth.toFixed(1)} km · ${q.lat.toFixed(2)}°, ${q.lon.toFixed(2)}°`,
        };
        quakeGroup.add(dot);
        worldPickables.push(dot);

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.018, 0.03, 20),
          new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
        );
        ring.position.copy(basePos);
        ring.lookAt(basePos.clone().multiplyScalar(2));
        quakeGroup.add(ring);
        quakePulses.push({ ring, phase: idx * 0.37 });

        if (idx < 8) {
          const row = document.createElement('div');
          row.className = 'quake-row';
          row.innerHTML = `<span class="quake-mag ${isHigh ? 'high' : ''}">M${q.mag.toFixed(1)}</span><span class="quake-place">${q.place}</span>`;
          row.addEventListener('click', () => {
            playSfx('select');
            showInspect(dot.userData);
            focusLatLon(q.lat, q.lon);
          });
          feed.appendChild(row);
        }
      });
    } catch {}
  }

  // Layer: Animated Flight & Fiber Arcs
  const arcsGroup = new THREE.Group();
  worldGroup.add(arcsGroup);
  const arcPackets = [];
  const routes = [
    [[36.89, 30.71], [51.5, -0.12]],
    [[41.0, 28.97], [40.71, -74.0]],
    [[41.0, 28.97], [35.68, 139.69]],
    [[50.11, 8.68], [37.77, -122.4]],
    [[51.5, -0.12], [1.35, 103.82]],
    [[40.71, -74.0], [-23.55, -46.63]],
    [[35.68, 139.69], [-33.86, 151.2]],
    [[25.2, 55.27], [19.07, 72.87]],
    [[37.77, -122.4], [35.68, 139.69]],
    [[48.85, 2.35], [25.2, 55.27]],
    [[52.52, 13.4], [37.56, 126.97]],
    [[1.35, 103.82], [-33.86, 151.2]],
  ];
  routes.forEach(([a, b], i) => {
    const start = latLonToVec3(a[0], a[1], 1.008);
    const end = latLonToVec3(b[0], b[1], 1.008);
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const dist = start.distanceTo(end);
    mid.normalize().multiplyScalar(1.0 + dist * 0.34);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    arcsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)),
        new THREE.LineBasicMaterial({ color: i % 2 === 0 ? 0x8b7cff : 0x38bdf8, transparent: true, opacity: 0.46 })
      )
    );
    const packet = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    arcsGroup.add(packet);
    arcPackets.push({ curve, mesh: packet, t: Math.random(), speed: 0.14 + Math.random() * 0.12 });
  });

  // ==================== ORBIT GROUP ====================
  const orbitGroup = new THREE.Group();
  orbitGroup.visible = false;
  scene.add(orbitGroup);
  orbitGroup.add(new THREE.PointLight(0xfff1d6, 2.7, 130, 0.5));

  const sunShaderMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vNormal;
      void main() { vUv = uv; vNormal = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform float time; varying vec2 vUv; varying vec3 vNormal;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 uv = vUv * vec2(10.0, 6.0);
        float n = noise(uv + vec2(time * 0.25, time * 0.1)) * 0.6 + noise(uv * 2.2 - vec2(time * 0.4, 0.0)) * 0.4;
        vec3 col = mix(vec3(1.0, 0.34, 0.04), vec3(1.0, 0.88, 0.38), n);
        float rim = pow(1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0), 2.0);
        col += vec3(1.0, 0.6, 0.15) * rim * 0.8;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(1.2, 64, 64), sunShaderMat);
  sunMesh.userData = { pickable: true, planetId: 'sun', kind: 'YILDIZ · MERKEZ', title: 'Güneş (Sol)', detail: 'G2V anakol yıldızı · 5.500°C · 1.39M km çap' };
  orbitGroup.add(sunMesh);
  orbitPickables.push(sunMesh);
  orbitGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.62, 32, 32), new THREE.MeshBasicMaterial({ color: 0xff8c32, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })));

  function makePlanetTexture(palette, bands = 12, spot = false) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, c.height);
    for (let i = 0; i <= bands; i++) grad.addColorStop(i / bands, palette[i % palette.length]);
    g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,0.045)'; g.fillRect(0, Math.random() * c.height, c.width, 1 + Math.random() * 4); }
    if (spot) { g.fillStyle = 'rgba(205, 84, 52, 0.82)'; g.beginPath(); g.ellipse(310, 162, 32, 16, 0, 0, Math.PI * 2); g.fill(); }
    return new THREE.CanvasTexture(c);
  }

  const PLANET_SPECS = [
    { id: 'sun', name: 'Güneş', color: '#ffc857', r: 0, size: 1.2, speed: 0, info: 'G2V anakol yıldızı · 1.39M km çap' },
    { id: 'mercury', name: 'Merkür', color: '#a5a5b0', r: 2.4, size: 0.16, speed: 1.6, palette: ['#8b8b96', '#b1b1bc', '#73737d'], info: '0.39 AU · Yörünge: 88 gün' },
    { id: 'venus', name: 'Venüs', color: '#e8b878', r: 3.3, size: 0.23, speed: 1.18, palette: ['#d8a25e', '#f0cf97', '#c48947'], info: '0.72 AU · Yörünge: 225 gün' },
    { id: 'earth', name: 'Dünya', color: '#4da6ff', r: 4.5, size: 0.28, speed: 1.0, realEarth: true, info: '1.00 AU · Yörünge: 365 gün · 1 Uydu' },
    { id: 'mars', name: 'Mars', color: '#e0634c', r: 5.8, size: 0.21, speed: 0.8, palette: ['#b84a32', '#d96c4f', '#8c3420'], info: '1.52 AU · Yörünge: 687 gün' },
    { id: 'jupiter', name: 'Jüpiter', color: '#d9a47a', r: 8.0, size: 0.62, speed: 0.43, palette: ['#c9966f', '#e7d0b3', '#b0724c', '#d8b490'], spot: true, info: '5.20 AU · Yörünge: 11.8 yıl' },
    { id: 'saturn', name: 'Satürn', color: '#e3cc98', r: 10.8, size: 0.5, speed: 0.32, ring: true, palette: ['#d8c08b', '#ede0b9', '#bda370'], info: '9.58 AU · Halkalı Gaz Devi' },
    { id: 'uranus', name: 'Uranüs', color: '#7dd3fc', r: 13.4, size: 0.35, speed: 0.22, palette: ['#67c7e8', '#9be2f7', '#53b2d4'], info: '19.2 AU · Buz Devi' },
    { id: 'neptune', name: 'Neptün', color: '#6366f1', r: 15.8, size: 0.34, speed: 0.18, palette: ['#3b5be8', '#5c7cfa', '#2940b8'], info: '30.1 AU · En Uzak Gezegen' },
    { id: 'jwst', name: 'JWST', color: '#3ddc97', r: 5.1, size: 0.11, speed: 1.0, info: 'L2 Noktası · 1.5M km Derin Uzay Teleskobu' },
  ];

  const orbitBodies = {};
  const planetListEl = document.getElementById('planet-list');
  PLANET_SPECS.forEach((p, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'planet-btn' + (idx === 0 ? ' active' : '');
    btn.dataset.id = p.id;
    btn.innerHTML = `<span class="planet-swatch" style="background:${p.color}"></span><span>${p.name}</span>`;
    btn.addEventListener('click', () => focusPlanet(p.id));
    planetListEl.appendChild(btn);

    if (p.id === 'sun') { orbitBodies.sun = { spec: p, mesh: sunMesh, angle: 0 }; return; }

    const ringPts = [];
    for (let a = 0; a <= 112; a++) { const th = (a / 112) * Math.PI * 2; ringPts.push(new THREE.Vector3(Math.cos(th) * p.r, 0, Math.sin(th) * p.r)); }
    orbitGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineBasicMaterial({ color: p.id === 'jwst' ? 0x3ddc97 : 0x7c6cff, transparent: true, opacity: 0.22 })));

    const mat = p.realEarth
      ? new THREE.MeshStandardMaterial({ map: texEarthDay, roughness: 0.65, metalness: 0.08 })
      : p.palette
        ? new THREE.MeshStandardMaterial({ map: makePlanetTexture(p.palette, 12, p.spot), roughness: 0.72, metalness: 0.05 })
        : new THREE.MeshStandardMaterial({ color: p.color, emissive: p.color, emissiveIntensity: 0.35, roughness: 0.4 });

    const mesh = new THREE.Mesh(p.id === 'jwst' ? new THREE.OctahedronGeometry(p.size, 0) : new THREE.SphereGeometry(p.size, 36, 36), mat);
    mesh.userData = { pickable: true, planetId: p.id, kind: p.id === 'jwst' ? 'UZAY TELESKOBU' : 'GEZEGEN · GÜNEŞ SİSTEMİ', title: p.name, detail: p.info };
    if (p.ring) {
      const sRing = new THREE.Mesh(new THREE.RingGeometry(p.size * 1.38, p.size * 2.28, 64), new THREE.MeshBasicMaterial({ color: 0xe6d3a7, side: THREE.DoubleSide, transparent: true, opacity: 0.62 }));
      sRing.rotation.x = Math.PI / 2.35;
      mesh.add(sRing);
    }
    orbitGroup.add(mesh);
    orbitBodies[p.id] = { spec: p, mesh, angle: idx * 0.9 };
    orbitPickables.push(mesh);
  });

  const beltCount = 1200;
  const beltPos = new Float32Array(beltCount * 3);
  for (let i = 0; i < beltCount; i++) {
    const r = 6.5 + Math.random() * 0.95; const th = Math.random() * Math.PI * 2;
    beltPos[i * 3] = Math.cos(th) * r; beltPos[i * 3 + 1] = (Math.random() - 0.5) * 0.28; beltPos[i * 3 + 2] = Math.sin(th) * r;
  }
  const beltGeo = new THREE.BufferGeometry();
  beltGeo.setAttribute('position', new THREE.BufferAttribute(beltPos, 3));
  orbitGroup.add(new THREE.Points(beltGeo, new THREE.PointsMaterial({ color: 0x9b9bb5, size: 0.055, transparent: true, opacity: 0.6 })));

  // Attach modular Extra 3D Universe Modes & Real-World Data Layers
  const extraModes = window.createCosmosExtraModes({ scene, texEarthDay, texMoon });
  const dataLayers = window.createCosmosDataLayers({
    worldGroup,
    orbitGroup,
    latLonToVec3,
    baseWorldPickables,
    earthShaderMat,
  });
  dataLayers.loadAsteroids(orbitPickables);
  dataLayers.loadSpaceWeather((sw) => {
    const kpEl = document.getElementById('kp-badge');
    if (kpEl) kpEl.textContent = `Kp ${sw.kp}`;
  });

  // ==================== STATE, PRESETS & RAYCAST ====================
  const state = {
    mode: 'world',
    rotY: -2.1,
    rotX: 0.55,
    roll: 0,
    targetRotY: -2.1,
    targetRotX: 0.55,
    targetRoll: 0,
    velY: 0,
    velX: 0,
    zoom: 3.1,
    targetZoom: 3.1,
    autoSpin: false,
    locked: false,
    timeWarp: 1,
    focusId: 'sun',
    presetIndex: 0,
  };

  const inspectCard = document.getElementById('inspect-card');
  let inspectTimer = null;
  function showInspect(meta) {
    if (!meta) return;
    document.getElementById('inspect-kicker').textContent = meta.kind || 'HEDEF KİLİTLENDİ';
    document.getElementById('inspect-title').textContent = meta.title || '--';
    let detail = meta.detail || '';
    if (typeof meta.lat === 'number' && typeof meta.lon === 'number') {
      const km = distanceFromAntalyaKm(meta.lat, meta.lon);
      if (km > 25) detail += ` · Antalya'ya ${km.toLocaleString('tr-TR')} km`;
    }
    document.getElementById('inspect-detail').textContent = detail;
    inspectCard.classList.remove('hidden');
    clearTimeout(inspectTimer);
    inspectTimer = setTimeout(() => inspectCard.classList.add('hidden'), 6500);
  }

  function focusLatLon(lat, lon, zoom = 2.15) {
    state.targetRotY = -(lon + 90) * (Math.PI / 180);
    state.targetRotX = Math.max(-1.25, Math.min(1.25, lat * (Math.PI / 180)));
    state.targetRoll = 0;
    state.targetZoom = zoom;
  }

  // ==================== SEAMLESS REAL SATELLITE MAP (GOOGLE EARTH ZOOM-IN) ====================
  const realMapLayer = document.getElementById('real-map-layer');
  const mapTerminatorCanvas = document.getElementById('map-terminator');
  const mapTerminatorCtx = mapTerminatorCanvas.getContext('2d');
  const mapCoordsLabel = document.getElementById('map-coords-label');
  const zoomSlider = document.getElementById('zoom-slider');

  let leafletMap = null;
  let inRealMap = false;
  let lastMapTransition = 0;

  function getGlobeCenterLatLon() {
    // Transform camera-facing point (0, 0, 1) from world space into worldGroup local space
    const invQ = worldGroup.quaternion.clone().invert();
    const localDir = new THREE.Vector3(0, 0, 1).applyQuaternion(invQ).normalize();
    const lat = Math.asin(Math.max(-1, Math.min(1, localDir.y))) * (180 / Math.PI);
    const theta = Math.atan2(localDir.z, -localDir.x);
    let lon = theta * (180 / Math.PI) - 180;
    while (lon < -180) lon += 360;
    while (lon > 180) lon -= 360;
    return { lat, lon };
  }

  let mapLayers = null;
  let activeMapLayer = null;

  function ensureLeafletMap() {
    if (leafletMap || !window.L) return;
    leafletMap = window.L.map('leaflet-map', {
      center: [36.89, 30.71],
      zoom: 7,
      minZoom: 3,
      maxZoom: 20,
      zoomControl: false,
      worldCopyJump: true,
    });

    // Google Maps Hybrid Satellite (Satellite + Roads + Places + Buildings!), Streets, and Dark
    mapLayers = {
      hybrid: window.L.tileLayer('https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        subdomains: ['0', '1', '2', '3'],
        maxZoom: 20,
        attribution: 'Google Satellite Hybrid · Opifex Cosmos',
      }),
      streets: window.L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        subdomains: ['0', '1', '2', '3'],
        maxZoom: 20,
        attribution: 'Google Maps · Opifex Cosmos',
      }),
      dark: window.L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
        attribution: 'Carto Dark · Opifex Cosmos',
      }),
    };

    activeMapLayer = mapLayers.hybrid.addTo(leafletMap);

    // Map Style Switcher
    document.querySelectorAll('.map-style-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const style = btn.dataset.mapstyle;
        if (!mapLayers[style]) return;
        if (activeMapLayer) leafletMap.removeLayer(activeMapLayer);
        activeMapLayer = mapLayers[style].addTo(leafletMap);
        document.querySelectorAll('.map-style-btn').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    // Live Place Search (Nominatim OpenStreetMap -> fly straight to any address/city!)
    const searchForm = document.getElementById('map-search-form');
    const searchInput = document.getElementById('map-search-input');
    if (searchForm && searchInput) {
      searchForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const q = searchInput.value.trim();
        if (!q) return;
        try {
          const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
          const items = await r.json();
          if (items && items[0]) {
            const lat = Number(items[0].lat);
            const lon = Number(items[0].lon);
            leafletMap.flyTo([lat, lon], 14, { duration: 1.2 });
            playSfx('select');
          }
        } catch {}
      });
    }

    leafletMap.on('move zoom moveend zoomend', () => {
      updateMapHudAndTerminator();
      syncZoomSlider();
      if (inRealMap && leafletMap.getZoom() <= 3 && performance.now() - lastMapTransition > 900) {
        exitRealMap();
      }
    });
  }

  function drawMapDayNightTerminator() {
    if (!inRealMap || !leafletMap) return;
    const w = (mapTerminatorCanvas.width = mapTerminatorCanvas.clientWidth || window.innerWidth);
    const h = (mapTerminatorCanvas.height = mapTerminatorCanvas.clientHeight || (window.innerHeight - 44));
    mapTerminatorCtx.clearRect(0, 0, w, h);

    const sub = getUtcSolarSubpoint();
    const decRad = sub.lat * (Math.PI / 180);
    const step = 18;

    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const ll = leafletMap.containerPointToLatLng([x + step * 0.5, y + step * 0.5]);
        const latRad = ll.lat * (Math.PI / 180);
        const dLonRad = (ll.lng - sub.lon) * (Math.PI / 180);
        const sinAlt = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(dLonRad);

        // Smooth twilight & night shading
        if (sinAlt < 0.08) {
          const t = Math.max(0, Math.min(1, (0.08 - sinAlt) / 0.28));
          const alpha = t * 0.54;
          mapTerminatorCtx.fillStyle = `rgba(4, 9, 24, ${alpha.toFixed(3)})`;
          mapTerminatorCtx.fillRect(x, y, step + 1, step + 1);
        }
      }
    }
  }

  function updateMapHudAndTerminator() {
    if (!inRealMap || !leafletMap) return;
    const c = leafletMap.getCenter();
    const z = leafletMap.getZoom();
    mapCoordsLabel.textContent = `GERÇEK UYDU · ${c.lat.toFixed(3)}°, ${c.lng.toFixed(3)}° · Z${z}`;
    drawMapDayNightTerminator();
  }

  function enterRealMap(lat, lon, startZoom = 7) {
    if (inRealMap || state.mode !== 'world') return;
    ensureLeafletMap();
    if (!leafletMap) return;
    inRealMap = true;
    lastMapTransition = performance.now();
    realMapLayer.classList.remove('hidden');
    playSfx('mode');
    setTimeout(() => {
      leafletMap.invalidateSize();
      leafletMap.setView([lat, lon], startZoom, { animate: false });
      updateMapHudAndTerminator();
      syncZoomSlider();
    }, 30);
  }

  function exitRealMap() {
    if (!inRealMap) return;
    const c = leafletMap ? leafletMap.getCenter() : { lat: 36.89, lng: 30.71 };
    inRealMap = false;
    lastMapTransition = performance.now();
    realMapLayer.classList.add('hidden');
    playSfx('reset');
    focusLatLon(c.lat, c.lng, 2.05);
    syncZoomSlider();
  }

  function syncZoomSlider() {
    if (!zoomSlider) return;
    if (inRealMap && leafletMap) {
      // Map zoom 4..18 -> slider 55..100
      const z = leafletMap.getZoom();
      zoomSlider.value = String(Math.round(55 + ((z - 4) / 14) * 45));
    } else if (state.mode === 'world') {
      // Globe zoom 7.5..1.55 -> slider 0..54
      const pct = (7.5 - state.targetZoom) / (7.5 - 1.55);
      zoomSlider.value = String(Math.max(0, Math.min(54, Math.round(pct * 54))));
    } else {
      const pct = (48 - state.targetZoom) / (48 - 3);
      zoomSlider.value = String(Math.max(0, Math.min(100, Math.round(pct * 100))));
    }
  }

  let weatherRadarLayer = null;
  function setWeatherRadar(radarPath) {
    if (!radarPath) return;
    ensureLeafletMap();
    if (!leafletMap) return;
    if (weatherRadarLayer) leafletMap.removeLayer(weatherRadarLayer);
    weatherRadarLayer = window.L.tileLayer(`https://tilecache.rainviewer.com${radarPath}/256/{z}/{x}/{y}/2/1_1.png`, {
      opacity: 0.62,
      maxZoom: 18,
      attribution: 'RainViewer Live Radar',
    }).addTo(leafletMap);
  }

  function setTransparentBg(isAr) {
    renderer.setClearColor(0x030308, isAr ? 0 : 1);
    stars.visible = !isAr;
  }

  function setPalmTransform(nx, ny, scaleVal) {
    // Move & scale the 3D Earth directly into the midpoint between the user's two palms!
    const targetX = (nx - 0.5) * 3.4;
    const targetY = (0.5 - ny) * 2.2;
    const clampedScale = Math.max(0.45, Math.min(1.65, scaleVal));
    worldGroup.position.x += (targetX - worldGroup.position.x) * 0.25;
    worldGroup.position.y += (targetY - worldGroup.position.y) * 0.25;
    worldGroup.scale.setScalar(worldGroup.scale.x + (clampedScale - worldGroup.scale.x) * 0.22);
  }

  function resetPalmTransform() {
    worldGroup.position.set(0, 0, 0);
    worldGroup.scale.set(1, 1, 1);
  }

  const ALL_EXTRA_MODES = ['gargantua', 'exploded', 'sandbox', 'game', 'compare', 'sky', 'terrain', 'craft'];

  function setMode(mode) {
    const valid = mode === 'world' || mode === 'orbit' || ALL_EXTRA_MODES.includes(mode);
    if (!valid) return;
    if (mode !== 'world' && inRealMap) {
      inRealMap = false;
      realMapLayer.classList.add('hidden');
    }
    if (state.mode !== mode) {
      extraModes.triggerWarp();
      window.OPIFEX_AUDIO?.setProfile(mode);
    }
    state.mode = mode;
    worldGroup.visible = mode === 'world';
    orbitGroup.visible = mode === 'orbit';
    ALL_EXTRA_MODES.forEach((m) => {
      if (extraModes.groups[m]) extraModes.groups[m].visible = mode === m;
    });

    document.getElementById('btn-mode-world').classList.toggle('active', mode === 'world');
    document.getElementById('btn-mode-orbit').classList.toggle('active', mode === 'orbit');
    document.getElementById('panel-world').classList.toggle('hidden', mode !== 'world');
    document.getElementById('panel-orbit').classList.toggle('hidden', mode !== 'orbit');
    document.querySelectorAll('.suite-btn').forEach((b) => b.classList.toggle('active', b.dataset.umode === mode));

    if (mode === 'world') { state.targetZoom = 3.1; state.targetRotX = 0.5; }
    else if (mode === 'orbit') { state.targetZoom = 21; state.targetRotX = 0.6; }
    else if (mode === 'gargantua') { state.targetZoom = 9.5; state.targetRotX = 0.28; }
    else if (mode === 'sandbox') { state.targetZoom = 14; state.targetRotX = 0.55; }
    else if (mode === 'game') { state.targetZoom = 7.2; state.targetRotX = 0.5; }
    else if (mode === 'compare') { state.targetZoom = 6.2; state.targetRotX = 0.12; }
    else if (mode === 'sky') { state.targetZoom = 6.8; state.targetRotX = 0.1; }
    else if (mode === 'terrain') { state.targetZoom = 8.4; state.targetRotX = 0.45; }
    else if (mode === 'craft') { state.targetZoom = 6.4; state.targetRotX = 0.25; }
    else if (mode === 'exploded') { state.targetZoom = 3.9; state.targetRotX = 0.22; }
    state.targetRoll = 0;
    syncZoomSlider();
  }

  function focusPlanet(id) {
    playSfx('select');
    state.focusId = id;
    document.querySelectorAll('.planet-btn').forEach((b) => b.classList.toggle('active', b.dataset.id === id));
    const b = orbitBodies[id];
    if (b) {
      document.getElementById('orbit-info').innerHTML = `<strong>${b.spec.name}</strong><span>${b.spec.info}</span>`;
      showInspect(b.mesh.userData);
      state.targetZoom = id === 'sun' ? 21 : Math.max(2.6, b.spec.size * 7.5);
    }
  }

  function applyPreset(name) {
    playSfx('select');
    if (name === 'global' || name === 'reset') {
      setMode('world');
      state.targetRotY = -2.1;
      state.targetRotX = 0.52;
      state.targetRoll = 0;
      state.targetZoom = 3.25;
      state.velY = 0;
      state.velX = 0;
      showInspect({ kind: 'KAMERA', title: 'Küresel Görünüm', detail: 'Gerçek zamanlı UTC güneş ışığı · NASA Blue Marble' });
    } else if (name === 'turkey') {
      setMode('world');
      focusLatLon(38.9, 32.5, 1.95);
      showInspect({ kind: 'OPIFEX MERKEZ', title: 'Türkiye · Antalya & İstanbul', detail: '38.9°N, 32.5°E · Canlı uydu & deprem radarı' });
    } else if (name === 'iss') {
      setMode('world');
      focusLatLon(lastIssPos.lat, lastIssPos.lon, 2.2);
      showInspect(issHitMesh.userData);
    } else if (name === 'moon') {
      setMode('world');
      state.targetZoom = 4.6;
      showInspect(moonMesh.userData);
    } else if (name === 'orbit') {
      setMode('orbit');
      focusPlanet('sun');
    }
  }

  const PRESET_CYCLE = ['global', 'turkey', 'iss', 'moon'];
  function cyclePreset() {
    state.presetIndex = (state.presetIndex + 1) % PRESET_CYCLE.length;
    applyPreset(PRESET_CYCLE[state.presetIndex]);
  }

  // 3D Raycaster
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  function pickAt(clientX, clientY, select = false) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const list = state.mode === 'world' ? worldPickables : orbitPickables;
    const hits = raycaster.intersectObjects(list, false);
    if (!hits.length) return null;
    const meta = hits[0].object.userData;
    if (select && meta) {
      playSfx('select');
      if (meta.planetId) focusPlanet(meta.planetId);
      else {
        showInspect(meta);
        if (typeof meta.lat === 'number' && typeof meta.lon === 'number') {
          if (meta.kind && meta.kind.includes('DEPREM')) dataLayers.spawnSeismicWave(meta.lat, meta.lon);
          focusLatLon(meta.lat, meta.lon);
        }
      }
    }
    return meta;
  }

  // Mouse Controls
  let dragging = false, movedDist = 0, lastX = 0, lastY = 0;
  stage.addEventListener('pointerdown', (e) => { dragging = true; movedDist = 0; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('pointerup', (e) => { if (dragging && movedDist < 6) pickAt(e.clientX, e.clientY, true); dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX; const dy = e.clientY - lastY;
    movedDist += Math.hypot(dx, dy); lastX = e.clientX; lastY = e.clientY;
    state.velY = dx * 0.0055; state.velX = dy * 0.0045;
    state.targetRotY += state.velY;
    state.targetRotX = Math.max(-1.35, Math.min(1.35, state.targetRotX + state.velX));
  });
  stage.addEventListener('wheel', (e) => {
    const minZ = state.mode === 'world' ? 1.5 : 3.0;
    const maxZ = state.mode === 'world' ? 7.5 : 48;
    const mult = state.mode === 'world' ? 0.0052 : 0.028;
    state.targetZoom = Math.max(minZ, Math.min(maxZ, state.targetZoom + e.deltaY * mult));
    syncZoomSlider();
    if (state.mode === 'world' && state.targetZoom <= 1.74 && e.deltaY < 0 && performance.now() - lastMapTransition > 800) {
      const center = getGlobeCenterLatLon();
      enterRealMap(center.lat, center.lon, 7);
    }
  }, { passive: true });

  // Double-click on Earth -> Dive straight into real satellite map!
  stage.addEventListener('dblclick', () => {
    if (state.mode === 'world') {
      const center = getGlobeCenterLatLon();
      enterRealMap(center.lat, center.lon, 8);
    }
  });

  // Right-Side Easy Zoom Rail + Keyboard +/-
  document.getElementById('btn-zoom-in').addEventListener('click', () => zoomStep(1));
  document.getElementById('btn-zoom-out').addEventListener('click', () => zoomStep(-1));
  document.getElementById('btn-jump-sat').addEventListener('click', () => {
    if (inRealMap) {
      exitRealMap();
    } else {
      setMode('world');
      const center = getGlobeCenterLatLon();
      enterRealMap(center.lat, center.lon, 8);
    }
  });
  document.getElementById('btn-back-globe').addEventListener('click', () => exitRealMap());

  zoomSlider.addEventListener('input', () => {
    const val = Number(zoomSlider.value);
    if (state.mode === 'orbit') {
      state.targetZoom = 48 - (val / 100) * 45;
      return;
    }
    if (val >= 55) {
      const targetMapZoom = Math.round(4 + ((val - 55) / 45) * 14);
      if (!inRealMap) {
        const c = getGlobeCenterLatLon();
        enterRealMap(c.lat, c.lng ?? c.lon, targetMapZoom);
      } else if (leafletMap) {
        leafletMap.setZoom(targetMapZoom);
      }
    } else {
      if (inRealMap) exitRealMap();
      state.targetZoom = 7.5 - (val / 54) * (7.5 - 1.56);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === '+' || e.key === '=') zoomStep(1);
    else if (e.key === '-' || e.key === '_') zoomStep(-1);
  });

  function zoomStep(dir) {
    if (inRealMap && leafletMap) {
      if (dir > 0) leafletMap.zoomIn(1);
      else {
        if (leafletMap.getZoom() <= 4) exitRealMap();
        else leafletMap.zoomOut(1);
      }
      syncZoomSlider();
      return;
    }
    if (state.mode === 'world') {
      state.targetZoom = Math.max(1.5, Math.min(7.5, state.targetZoom - dir * 0.48));
      syncZoomSlider();
      if (state.targetZoom <= 1.74 && dir > 0) {
        const c = getGlobeCenterLatLon();
        enterRealMap(c.lat, c.lon, 7);
      }
    } else {
      state.targetZoom = Math.max(3.0, Math.min(48, state.targetZoom - dir * 3.5));
      syncZoomSlider();
    }
  }

  // UI Bindings
  document.getElementById('btn-mode-world').addEventListener('click', () => setMode('world'));
  document.getElementById('btn-mode-orbit').addEventListener('click', () => setMode('orbit'));
  document.getElementById('layer-quakes').addEventListener('change', (e) => { quakeGroup.visible = e.target.checked; });
  document.getElementById('layer-cities').addEventListener('change', (e) => { citiesGroup.visible = e.target.checked; });
  document.getElementById('layer-iss').addEventListener('change', (e) => { issGroup.visible = e.target.checked; });
  document.getElementById('layer-arcs').addEventListener('change', (e) => { arcsGroup.visible = e.target.checked; });
  document.getElementById('layer-clouds').addEventListener('change', (e) => { cloudMesh.visible = e.target.checked; });
  document.getElementById('layer-aurora')?.addEventListener('change', (e) => { dataLayers.groups.aurora.visible = e.target.checked; });
  document.getElementById('layer-fiber')?.addEventListener('change', (e) => { dataLayers.groups.fiber.visible = e.target.checked; });
  document.getElementById('layer-wind')?.addEventListener('change', (e) => { dataLayers.groups.wind.visible = e.target.checked; });
  document.getElementById('layer-pop')?.addEventListener('change', (e) => { dataLayers.groups.pop.visible = e.target.checked; });
  document.getElementById('layer-ocean')?.addEventListener('change', (e) => { dataLayers.groups.ocean.visible = e.target.checked; });
  document.getElementById('layer-spin').addEventListener('change', (e) => { state.autoSpin = e.target.checked; });

  document.querySelectorAll('.era-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.era-btn').forEach((b) => b.classList.toggle('active', b === btn));
      dataLayers.setEra(btn.dataset.era);
      showInspect({ kind: 'DÜNYA ZAMAN MAKİNESİ', title: `Dönem: ${btn.textContent}`, detail: 'Atmosfer ve iklim katmanı güncellendi' });
    });
  });

  document.querySelectorAll('.suite-btn').forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.umode));
  });
  document.getElementById('btn-sandbox-add')?.addEventListener('click', () => {
    setMode('sandbox');
    extraModes.addRandomSandboxPlanet();
    playSfx('select');
  });
  document.getElementById('btn-game-launch')?.addEventListener('click', () => {
    setMode('game');
    extraModes.launchGameSat(0.92 + Math.random() * 0.16);
    playSfx('warp');
  });
  document.getElementById('terrain-select')?.addEventListener('change', (e) => {
    setMode('terrain');
    const cfg = extraModes.buildTerrain(e.target.value);
    showInspect({ kind: '3D GERÇEK KABARTMA ARAZİ', title: cfg.name, detail: `Zirve / Derinlik: ${cfg.peak}` });
  });
  document.getElementById('compare-select')?.addEventListener('change', (e) => {
    setMode('compare');
    const [a, b] = e.target.value.split(',');
    const res = extraModes.setComparison(a, b);
    showInspect({ kind: 'GERÇEK ÖLÇEKLİ KARŞILAŞTIRMA', title: `${res.a.name} vs ${res.b.name}`, detail: `Çap oranı: 1 : ${res.ratio} · ${res.a.g} vs ${res.b.g}` });
  });

  document.querySelectorAll('.warp-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.timeWarp = Number(btn.dataset.warp);
      document.querySelectorAll('.warp-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });
  document.querySelectorAll('.dock-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
  });

  // Control API for Dual-Hand Mirror (works seamlessly on BOTH 3D Globe & Real Satellite Map!)
  let mapZoomAccum = 0;
  window.OPIFEX_COSMOS = {
    rotateBy(dy, dx) {
      if (inRealMap && leafletMap) {
        leafletMap.panBy([-dy * 150, -dx * 150], { animate: false });
        return;
      }
      state.velY = dy * 0.55;
      state.velX = dx * 0.45;
      state.targetRotY += dy;
      state.targetRotX = Math.max(-1.35, Math.min(1.35, state.targetRotX + dx));
    },
    zoomBy(delta) {
      if (inRealMap && leafletMap) {
        mapZoomAccum += delta;
        if (mapZoomAccum <= -0.35) {
          leafletMap.zoomIn(1);
          mapZoomAccum = 0;
          syncZoomSlider();
        } else if (mapZoomAccum >= 0.35) {
          if (leafletMap.getZoom() <= 4) exitRealMap();
          else leafletMap.zoomOut(1);
          mapZoomAccum = 0;
          syncZoomSlider();
        }
        return;
      }
      const minZ = state.mode === 'world' ? 1.42 : 3.0;
      const maxZ = state.mode === 'world' ? 7.5 : 48;
      state.targetZoom = Math.max(minZ, Math.min(maxZ, state.targetZoom + delta));
      syncZoomSlider();
      if (state.mode === 'world' && state.targetZoom <= 1.74 && delta < 0 && performance.now() - lastMapTransition > 800) {
        const c = getGlobeCenterLatLon();
        enterRealMap(c.lat, c.lon, 7);
      }
    },
    setRoll(r) {
      state.targetRoll = Math.max(-0.65, Math.min(0.65, r));
    },
    toggleMode() { setMode(state.mode === 'world' ? 'orbit' : 'world'); },
    setLocked(val) { state.locked = val; if (val) { state.velY = 0; state.velX = 0; } },
    resetView() { if (inRealMap) exitRealMap(); playSfx('reset'); applyPreset('reset'); },
    cyclePreset,
    zoomStep,
    shiftSolarTime(deltaHours) {
      const cur = solarOverrideHour !== null ? solarOverrideHour : getUtcSolarSubpoint().utcHours;
      setSolarHour(cur + deltaHours);
    },
    takeSnapshot,
    setMode,
    focusPlanet,
    focusLatLon,
    applyPreset,
    showInspect,
    setWeatherRadar,
    setTransparentBg,
    setPalmTransform,
    resetPalmTransform,
    drawLaserArc: dataLayers.drawLaserArc,
    getMoonPhaseInfo: dataLayers.getMoonPhaseInfo,
    isRealMap() { return inRealMap; },
    getMode() { return state.mode; },
    pickAt,
    playSfx,
  };

  // Initialize Unified Ultimate HUD (Jarvis AI, Spatial Panels, Themes, AR, Air Draw, Radial Menu)
  if (window.initCosmosUltimateHud) {
    window.initCosmosUltimateHud(window.OPIFEX_COSMOS);
  }

  function updateClock() {
    document.getElementById('utc-clock').textContent = 'UTC ' + new Date().toISOString().slice(11, 19);
    const liveSun = computeUtcSunDir();
    earthShaderMat.uniforms.sunDirection.value.copy(liveSun);
    if (inRealMap) drawMapDayNightTerminator();
  }
  updateClock();
  setInterval(updateClock, 1000);

  loadEarthquakes();
  refreshIss();
  setInterval(refreshIss, 6000);
  setInterval(loadEarthquakes, 120_000);

  window.addEventListener('resize', () => {
    const s = getSize();
    camera.aspect = s.w / s.h;
    camera.updateProjectionMatrix();
    renderer.setSize(s.w, s.h);
  });

  // Render Loop + FPS Monitor
  let prev = performance.now();
  let fpsFrames = 0;
  let fpsLast = prev;
  let moonAngle = 0.8;
  const fpsChip = document.getElementById('fps-chip');

  function animate(now) {
    requestAnimationFrame(animate);
    // Pause WebGL GPU work completely while user is exploring the real Google satellite map!
    if (inRealMap) return;

    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;

    fpsFrames++;
    if (now - fpsLast >= 600) {
      fpsChip.textContent = `${Math.round((fpsFrames * 1000) / (now - fpsLast))} FPS`;
      fpsFrames = 0;
      fpsLast = now;
    }

    if (!dragging && !state.locked) {
      state.targetRotY += state.velY;
      state.targetRotX = Math.max(-1.35, Math.min(1.35, state.targetRotX + state.velX));
      state.velY *= 0.92;
      state.velX *= 0.92;
      if (state.mode === 'world' && state.autoSpin) state.targetRotY += dt * 0.048;
    }

    state.rotY += (state.targetRotY - state.rotY) * 0.11;
    state.rotX += (state.targetRotX - state.rotX) * 0.11;
    state.roll += (state.targetRoll - state.roll) * 0.1;
    state.zoom += (state.targetZoom - state.zoom) * 0.09;

    stars.rotation.y += dt * 0.003;

    dataLayers.update(dt, now, state.mode === 'orbit');

    if (state.mode === 'world') {
      worldGroup.rotation.y = state.rotY;
      worldGroup.rotation.x = state.rotX;
      worldGroup.rotation.z = state.roll;
      cloudMesh.rotation.y += dt * 0.018;

      moonAngle += dt * 0.11;
      moonMesh.position.set(Math.cos(moonAngle) * 2.15, Math.sin(moonAngle * 0.5) * 0.32, Math.sin(moonAngle) * 2.15);
      moonMesh.rotation.y += dt * 0.2;

      camera.position.set(0, 0, state.zoom);
      camera.lookAt(0, 0, 0);

      quakePulses.forEach((p) => {
        const s = 1 + ((now * 0.0012 + p.phase) % 1) * 1.9;
        p.ring.scale.set(s, s, 1);
        p.ring.material.opacity = Math.max(0, 0.85 - (s - 1) * 0.45);
      });
      leoSatellites.forEach((s) => {
        s.phase += dt * s.speed;
        s.mesh.position.set(Math.cos(s.phase) * s.radius, Math.sin(s.phase) * Math.sin(s.incl) * s.radius, Math.sin(s.phase) * Math.cos(s.incl) * s.radius);
      });
      arcPackets.forEach((p) => {
        p.t = (p.t + dt * p.speed) % 1;
        p.mesh.position.copy(p.curve.getPoint(p.t));
      });
    } else if (state.mode === 'orbit') {
      sunShaderMat.uniforms.time.value = now * 0.001;
      const warp = state.locked ? 0 : state.timeWarp;
      Object.values(orbitBodies).forEach((b) => {
        if (b.spec.id === 'sun') return;
        b.angle += dt * b.spec.speed * 0.25 * warp;
        b.mesh.position.set(Math.cos(b.angle) * b.spec.r, 0, Math.sin(b.angle) * b.spec.r);
        b.mesh.rotation.y += dt * 0.55;
      });
      const targetPos = (orbitBodies[state.focusId]?.mesh || sunMesh).position;
      camera.position.set(
        targetPos.x + Math.sin(state.rotY) * Math.cos(state.rotX) * state.zoom,
        targetPos.y + Math.sin(state.rotX) * state.zoom,
        targetPos.z + Math.cos(state.rotY) * Math.cos(state.rotX) * state.zoom
      );
      camera.lookAt(targetPos);
      camera.rotation.z += state.roll * 0.5;
    } else {
      camera.position.set(0, 0.4, state.zoom);
      camera.lookAt(0, 0, 0);
      extraModes.update(state.mode, dt, now, state.rotY, state.rotX, state.zoom, (score, loops) => {
        showInspect({ kind: '🎮 UYDU YÖRÜNGE OYUNU', title: `Skor: ${score} · ${loops} Tur!`, detail: 'Başarılı yörünge dengesi yakalandı!' });
      });
    }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
})();
