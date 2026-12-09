/* Opifex Mirror v3 — True DUAL-HAND Jarvis Engine (maxNumHands: 2) + iPhone 15 Pro WebRTC + Air-Cursor Selection */
(function () {
  const imgEl = document.getElementById('mirror-img');
  const videoEl = document.getElementById('mirror-video');
  const canvasEl = document.getElementById('mirror-canvas');
  const ctx = canvasEl.getContext('2d');
  const pipEmpty = document.getElementById('pip-empty');
  const phoneDot = document.getElementById('phone-dot');
  const phoneBtnLabel = document.getElementById('phone-btn-label');
  const mirrorDot = document.getElementById('mirror-dot');
  const gestureBadge = document.getElementById('gesture-badge');
  const handsChip = document.getElementById('hands-chip');
  const toggleMirrorBtn = document.getElementById('btn-toggle-mirror');

  const airCursor = document.getElementById('air-cursor');
  const cursorDwellRing = document.getElementById('cursor-dwell-ring');
  const cursorTag = document.getElementById('cursor-tag');

  const qrModal = document.getElementById('qr-modal');
  const qrWrap = document.getElementById('qr-canvas-wrap');
  const camUrlText = document.getElementById('cam-url-text');

  let es = null;
  let sourceKind = null; // 'mjpeg' | 'webcam'
  let mirrorEnabled = true;
  let hands = null;
  let processingFrame = false;
  let camUrl = '';

  // Single & Dual-Hand Tracking State
  let prevPalm = null;
  let prevTwoFingerY = null;
  let prevTwoFingerSpread = null;
  let prevShakaX = null;
  let prevDualDist = null;
  let lastModeSwitch = 0;
  let lastPresetSwitch = 0;
  let lastResetTime = 0;
  let lastSnapTime = 0;
  let cursorX = window.innerWidth / 2;
  let cursorY = window.innerHeight / 2;
  let dwellKey = null;
  let dwellStart = 0;
  let lastSelectTime = 0;

  const RING_CIRCUMFERENCE = 144.5;
  const DWELL_MS = 700;

  const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17],
  ];

  function setBadge(label, active = true) {
    gestureBadge.textContent = label;
    mirrorDot.classList.toggle('online', active);
  }

  function hideAirCursor() {
    airCursor.classList.add('hidden');
    airCursor.classList.remove('hovering');
    cursorTag.textContent = '';
    cursorDwellRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    dwellKey = null;
  }

  async function sendSignal(payload) {
    await fetch('/api/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, from: 'pc', to: 'phone' }),
    });
  }

  async function loadServerInfo() {
    try {
      const resp = await fetch('/api/info');
      const info = await resp.json();
      camUrl = info.camUrl;
      camUrlText.textContent = camUrl;
      qrWrap.innerHTML = '';
      if (window.QRCode) {
        new QRCode(qrWrap, {
          text: camUrl,
          width: 170,
          height: 170,
          colorDark: '#07070c',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.M,
        });
      }
    } catch {}
  }

  function attachMjpegStream() {
    sourceKind = 'mjpeg';
    videoEl.srcObject = null;
    videoEl.classList.add('hidden');
    imgEl.src = `/api/mjpeg?t=${Date.now()}`;
    imgEl.classList.remove('hidden');
    pipEmpty.classList.add('hidden');
    phoneDot.classList.add('online');
    phoneBtnLabel.textContent = 'iPhone 15 Pro (Canlı)';
    qrModal.classList.add('hidden');
    setBadge('EL ARANIYOR', true);
    initHands();
  }

  function attachWebcamStream(stream, sourceLabel) {
    sourceKind = 'webcam';
    imgEl.src = '';
    imgEl.classList.add('hidden');
    videoEl.srcObject = stream;
    videoEl.classList.remove('hidden');
    videoEl.play().catch(() => {});
    pipEmpty.classList.add('hidden');
    phoneDot.classList.add('online');
    phoneBtnLabel.textContent = sourceLabel;
    qrModal.classList.add('hidden');
    setBadge('EL ARANIYOR', true);
    initHands();
  }

  function detachStream() {
    sourceKind = null;
    imgEl.src = '';
    imgEl.classList.add('hidden');
    videoEl.srcObject = null;
    videoEl.classList.add('hidden');
    pipEmpty.classList.remove('hidden');
    phoneDot.classList.remove('online');
    phoneBtnLabel.textContent = 'iPhone 15 Pro';
    handsChip.textContent = '0/2 EL';
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    hideAirCursor();
    setBadge('BEKLİYOR', false);
  }

  function setupSignaling() {
    es = new EventSource('/api/events?role=pc');
    es.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'stream-live' && msg.online) {
        if (sourceKind !== 'mjpeg') attachMjpegStream();
      } else if (msg.type === 'phone-stopped') {
        if (sourceKind === 'mjpeg') detachStream();
      }
    };
  }

  function initHands() {
    if (hands || !window.Hands) return;
    hands = new window.Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });
    hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.62,
      minTrackingConfidence: 0.58,
    });
    hands.onResults(onHandResults);
  }

  function dist2D(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function fingerState(lm) {
    const thumbUp = lm[4].y < lm[3].y && lm[4].y < lm[5].y;
    const indexUp = lm[8].y < lm[6].y;
    const middleUp = lm[12].y < lm[10].y;
    const ringUp = lm[16].y < lm[14].y;
    const pinkyUp = lm[20].y < lm[18].y;
    const extendedCount = [indexUp, middleUp, ringUp, pinkyUp].filter(Boolean).length;
    const pinchDist = dist2D(lm[4], lm[8]);
    const twoFingerSpread = dist2D(lm[8], lm[12]);
    const isFist = extendedCount === 0 && !thumbUp && pinchDist < 0.11;
    const isThumbsUp = thumbUp && extendedCount === 0 && lm[4].y < lm[2].y - 0.04;
    const isShaka = thumbUp && pinkyUp && !indexUp && !middleUp && !ringUp;
    return { thumbUp, indexUp, middleUp, ringUp, pinkyUp, extendedCount, pinchDist, twoFingerSpread, isFist, isThumbsUp, isShaka };
  }

  function drawDualSkeletons(allLandmarks) {
    const w = canvasEl.width;
    const h = canvasEl.height;
    ctx.clearRect(0, 0, w, h);

    // Draw glowing energy tether between BOTH palms when 2 hands detected!
    if (allLandmarks.length === 2) {
      const p1 = allLandmarks[0][9];
      const p2 = allLandmarks[1][9];
      const grad = ctx.createLinearGradient(p1.x * w, p1.y * h, p2.x * w, p2.y * h);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.9)');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(1, 'rgba(167, 139, 250, 0.9)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(p1.x * w, p1.y * h);
      ctx.lineTo(p2.x * w, p2.y * h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    allLandmarks.forEach((lm, idx) => {
      const strokeColor = idx === 0 ? 'rgba(56, 189, 248, 0.92)' : 'rgba(167, 139, 250, 0.92)';
      const tipColor = idx === 0 ? '#38bdf8' : '#c084fc';

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2;
      for (const [i, j] of HAND_CONNECTIONS) {
        ctx.beginPath();
        ctx.moveTo(lm[i].x * w, lm[i].y * h);
        ctx.lineTo(lm[j].x * w, lm[j].y * h);
        ctx.stroke();
      }
      for (let i = 0; i < lm.length; i++) {
        const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        ctx.fillStyle = isTip ? tipColor : '#ffffff';
        ctx.beginPath();
        ctx.arc(lm[i].x * w, lm[i].y * h, isTip ? 4.2 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function handleAirPointer(lm, now) {
    const rawX = (1 - lm[8].x) * window.innerWidth;
    const rawY = lm[8].y * window.innerHeight;
    cursorX += (rawX - cursorX) * 0.34;
    cursorY += (rawY - cursorY) * 0.34;

    airCursor.classList.remove('hidden');
    airCursor.style.left = `${cursorX}px`;
    airCursor.style.top = `${cursorY}px`;

    const domEl = document.elementFromPoint(cursorX, cursorY);
    const hudBtn = domEl?.closest('button, .quake-row');
    let targetKey = null;
    let targetLabel = '';
    let onSelect = null;

    if (hudBtn && !hudBtn.closest('#mirror-pip') && !hudBtn.closest('#win-btns')) {
      targetKey = 'dom:' + (hudBtn.id || hudBtn.textContent.trim().slice(0, 24));
      targetLabel = hudBtn.textContent.trim().slice(0, 28);
      onSelect = () => hudBtn.click();
    } else {
      const hit3d = window.OPIFEX_COSMOS?.pickAt(cursorX, cursorY, false);
      if (hit3d) {
        targetKey = '3d:' + hit3d.title;
        targetLabel = hit3d.title;
        onSelect = () => window.OPIFEX_COSMOS?.pickAt(cursorX, cursorY, true);
      }
    }

    if (targetKey && onSelect) {
      airCursor.classList.add('hovering');
      cursorTag.textContent = targetLabel;
      if (dwellKey !== targetKey) {
        dwellKey = targetKey;
        dwellStart = now;
      }
      const progress = Math.min(1, (now - dwellStart) / DWELL_MS);
      cursorDwellRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));

      if (progress >= 1 && now - lastSelectTime > 850) {
        lastSelectTime = now;
        dwellStart = now + 600;
        onSelect();
        setBadge('🎯 SEÇİLDİ', true);
      }
    } else {
      airCursor.classList.remove('hovering');
      cursorTag.textContent = '';
      cursorDwellRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
      dwellKey = null;
    }
  }

  function onHandResults(results) {
    if (!mirrorEnabled) {
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
      hideAirCursor();
      return;
    }

    const lms = results.multiHandLandmarks || [];
    handsChip.textContent = `${lms.length}/2 EL`;

    if (!lms.length) {
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
      hideAirCursor();
      prevPalm = null;
      prevTwoFingerY = null;
      prevTwoFingerSpread = null;
      prevShakaX = null;
      prevDualDist = null;
      window.OPIFEX_COSMOS?.setLocked(false);
      setBadge('EL ARANIYOR', Boolean(sourceKind));
      return;
    }

    drawDualSkeletons(lms);
    const now = performance.now();

    // ==================== DUAL-HAND MODE (2 HANDS DETECTED) ====================
    if (lms.length === 2) {
      hideAirCursor();
      prevPalm = null;
      prevTwoFingerY = null;
      prevTwoFingerSpread = null;
      prevShakaX = null;

      const h1 = fingerState(lms[0]);
      const h2 = fingerState(lms[1]);
      const p1 = lms[0][9];
      const p2 = lms[1][9];
      const dualDist = dist2D(p1, p2);

      // Both Fists close together -> Reset Camera View!
      if (h1.isFist && h2.isFist && dualDist < 0.24) {
        if (now - lastResetTime > 1600) {
          lastResetTime = now;
          window.OPIFEX_COSMOS?.resetView();
        }
        setBadge('✊✊ SIFIRLANDI', true);
        prevDualDist = null;
        return;
      }

      // ==================== PALM-HOLD HOLOGRAM CRADLE MODE (HOLD EARTH IN YOUR TWO PALMS!) ====================
      if (window.OPIFEX_HUD?.isPalmHoldOn() && window.OPIFEX_COSMOS?.getMode() === 'world') {
        const midX = 1 - (p1.x + p2.x) * 0.5; // mirrored screen X
        const midY = (p1.y + p2.y) * 0.5;
        const scaleVal = Math.max(0.45, Math.min(1.65, dualDist * 2.4));
        window.OPIFEX_COSMOS?.setPalmTransform(midX, midY, scaleVal);

        // Orbit/rotate Earth naturally inside your palms as you twist or shift hands!
        const leftP = p1.x > p2.x ? p1 : p2;
        const rightP = p1.x > p2.x ? p2 : p1;
        const dz = (leftP.z || 0) - (rightP.z || 0);
        const dy = rightP.y - leftP.y;
        window.OPIFEX_COSMOS?.rotateBy(dz * 0.85, dy * 0.08);
        window.OPIFEX_AUDIO?.reactToHand(Math.min(1, dualDist * 1.5));
        setBadge('👐 AVUÇTA DÜNYA', true);
        return;
      }

      // Dual-Hand Spread/Pinch -> Super Smooth Iron Man Hologram Zoom + Horizon Tilt!
      window.OPIFEX_COSMOS?.setLocked(false);
      if (prevDualDist !== null) {
        const gain = window.OPIFEX_COSMOS?.isRealMap()
          ? 7.5
          : window.OPIFEX_COSMOS?.getMode() === 'world'
            ? 15.5
            : 68;
        const delta = (prevDualDist - dualDist) * gain;
        window.OPIFEX_COSMOS?.zoomBy(delta);
      }
      prevDualDist = dualDist;

      // Sort left/right in screen space to compute natural steering-wheel roll angle
      const leftP = p1.x > p2.x ? p1 : p2; // mirrored camera
      const rightP = p1.x > p2.x ? p2 : p1;
      const tiltAngle = Math.atan2(rightP.y - leftP.y, leftP.x - rightP.x);
      if (Math.abs(tiltAngle) > 0.08) {
        window.OPIFEX_COSMOS?.setRoll(-tiltAngle * 0.75);
      }

      setBadge('👐 2-EL ÖLÇEK & EĞİM', true);
      return;
    }

    // ==================== SINGLE-HAND MODE (1 HAND DETECTED) ====================
    prevDualDist = null;
    const lm = lms[0];
    const fs = fingerState(lm);
    const palm = lm[9];

    // 1. Thumbs Up -> Instant PNG Snapshot!
    if (fs.isThumbsUp) {
      hideAirCursor();
      prevPalm = null; prevTwoFingerY = null; prevTwoFingerSpread = null; prevShakaX = null;
      if (now - lastSnapTime > 2200) {
        lastSnapTime = now;
        window.OPIFEX_COSMOS?.takeSnapshot();
      }
      setBadge('👍 FOTOĞRAF', true);
      return;
    }

    // 2. Shaka (Thumb + Pinky) -> Scrub Solar Day/Night Time in Mid-Air!
    if (fs.isShaka) {
      hideAirCursor();
      prevPalm = null; prevTwoFingerY = null; prevTwoFingerSpread = null;
      if (prevShakaX !== null) {
        const dx = palm.x - prevShakaX;
        window.OPIFEX_COSMOS?.shiftSolarTime(-dx * 28);
      }
      prevShakaX = palm.x;
      setBadge('🤙 GÜNEŞ SAATİ', true);
      return;
    }
    prevShakaX = null;

    // 3. Fist -> Lock
    if (fs.isFist) {
      hideAirCursor();
      window.OPIFEX_COSMOS?.setLocked(true);
      setBadge('✊ KİLİTLİ', true);
      prevPalm = null; prevTwoFingerY = null; prevTwoFingerSpread = null;
      return;
    }
    window.OPIFEX_COSMOS?.setLocked(false);

    // 4. 3 Fingers (Index + Middle + Ring) -> Toggle WORLD / ORBIT
    if (fs.indexUp && fs.middleUp && fs.ringUp && !fs.pinkyUp) {
      hideAirCursor();
      if (now - lastModeSwitch > 1500) {
        lastModeSwitch = now;
        window.OPIFEX_COSMOS?.toggleMode();
      }
      setBadge('🤟 UZAY / DÜNYA', true);
      prevPalm = null; prevTwoFingerY = null; prevTwoFingerSpread = null;
      return;
    }

    // 5. 2 Fingers (Index + Middle) -> SUPER EASY ZOOM! (move 2 fingers up/down OR spread/close them!)
    if (fs.indexUp && fs.middleUp && !fs.ringUp && !fs.pinkyUp) {
      hideAirCursor();
      prevPalm = null;
      const curY = (lm[8].y + lm[12].y) * 0.5;
      const curSpread = fs.twoFingerSpread;
      if (prevTwoFingerY !== null && prevTwoFingerSpread !== null) {
        const dy = curY - prevTwoFingerY;
        const dSpread = prevTwoFingerSpread - curSpread;
        const gain = window.OPIFEX_COSMOS?.isRealMap()
          ? 7.5
          : window.OPIFEX_COSMOS?.getMode() === 'world'
            ? 9.5
            : 48;
        // Move 2 fingers UP (dy < 0) or spread apart (dSpread < 0) -> Zoom IN; DOWN or close -> Zoom OUT!
        window.OPIFEX_COSMOS?.zoomBy((dy * 0.75 + dSpread * 1.1) * gain);
      }
      prevTwoFingerY = curY;
      prevTwoFingerSpread = curSpread;
      setBadge('✌️ 2-PARMAK ZOOM', true);
      return;
    }
    prevTwoFingerY = null;
    prevTwoFingerSpread = null;

    // 6. 1 Index Finger -> Air Draw (when active) OR Jarvis Air-Cursor + Dwell Select
    if (fs.indexUp && !fs.middleUp && !fs.ringUp && !fs.pinkyUp) {
      prevPalm = null;
      if (window.OPIFEX_HUD?.isAirDrawOn()) {
        const x = (1 - lm[8].x) * window.innerWidth;
        const y = lm[8].y * window.innerHeight;
        window.OPIFEX_HUD.drawNeonStroke(x, y, false);
        setBadge('✏️ HAVADA ÇİZİM', true);
        return;
      }
      setBadge('☝️ İŞARET & SEÇ', true);
      handleAirPointer(lm, now);
      return;
    }
    window.OPIFEX_HUD?.endStroke();
    hideAirCursor();

    // 7. 4 Fingers (thumb folded) -> Cycle Camera Presets
    if (fs.extendedCount === 4 && !fs.thumbUp && dist2D(lm[4], lm[9]) < 0.12) {
      if (now - lastPresetSwitch > 1600) {
        lastPresetSwitch = now;
        window.OPIFEX_COSMOS?.cyclePreset();
      }
      setBadge('🖐️ ODAK DEĞİŞTİ', true);
      prevPalm = null;
      return;
    }

    // 8. Open Palm -> Inertial 360° Rotation (or Pan Real Satellite Map!)
    if (prevPalm) {
      const dx = palm.x - prevPalm.x;
      const dy = palm.y - prevPalm.y;
      window.OPIFEX_COSMOS?.rotateBy(-dx * 5.4, dy * 3.8);
    }
    prevPalm = { x: palm.x, y: palm.y };
    setBadge('✋ DÖNDÜRÜYOR', true);
  }

  let lastInfer = 0;
  async function mirrorLoop(now) {
    requestAnimationFrame(mirrorLoop);
    if (!mirrorEnabled || !hands || !sourceKind || processingFrame) return;
    if (now - lastInfer < 42) return;

    let srcEl = null;
    let w = 0;
    let h = 0;
    if (sourceKind === 'mjpeg' && imgEl.complete && imgEl.naturalWidth > 0) {
      srcEl = imgEl;
      w = imgEl.naturalWidth;
      h = imgEl.naturalHeight;
    } else if (sourceKind === 'webcam' && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
      srcEl = videoEl;
      w = videoEl.videoWidth;
      h = videoEl.videoHeight;
    }
    if (!srcEl) return;

    lastInfer = now;
    if (canvasEl.width !== w || canvasEl.height !== h) {
      canvasEl.width = w;
      canvasEl.height = h;
    }
    processingFrame = true;
    try { await hands.send({ image: srcEl }); } catch {}
    processingFrame = false;
  }

  // UI Wireup
  document.getElementById('btn-open-qr').addEventListener('click', () => qrModal.classList.remove('hidden'));
  document.getElementById('btn-close-qr').addEventListener('click', () => qrModal.classList.add('hidden'));
  qrModal.addEventListener('click', (e) => { if (e.target === qrModal) qrModal.classList.add('hidden'); });
  document.getElementById('btn-copy-url').addEventListener('click', async () => {
    if (!camUrl) return;
    try { await navigator.clipboard.writeText(camUrl); } catch {}
    document.getElementById('btn-copy-url').textContent = 'Kopyalandı!';
    setTimeout(() => { document.getElementById('btn-copy-url').textContent = 'Kopyala'; }, 1600);
  });

  document.getElementById('btn-remote-flip').addEventListener('click', () => sendSignal({ type: 'flip-camera' }));
  document.getElementById('btn-local-cam').addEventListener('click', async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      attachWebcamStream(s, 'PC Webcam');
    } catch {
      alert('PC kamerası bulunamadı — iPhone 15 Pro ile QR okutarak bağlanabilirsiniz.');
    }
  });

  toggleMirrorBtn.classList.add('active');
  toggleMirrorBtn.addEventListener('click', () => {
    mirrorEnabled = !mirrorEnabled;
    toggleMirrorBtn.classList.toggle('active', mirrorEnabled);
    if (!mirrorEnabled) hideAirCursor();
    setBadge(mirrorEnabled ? 'EL ARANIYOR' : 'KAPALI', mirrorEnabled && Boolean(sourceKind));
  });

  loadServerInfo();
  setupSignaling();
  requestAnimationFrame(mirrorLoop);
})();
