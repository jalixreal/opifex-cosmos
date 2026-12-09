/* Opifex Cosmos Extra 3D Universe Modes:
   - Gargantua Black Hole + Einstein Spacetime Gravity Well
   - N-Body Gravity Sandbox
   - Satellite Launch / Orbit Game
   - Side-by-Side Planet Scale Comparison
   - Antalya Night Sky 3D Constellation Dome
   - 3D Real Topographic Terrain Explorer (Taurus, Everest, Alps, Grand Canyon)
   - Detailed 3D ISS & Gold-Mirror JWST Models
   - 3D Earth Exploded Core Layers
   - Warp Speed Hyperspace Streak Effect
*/
(function () {
  window.createCosmosExtraModes = function ({ scene, texEarthDay, texMoon }) {
    const groups = {};

    // ==================== 1. GARGANTUA BLACK HOLE + SPACETIME GRAVITY WELL ====================
    const gargantuaGroup = new THREE.Group();
    gargantuaGroup.visible = false;
    scene.add(gargantuaGroup);
    groups.gargantua = gargantuaGroup;

    // Event Horizon
    const bhCore = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 64, 64),
      new THREE.MeshBasicMaterial({ color: 0x000000 })
    );
    gargantuaGroup.add(bhCore);

    // Photon Ring Glow
    const bhHalo = new THREE.Mesh(
      new THREE.SphereGeometry(1.62, 64, 64),
      new THREE.ShaderMaterial({
        vertexShader: `varying vec3 vN; void main(){ vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vN; void main(){ float i=pow(0.72-dot(vN,vec3(0.,0.,1.)),3.2); gl_FragColor=vec4(1.0,0.68,0.28,1.0)*i*2.2; }`,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      })
    );
    gargantuaGroup.add(bhHalo);

    // Swirling Accretion Disk Shader
    const diskMat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float time;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r < 0.34 || r > 1.0) discard;
          float angle = atan(p.y, p.x);
          float swirl = sin(angle * 7.0 - time * 2.6 + r * 14.0) * 0.5 + 0.5;
          float bands = sin(r * 34.0 - time * 1.8) * 0.5 + 0.5;
          float fade = smoothstep(0.34, 0.44, r) * (1.0 - smoothstep(0.72, 1.0, r));
          vec3 hot = vec3(1.0, 0.88, 0.55);
          vec3 mid = vec3(1.0, 0.45, 0.12);
          vec3 outer = vec3(0.55, 0.35, 1.0);
          vec3 col = mix(hot, mid, smoothstep(0.38, 0.68, r));
          col = mix(col, outer, smoothstep(0.68, 0.96, r));
          gl_FragColor = vec4(col * (0.65 + 0.55 * swirl * bands), fade * 0.92);
        }
      `,
    });
    const diskMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.6, 1, 1), diskMat);
    diskMesh.rotation.x = Math.PI / 2.15;
    gargantuaGroup.add(diskMesh);

    // Secondary lensed vertical arch (Interstellar gravitational lensing!)
    const lensedDisk = new THREE.Mesh(new THREE.RingGeometry(1.55, 3.3, 80), diskMat);
    gargantuaGroup.add(lensedDisk);

    // Einstein Spacetime Fabric Gravity Well Mesh
    function createSpacetimeWell(radius = 12, depth = 3.6, segs = 36) {
      const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, segs, segs);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const d = Math.hypot(x, z);
        const y = -depth / (0.65 + d * 0.55);
        pos.setY(i, y - 1.2);
      }
      geo.computeVertexNormals();
      return new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: 0x7c6cff, wireframe: true, transparent: true, opacity: 0.24 })
      );
    }
    const bhWell = createSpacetimeWell(11, 4.2, 34);
    gargantuaGroup.add(bhWell);

    // ==================== 2. N-BODY GRAVITY SANDBOX ====================
    const sandboxGroup = new THREE.Group();
    sandboxGroup.visible = false;
    scene.add(sandboxGroup);
    groups.sandbox = sandboxGroup;

    const sandboxBodies = [];
    const sandboxWell = createSpacetimeWell(12, 2.2, 28);
    sandboxGroup.add(sandboxWell);

    function spawnSandboxBody(mass, pos, vel, color, size) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(size, 24, 24),
        new THREE.MeshStandardMaterial({ color, emissive: mass > 20 ? color : 0x000000, emissiveIntensity: mass > 20 ? 0.8 : 0.15, roughness: 0.5 })
      );
      mesh.position.copy(pos);
      sandboxGroup.add(mesh);

      const trailPts = [];
      const trailGeo = new THREE.BufferGeometry();
      const trailLine = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5 }));
      sandboxGroup.add(trailLine);

      sandboxBodies.push({ mass, pos: pos.clone(), vel: vel.clone(), mesh, trailPts, trailLine });
    }

    function resetSandbox() {
      sandboxBodies.forEach((b) => {
        sandboxGroup.remove(b.mesh);
        sandboxGroup.remove(b.trailLine);
      });
      sandboxBodies.length = 0;
      spawnSandboxBody(45, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), 0xffc857, 0.75);
      spawnSandboxBody(1.5, new THREE.Vector3(3.4, 0, 0), new THREE.Vector3(0, 0, 3.6), 0x38bdf8, 0.22);
      spawnSandboxBody(2.2, new THREE.Vector3(-5.6, 0.2, 0), new THREE.Vector3(0, 0, -2.85), 0xc084fc, 0.28);
      spawnSandboxBody(1.0, new THREE.Vector3(0, -0.1, 7.6), new THREE.Vector3(-2.45, 0, 0), 0x3ddc97, 0.19);
    }
    resetSandbox();

    function addRandomSandboxPlanet() {
      const r = 2.8 + Math.random() * 6.5;
      const a = Math.random() * Math.PI * 2;
      const speed = Math.sqrt(45 / r) * (0.85 + Math.random() * 0.3);
      const colors = [0x38bdf8, 0xc084fc, 0x3ddc97, 0xff6b81, 0xffb547];
      spawnSandboxBody(
        1.2 + Math.random() * 2,
        new THREE.Vector3(Math.cos(a) * r, (Math.random() - 0.5) * 0.6, Math.sin(a) * r),
        new THREE.Vector3(-Math.sin(a) * speed, 0, Math.cos(a) * speed),
        colors[Math.floor(Math.random() * colors.length)],
        0.18 + Math.random() * 0.14
      );
    }

    // ==================== 3. SATELLITE LAUNCH ORBIT GAME ====================
    const gameGroup = new THREE.Group();
    gameGroup.visible = false;
    scene.add(gameGroup);
    groups.game = gameGroup;

    const gameEarth = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 48, 48),
      new THREE.MeshStandardMaterial({ map: texEarthDay, roughness: 0.7 })
    );
    gameGroup.add(gameEarth);

    const targetOrbitPts = [];
    for (let i = 0; i <= 96; i++) {
      const th = (i / 96) * Math.PI * 2;
      targetOrbitPts.push(new THREE.Vector3(Math.cos(th) * 2.5, 0, Math.sin(th) * 2.5));
    }
    gameGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(targetOrbitPts), new THREE.LineBasicMaterial({ color: 0x3ddc97, transparent: true, opacity: 0.55 })));

    const launchedSats = [];
    let gameScore = 0;

    function launchGameSat(speedFactor = 1.0) {
      const sat = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      const pos = new THREE.Vector3(2.45, 0, 0);
      sat.position.copy(pos);
      gameGroup.add(sat);
      const vel = new THREE.Vector3(0, 0, 2.02 * speedFactor);
      launchedSats.push({ mesh: sat, pos, vel, alive: true, loops: 0, prevAngle: 0 });
    }

    // ==================== 4. PLANET SIDE-BY-SIDE SCALE COMPARISON ====================
    const compareGroup = new THREE.Group();
    compareGroup.visible = false;
    scene.add(compareGroup);
    groups.compare = compareGroup;

    const COMPARE_DATA = {
      earth: { name: 'Dünya', km: 12742, g: '9.8 m/s²', day: '24 sa', color: 0x4da6ff, tex: texEarthDay },
      moon: { name: 'Ay', km: 3474, g: '1.6 m/s²', day: '27.3 gün', color: 0xbcbcc8, tex: texMoon },
      mars: { name: 'Mars', km: 6779, g: '3.7 m/s²', day: '24.6 sa', color: 0xd96347 },
      jupiter: { name: 'Jüpiter', km: 139820, g: '24.8 m/s²', day: '9.9 sa', color: 0xd9a47a },
      saturn: { name: 'Satürn', km: 116460, g: '10.4 m/s²', day: '10.7 sa', color: 0xe3cc98, ring: true },
      neptune: { name: 'Neptün', km: 49244, g: '11.2 m/s²', day: '16.1 sa', color: 0x5c7cfa },
    };

    let cmpMeshA = null;
    let cmpMeshB = null;
    function setComparison(keyA = 'earth', keyB = 'jupiter') {
      if (cmpMeshA) compareGroup.remove(cmpMeshA);
      if (cmpMeshB) compareGroup.remove(cmpMeshB);
      const a = COMPARE_DATA[keyA] || COMPARE_DATA.earth;
      const b = COMPARE_DATA[keyB] || COMPARE_DATA.jupiter;
      const maxKm = Math.max(a.km, b.km);
      const rA = Math.max(0.22, (a.km / maxKm) * 1.45);
      const rB = Math.max(0.22, (b.km / maxKm) * 1.45);

      cmpMeshA = new THREE.Mesh(
        new THREE.SphereGeometry(rA, 48, 48),
        new THREE.MeshStandardMaterial({ map: a.tex || null, color: a.tex ? 0xffffff : a.color, roughness: 0.68 })
      );
      cmpMeshB = new THREE.Mesh(
        new THREE.SphereGeometry(rB, 48, 48),
        new THREE.MeshStandardMaterial({ map: b.tex || null, color: b.tex ? 0xffffff : b.color, roughness: 0.68 })
      );
      if (b.ring) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(rB * 1.35, rB * 2.1, 48), new THREE.MeshBasicMaterial({ color: 0xe6d3a7, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
        ring.rotation.x = Math.PI / 2.3;
        cmpMeshB.add(ring);
      }
      cmpMeshA.position.set(-(rA + 0.55), 0, 0);
      cmpMeshB.position.set(rB + 0.55, 0, 0);
      compareGroup.add(cmpMeshA, cmpMeshB);
      return { a, b, ratio: (b.km / a.km).toFixed(2) };
    }
    setComparison('earth', 'jupiter');

    // ==================== 5. ANTALYA NIGHT SKY 3D CONSTELLATION DOME ====================
    const skyGroup = new THREE.Group();
    skyGroup.visible = false;
    scene.add(skyGroup);
    groups.sky = skyGroup;

    // Celestial Horizon Ring
    const horPts = [];
    for (let i = 0; i <= 96; i++) {
      const th = (i / 96) * Math.PI * 2;
      horPts.push(new THREE.Vector3(Math.cos(th) * 6, -1.2, Math.sin(th) * 6));
    }
    skyGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(horPts), new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })));

    const CONSTELLATIONS = [
      { name: 'Orion (Avcı)', color: 0x38bdf8, stars: [[-1.6, 2.2, -3.5], [-0.9, 2.0, -3.6], [-1.3, 1.3, -3.7], [-1.1, 1.25, -3.7], [-0.9, 1.2, -3.7], [-1.5, 0.4, -3.6], [-0.7, 0.5, -3.5]], edges: [[0,2],[1,4],[2,3],[3,4],[2,5],[4,6]] },
      { name: 'Büyük Ayı (Ursa Major)', color: 0xc084fc, stars: [[1.2, 2.8, -2.5], [1.9, 2.6, -2.4], [2.4, 2.1, -2.5], [2.7, 1.5, -2.6], [3.5, 1.4, -2.4], [3.6, 2.1, -2.3], [2.8, 2.2, -2.4]], edges: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,3]] },
      { name: 'Cassiopeia (Kraliçe)', color: 0x3ddc97, stars: [[-3.2, 2.9, 1.2], [-2.5, 2.4, 1.5], [-1.9, 2.8, 1.3], [-1.3, 2.2, 1.6], [-0.7, 2.7, 1.4]], edges: [[0,1],[1,2],[2,3],[3,4]] },
      { name: 'Kutup Yıldızı (Polaris)', color: 0xffc857, stars: [[0, 4.2, 0]], edges: [] },
    ];
    CONSTELLATIONS.forEach((c) => {
      c.stars.forEach(([x, y, z]) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), new THREE.MeshBasicMaterial({ color: c.color }));
        s.position.set(x, y, z);
        skyGroup.add(s);
      });
      c.edges.forEach(([i, j]) => {
        const a = c.stars[i], b = c.stars[j];
        skyGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]), new THREE.LineBasicMaterial({ color: c.color, transparent: true, opacity: 0.7 })));
      });
    });

    // ==================== 6. 3D REAL TOPOGRAPHIC TERRAIN EXPLORER ====================
    const terrainGroup = new THREE.Group();
    terrainGroup.visible = false;
    scene.add(terrainGroup);
    groups.terrain = terrainGroup;

    let terrainMesh = null;
    const TERRAIN_PRESETS = {
      toros: { name: 'Toros Dağları · Antalya', peak: '3.070 m', seed: 1.3, amp: 1.45, color: 0x7c6cff },
      everest: { name: 'Everest · Himalayalar', peak: '8.849 m', seed: 2.7, amp: 2.35, color: 0x38bdf8 },
      alps: { name: 'Alpler · Mont Blanc', peak: '4.808 m', seed: 4.1, amp: 1.75, color: 0x60a5fa },
      canyon: { name: 'Büyük Kanyon · ABD', peak: '-1.857 m', seed: 5.5, amp: 1.55, canyon: true, color: 0xf97316 },
    };

    function buildTerrain(key = 'toros') {
      if (terrainMesh) terrainGroup.remove(terrainMesh);
      const cfg = TERRAIN_PRESETS[key] || TERRAIN_PRESETS.toros;
      const geo = new THREE.PlaneGeometry(8, 8, 64, 64);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const col = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        let h =
          Math.sin(x * 0.9 + cfg.seed) * Math.cos(z * 0.85 + cfg.seed) * 0.55 +
          Math.sin(x * 2.1 - z * 1.7) * 0.25 +
          Math.cos(Math.hypot(x, z) * 1.2) * 0.35;
        if (cfg.canyon) h = Math.abs(Math.sin(x * 0.65)) * 1.1 - Math.exp(-z * z * 1.4) * 1.2;
        h *= cfg.amp;
        pos.setY(i, h);

        if (h > 1.1) col.setHex(0xe2e8f0);
        else if (h > 0.3) col.setHex(cfg.color);
        else col.setHex(0x1e293b);
        colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      terrainMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, flatShading: true }));
      terrainGroup.add(terrainMesh);
      return cfg;
    }
    buildTerrain('toros');

    // ==================== 7. DETAILED 3D ISS & GOLD-MIRROR JWST MODELS ====================
    const craftGroup = new THREE.Group();
    craftGroup.visible = false;
    scene.add(craftGroup);
    groups.craft = craftGroup;

    // 3D ISS Assembly (Left)
    const issModel = new THREE.Group();
    const truss = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.3 }));
    issModel.add(truss);
    const coreMod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.5, 16), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.5, roughness: 0.35 }));
    coreMod.rotation.x = Math.PI / 2;
    issModel.add(coreMod);
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x1e3a8a, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.25 });
    [-1.6, -1.1, 1.1, 1.6].forEach((x) => {
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.35, 0.03), panelMat);
      p1.position.set(x, 0.78, 0);
      const p2 = p1.clone();
      p2.position.set(x, -0.78, 0);
      issModel.add(p1, p2);
    });
    issModel.position.set(-2.2, 0.2, 0);
    craftGroup.add(issModel);

    // 3D Gold-Mirror James Webb Space Telescope (Right)
    const jwstModel = new THREE.Group();
    const shieldMat = new THREE.MeshStandardMaterial({ color: 0xd8b4fe, metalness: 0.85, roughness: 0.2, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.7, 0.02, 4), shieldMat);
      shield.position.y = -0.35 - i * 0.08;
      shield.rotation.y = Math.PI / 4;
      jwstModel.add(shield);
    }
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.25, metalness: 0.92, roughness: 0.15 });
    const hexCoords = [[0, 0], [0.28, 0], [-0.28, 0], [0.14, 0.24], [-0.14, 0.24], [0.14, -0.24], [-0.14, -0.24]];
    hexCoords.forEach(([x, y]) => {
      const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 6), goldMat);
      hex.rotation.x = Math.PI / 2;
      hex.position.set(x, y + 0.45, 0);
      jwstModel.add(hex);
    });
    jwstModel.position.set(2.2, 0.1, 0);
    craftGroup.add(jwstModel);

    // ==================== 8. 3D EARTH EXPLODED INTERIOR LAYERS ====================
    const explodedGroup = new THREE.Group();
    explodedGroup.visible = false;
    scene.add(explodedGroup);
    groups.exploded = explodedGroup;

    const innerCore = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 32), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
    const outerCore = new THREE.Mesh(new THREE.SphereGeometry(0.52, 36, 36, 0, Math.PI * 1.5), new THREE.MeshStandardMaterial({ color: 0xff7b00, emissive: 0xd9480f, emissiveIntensity: 0.55, side: THREE.DoubleSide }));
    const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.8, 42, 42, 0, Math.PI * 1.45), new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0x7f1d1d, emissiveIntensity: 0.35, side: THREE.DoubleSide }));
    const crust = new THREE.Mesh(new THREE.SphereGeometry(1.02, 56, 56, 0, Math.PI * 1.4), new THREE.MeshStandardMaterial({ map: texEarthDay, side: THREE.DoubleSide, roughness: 0.7 }));
    const exLayers = [innerCore, outerCore, mantle, crust];
    exLayers.forEach((m) => explodedGroup.add(m));

    // ==================== 9. WARP SPEED HYPERSPACE STREAKS ====================
    const warpGroup = new THREE.Group();
    warpGroup.visible = false;
    scene.add(warpGroup);
    const warpLines = [];
    for (let i = 0; i < 120; i++) {
      const angle = Math.random() * Math.PI * 2;
      const rad = 0.8 + Math.random() * 5.5;
      const z = -20 + Math.random() * 26;
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(Math.cos(angle) * rad, Math.sin(angle) * rad, z),
        new THREE.Vector3(Math.cos(angle) * rad, Math.sin(angle) * rad, z - 2.6),
      ]);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xc084fc, transparent: true, opacity: 0.85 }));
      warpGroup.add(line);
      warpLines.push(line);
    }
    let warpTimer = 0;
    function triggerWarp() {
      warpTimer = 0.55;
      warpGroup.visible = true;
      window.OPIFEX_AUDIO?.playSfx('warp');
    }

    // ==================== UPDATE LOOP FOR ACTIVE EXTRA MODE ====================
    function update(mode, dt, now, rotY, rotX, zoom, onGameScore) {
      if (warpTimer > 0) {
        warpTimer -= dt;
        warpLines.forEach((l) => {
          l.position.z += dt * 42;
          if (l.position.z > 12) l.position.z = -18;
        });
        if (warpTimer <= 0) warpGroup.visible = false;
      }

      if (mode === 'gargantua') {
        diskMat.uniforms.time.value = now * 0.001;
        gargantuaGroup.rotation.y = rotY;
        gargantuaGroup.rotation.x = rotX * 0.6;
        lensedDisk.rotation.z += dt * 0.4;
      } else if (mode === 'sandbox') {
        sandboxGroup.rotation.y = rotY * 0.5;
        sandboxGroup.rotation.x = rotX * 0.5;
        const G = 1.0;
        for (let i = 0; i < sandboxBodies.length; i++) {
          for (let j = i + 1; j < sandboxBodies.length; j++) {
            const a = sandboxBodies[i], b = sandboxBodies[j];
            const diff = new THREE.Vector3().subVectors(b.pos, a.pos);
            const distSq = Math.max(0.65, diff.lengthSq());
            const force = (G * a.mass * b.mass) / distSq;
            const dir = diff.normalize();
            a.vel.addScaledVector(dir, (force / a.mass) * dt * 0.6);
            b.vel.addScaledVector(dir, -(force / b.mass) * dt * 0.6);
          }
        }
        sandboxBodies.forEach((b) => {
          b.pos.addScaledVector(b.vel, dt * 0.6);
          b.mesh.position.copy(b.pos);
          b.trailPts.push(b.pos.clone());
          if (b.trailPts.length > 70) b.trailPts.shift();
          b.trailLine.geometry.setFromPoints(b.trailPts);
        });
      } else if (mode === 'game') {
        gameEarth.rotation.y += dt * 0.15;
        gameGroup.rotation.y = rotY * 0.4;
        gameGroup.rotation.x = Math.max(0.2, rotX * 0.6);
        launchedSats.forEach((s) => {
          if (!s.alive) return;
          const r = s.pos.length();
          if (r < 1.15 || r > 8.5) {
            s.alive = false;
            s.mesh.material.color.setHex(0xff5b7e);
            return;
          }
          const acc = s.pos.clone().normalize().multiplyScalar(-10.2 / (r * r));
          s.vel.addScaledVector(acc, dt);
          s.pos.addScaledVector(s.vel, dt);
          s.mesh.position.copy(s.pos);
          const ang = Math.atan2(s.pos.z, s.pos.x);
          if (s.prevAngle < 0 && ang >= 0) {
            s.loops++;
            gameScore += 100;
            onGameScore?.(gameScore, s.loops);
          }
          s.prevAngle = ang;
        });
      } else if (mode === 'compare') {
        compareGroup.rotation.y = rotY * 0.6;
        if (cmpMeshA) cmpMeshA.rotation.y += dt * 0.25;
        if (cmpMeshB) cmpMeshB.rotation.y += dt * 0.2;
      } else if (mode === 'sky') {
        skyGroup.rotation.y = rotY;
        skyGroup.rotation.x = rotX * 0.5;
      } else if (mode === 'terrain') {
        terrainGroup.rotation.y = rotY;
        terrainGroup.rotation.x = Math.max(-0.4, Math.min(0.6, rotX * 0.5));
      } else if (mode === 'craft') {
        craftGroup.rotation.y = rotY;
        craftGroup.rotation.x = rotX * 0.6;
        issModel.rotation.y += dt * 0.22;
        jwstModel.rotation.y -= dt * 0.2;
      } else if (mode === 'exploded') {
        explodedGroup.rotation.y = rotY;
        explodedGroup.rotation.x = rotX;
        const spread = Math.sin(now * 0.0012) * 0.14 + 0.32;
        outerCore.position.x = spread * 0.4;
        mantle.position.x = spread * 0.95;
        crust.position.x = spread * 1.55;
      }
    }

    return {
      groups,
      triggerWarp,
      resetSandbox,
      addRandomSandboxPlanet,
      launchGameSat,
      setComparison,
      buildTerrain,
      update,
    };
  };
})();
