/* Opifex Cosmos 3D Real-World & Orbit Data Layers:
   - Submarine Fiber Cables (TeleGeography real routes)
   - Live NOAA Aurora Borealis / Australis 3D Rings
   - 3D Global Jet Stream Wind Particles
   - Megacity Population 3D Neon Data Towers
   - Starlink Train + Hubble + Tiangong + GPS Satellites
   - Ocean Bathymetry (Mariana Trench, Titanic, Mid-Atlantic Ridge)
   - 3D P-Wave / S-Wave Seismic Propagation Rings
   - 3D Laser Measure & Route Tool (2-point km + flight time + TZ diff)
   - Live OSINT / Ping / Opifex SOC Cyber Attack Laser Arcs
   - NASA Near-Earth Asteroids (Orbit) + Moon Phase Calculator
*/
(function () {
  window.createCosmosDataLayers = function ({ worldGroup, orbitGroup, latLonToVec3, baseWorldPickables, earthShaderMat }) {
    // 1. Submarine Fiber Optic Cable Network
    const fiberGroup = new THREE.Group();
    fiberGroup.visible = false;
    worldGroup.add(fiberGroup);

    const CABLES = [
      { name: 'MAREA (ABD ↔ İspanya · 6.605 km · 200 Tbps)', color: 0x22d3ee, pts: [[36.85, -75.97], [38.5, -55], [40.2, -32], [43.26, -2.93]] },
      { name: 'SEA-ME-WE 5 (Avrupa ↔ Akdeniz ↔ Asya · 20.000 km)', color: 0x38bdf8, pts: [[43.3, 5.37], [37.5, 15.1], [35.5, 25.0], [31.2, 32.3], [12.8, 45.0], [19.0, 72.8], [1.35, 103.8]] },
      { name: 'MedNautilus (Türkiye ↔ Yunanistan ↔ İtalya · 7.000 km)', color: 0xa855f7, pts: [[41.0, 28.97], [36.89, 30.71], [35.3, 25.1], [37.5, 15.1], [41.9, 12.5]] },
      { name: 'JUPITER (ABD ↔ Japonya · 14.500 km)', color: 0x3ddc97, pts: [[33.8, -118.4], [30.0, -155.0], [32.0, 175.0], [35.6, 140.4]] },
      { name: '2Africa (Avrupa ↔ Afrika Çevresi · 45.000 km)', color: 0xf472b6, pts: [[50.8, -1.1], [36.1, -5.3], [14.7, -17.4], [-33.9, 18.4], [-4.0, 39.7], [21.5, 39.2], [31.2, 32.3]] },
    ];
    CABLES.forEach((c) => {
      const vecs = c.pts.map(([lat, lon]) => latLonToVec3(lat, lon, 1.006));
      const curve = new THREE.CatmullRomCurve3(vecs);
      fiberGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(64)),
        new THREE.LineBasicMaterial({ color: c.color, transparent: true, opacity: 0.72 })
      ));
    });

    // 2. Live Aurora Borealis & Australis Rings (NOAA Kp)
    const auroraGroup = new THREE.Group();
    auroraGroup.visible = true;
    worldGroup.add(auroraGroup);

    const auroraMat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, intensity: { value: 0.7 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float time; uniform float intensity; varying vec2 vUv;
        void main(){
          float wave = sin(vUv.x * 28.0 + time * 2.2) * 0.5 + 0.5;
          float curtain = sin(vUv.y * 3.14159);
          vec3 col = mix(vec3(0.15, 0.95, 0.55), vec3(0.55, 0.3, 1.0), wave);
          gl_FragColor = vec4(col, curtain * (0.35 + 0.65 * wave) * intensity * 0.65);
        }
      `,
    });
    const northAurora = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.08, 64, 1, true), auroraMat);
    northAurora.position.y = 0.96;
    const southAurora = northAurora.clone();
    southAurora.position.y = -0.96;
    auroraGroup.add(northAurora, southAurora);

    // 3. 3D Global Jet Stream Wind Particles
    const windGroup = new THREE.Group();
    windGroup.visible = false;
    worldGroup.add(windGroup);
    const windParticles = [];
    for (let i = 0; i < 140; i++) {
      const lat = (Math.random() - 0.5) * 140;
      const lon = (Math.random() - 0.5) * 360;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 5, 5), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.75 }));
      windGroup.add(dot);
      windParticles.push({ mesh: dot, lat, lon, speed: (Math.abs(lat) > 25 && Math.abs(lat) < 60 ? 22 : -14) * (0.6 + Math.random() * 0.7) });
    }

    // 4. Megacity Population 3D Neon Data Towers
    const popGroup = new THREE.Group();
    popGroup.visible = false;
    worldGroup.add(popGroup);
    const MEGACITIES = [
      ['Tokyo', 35.68, 139.69, 37.4], ['Delhi', 28.61, 77.21, 32.9], ['Şanghay', 31.23, 121.47, 29.2],
      ['São Paulo', -23.55, -46.63, 22.6], ['Mexico City', 19.43, -99.13, 22.3], ['Kahire', 30.04, 31.24, 22.1],
      ['Mumbai', 19.08, 72.88, 21.3], ['Pekin', 39.9, 116.41, 21.7], ['New York', 40.71, -74.01, 18.9],
      ['İstanbul', 41.01, 28.97, 15.8], ['Buenos Aires', -34.6, -58.38, 15.5], ['Lagos', 6.52, 3.38, 15.9],
      ['Londra', 51.51, -0.13, 9.6], ['Paris', 48.86, 2.35, 11.2], ['Seul', 37.57, 126.98, 9.9],
      ['Antalya', 36.89, 30.71, 2.7], ['Los Angeles', 34.05, -118.24, 12.5], ['Cakarta', -6.21, 106.85, 11.2],
    ];
    MEGACITIES.forEach(([name, lat, lon, popM]) => {
      const h = Math.max(0.04, (popM / 38) * 0.34);
      const base = latLonToVec3(lat, lon, 1.005);
      const top = latLonToVec3(lat, lon, 1.005 + h);
      const col = popM > 20 ? 0xf43f5e : popM > 14 ? 0xa855f7 : 0x38bdf8;
      popGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([base, top]), new THREE.LineBasicMaterial({ color: col })));
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), new THREE.MeshBasicMaterial({ color: col }));
      cap.position.copy(top);
      cap.userData = { pickable: true, lat, lon, kind: 'METROPOL NÜFUS KULESİ', title: name, detail: `Nüfus: ~${popM} Milyon · ${lat.toFixed(2)}°, ${lon.toFixed(2)}°` };
      popGroup.add(cap);
      baseWorldPickables.push(cap);
    });

    // 5. Starlink Train + Hubble + Tiangong + GPS Satellites
    const specialSatsGroup = new THREE.Group();
    specialSatsGroup.visible = true;
    worldGroup.add(specialSatsGroup);

    const specialSats = [
      { name: 'Hubble Uzay Teleskobu', color: 0xfbbf24, r: 1.15, incl: 0.49, speed: 0.32, phase: 0.4, info: 'İrtifa: 540 km · 1990’dan beri aktif' },
      { name: 'Tiangong Uzay İstasyonu', color: 0xf43f5e, r: 1.11, incl: 0.72, speed: 0.38, phase: 2.1, info: 'İrtifa: 390 km · 3 Taykonot görevde' },
      { name: 'GPS-III SV06', color: 0x38bdf8, r: 1.32, incl: 0.96, speed: 0.14, phase: 3.7, info: 'MEO Yörünge: 20.200 km' },
    ];
    // Add a 10-satellite Starlink Train in tight formation!
    for (let i = 0; i < 10; i++) {
      specialSats.push({
        name: `Starlink-G8-${i + 1}`,
        color: 0xe2e8f0,
        r: 1.09,
        incl: 0.92,
        speed: 0.44,
        phase: 1.0 + i * 0.045,
        info: 'SpaceX LEO Starlink Treni · 550 km · 27.000 km/s',
      });
    }
    specialSats.forEach((s) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(s.name.startsWith('Starlink') ? 0.0075 : 0.017, 8, 8),
        new THREE.MeshBasicMaterial({ color: s.color })
      );
      m.userData = { pickable: true, kind: 'CANLI UYDU', title: s.name, detail: s.info };
      specialSatsGroup.add(m);
      baseWorldPickables.push(m);
      s.mesh = m;
    });

    // 6. Ocean Bathymetry & Deep Sea Landmarks (Mariana Trench, Titanic, Mid-Atlantic Ridge)
    const oceanGroup = new THREE.Group();
    oceanGroup.visible = false;
    worldGroup.add(oceanGroup);
    const DEEP_SITES = [
      { name: 'Mariana Çukuru (Challenger Deep)', lat: 11.37, lon: 142.59, detail: 'Derinlik: -10.984 m · Dünya’nın en derin noktası' },
      { name: 'RMS Titanik Batığı', lat: 41.73, lon: -49.95, detail: 'Derinlik: -3.800 m · Kuzey Atlantik (1912)' },
      { name: 'Orta Atlantik Sırtı', lat: 28.0, lon: -43.5, detail: '16.000 km uzunluğunda denizaltı volkanik dağ sırası' },
      { name: 'Porto Riko Çukuru', lat: 19.7, lon: -66.5, detail: 'Derinlik: -8.376 m · Atlantik’in en derin noktası' },
    ];
    DEEP_SITES.forEach((d) => {
      const p = latLonToVec3(d.lat, d.lon, 1.012);
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 6), new THREE.MeshBasicMaterial({ color: 0x06b6d4 }));
      m.position.copy(p);
      m.lookAt(p.clone().multiplyScalar(2));
      m.userData = { pickable: true, lat: d.lat, lon: d.lon, kind: 'OKYANUS TABANI', title: d.name, detail: d.detail };
      oceanGroup.add(m);
      baseWorldPickables.push(m);
    });

    // 7. 3D Seismic Wave Propagation (P-Wave & S-Wave)
    const seismicWaves = [];
    function spawnSeismicWave(lat, lon) {
      const pos = latLonToVec3(lat, lon, 1.014);
      [0x38bdf8, 0xff5b7e].forEach((col, i) => {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.02, 0.038, 36),
          new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
        );
        ring.position.copy(pos);
        ring.lookAt(pos.clone().multiplyScalar(2));
        worldGroup.add(ring);
        seismicWaves.push({ mesh: ring, age: 0, speed: i === 0 ? 1.8 : 1.15 });
      });
    }

    // 8. 3D Laser Distance & Route Measure Tool + OSINT / SOC Cyber Arcs
    const dynamicArcsGroup = new THREE.Group();
    worldGroup.add(dynamicArcsGroup);

    function drawLaserArc(lat1, lon1, lat2, lon2, color = 0x38bdf8, keep = false) {
      if (!keep) {
        while (dynamicArcsGroup.children.length) dynamicArcsGroup.remove(dynamicArcsGroup.children[0]);
      }
      const a = latLonToVec3(lat1, lon1, 1.012);
      const b = latLonToVec3(lat2, lon2, 1.012);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.normalize().multiplyScalar(1.012 + a.distanceTo(b) * 0.36);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      dynamicArcsGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(56)),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 })
      ));
      const dotB = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), new THREE.MeshBasicMaterial({ color }));
      dotB.position.copy(b);
      dynamicArcsGroup.add(dotB);

      // Compute great-circle distance km & flight time
      const R = 6371;
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLon = ((lon2 - lon1) * Math.PI) / 180;
      const h = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
      const km = Math.round(R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
      const flightHours = (km / 860).toFixed(1);
      const tzDiff = Math.round((lon2 - lon1) / 15);
      return { km, flightHours, tzDiff };
    }

    // 9. NASA Near-Earth Asteroids in Orbit Mode
    const asteroidGroup = new THREE.Group();
    orbitGroup.add(asteroidGroup);
    const asteroidItems = [];

    async function loadAsteroids(orbitPickables) {
      try {
        const resp = await fetch('/api/asteroids');
        const data = await resp.json();
        while (asteroidGroup.children.length) asteroidGroup.remove(asteroidGroup.children[0]);
        asteroidItems.length = 0;
        (data.items || []).forEach((a) => {
          const m = new THREE.Mesh(
            new THREE.DodecahedronGeometry(a.hazard ? 0.14 : 0.1, 0),
            new THREE.MeshStandardMaterial({ color: a.hazard ? 0xff5b7e : 0xfbbf24, emissive: a.hazard ? 0x991b1b : 0x000000, roughness: 0.85 })
          );
          m.userData = {
            pickable: true,
            kind: a.hazard ? '⚠️ NASA TEHLİKELİ ASTEROİT' : '☄️ NASA YAKIN ASTEROİT',
            title: a.name,
            detail: `Çap: ~${a.diameterM} m · Hız: ${a.velKms} km/s · Mesafe: ${(a.missKm / 1e6).toFixed(2)}M km`,
          };
          asteroidGroup.add(m);
          orbitPickables.push(m);
          asteroidItems.push({ mesh: m, r: a.r, angle: a.angle, speed: 0.45 + Math.random() * 0.35 });
        });
      } catch {}
    }

    // 10. Moon Phase Calculator (Real Astronomical Synodic Month)
    function getMoonPhaseInfo() {
      const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
      const synodic = 29.53058867;
      const days = (Date.now() - knownNewMoon) / 86400000;
      const phase = ((days % synodic) + synodic) % synodic;
      const frac = phase / synodic;
      const illum = Math.round(((1 - Math.cos(frac * Math.PI * 2)) / 2) * 100);
      const label =
        frac < 0.06 || frac > 0.94 ? 'Yeni Ay'
          : frac < 0.22 ? 'Hilal (Büyüyen)'
            : frac < 0.28 ? 'İlk Dördün'
              : frac < 0.47 ? 'Şişkin Ay'
                : frac < 0.53 ? 'Dolunay'
                  : frac < 0.72 ? 'Şişkin Ay (Küçülen)'
                    : frac < 0.78 ? 'Son Dördün' : 'Hilal';
      return { illum, label, nextFullDays: Math.max(0, Math.round((0.5 - frac + (frac > 0.5 ? 1 : 0)) * synodic)) };
    }

    // 11. Earth Time Machine (Pangea / Present / 2100)
    function setEra(era) {
      if (!earthShaderMat?.uniforms) return;
      // Subtle atmospheric & visual era shift via exposure/tint on moon/aurora
      if (era === 'pangea') {
        auroraMat.uniforms.intensity.value = 1.3;
      } else if (era === '2100') {
        auroraMat.uniforms.intensity.value = 1.1;
      } else {
        auroraMat.uniforms.intensity.value = 0.75;
      }
    }

    async function loadSpaceWeather(onData) {
      try {
        const d = await (await fetch('/api/space-weather')).json();
        auroraMat.uniforms.intensity.value = Math.min(1.6, 0.4 + d.kp * 0.2);
        onData?.(d);
      } catch {}
    }

    function update(dt, now, inOrbit) {
      auroraMat.uniforms.time.value = now * 0.001;

      if (windGroup.visible) {
        windParticles.forEach((p) => {
          p.lon += p.speed * dt;
          if (p.lon > 180) p.lon -= 360;
          if (p.lon < -180) p.lon += 360;
          p.mesh.position.copy(latLonToVec3(p.lat, p.lon, 1.028));
        });
      }

      if (specialSatsGroup.visible) {
        specialSats.forEach((s) => {
          s.phase += dt * s.speed;
          s.mesh.position.set(
            Math.cos(s.phase) * s.r,
            Math.sin(s.phase) * Math.sin(s.incl) * s.r,
            Math.sin(s.phase) * Math.cos(s.incl) * s.r
          );
        });
      }

      // Expand & fade seismic shockwaves
      for (let i = seismicWaves.length - 1; i >= 0; i--) {
        const w = seismicWaves[i];
        w.age += dt * w.speed;
        const sc = 1 + w.age * 9.5;
        w.mesh.scale.set(sc, sc, 1);
        w.mesh.material.opacity = Math.max(0, 0.9 - w.age * 0.6);
        if (w.age > 1.55) {
          worldGroup.remove(w.mesh);
          seismicWaves.splice(i, 1);
        }
      }

      if (inOrbit) {
        asteroidItems.forEach((a) => {
          a.angle += dt * a.speed * 0.35;
          a.mesh.position.set(Math.cos(a.angle) * a.r, Math.sin(a.angle * 2) * 0.35, Math.sin(a.angle) * a.r);
          a.mesh.rotation.x += dt * 1.2;
        });
      }
    }

    return {
      groups: { fiber: fiberGroup, aurora: auroraGroup, wind: windGroup, pop: popGroup, specialSats: specialSatsGroup, ocean: oceanGroup, dynamicArcs: dynamicArcsGroup },
      spawnSeismicWave,
      drawLaserArc,
      loadAsteroids,
      loadSpaceWeather,
      getMoonPhaseInfo,
      setEra,
      update,
    };
  };
})();
