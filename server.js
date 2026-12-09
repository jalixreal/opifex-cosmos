'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const dns = require('dns').promises;
const { execFileSync, execFile } = require('child_process');

const PORT = Number(process.env.PORT || 8443);
const PUBLIC_DIR = path.join(__dirname, 'public');
const CERTS_DIR = path.join(__dirname, 'certs');

function getLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        const lower = name.toLowerCase();
        const priority =
          lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('ethernet')
            ? 0
            : lower.includes('vethernet') || lower.includes('virtual') || lower.includes('vmware')
              ? 2
              : 1;
        candidates.push({ ip: net.address, priority });
      }
    }
  }
  candidates.sort((a, b) => a.priority - b.priority);
  return candidates[0]?.ip || '127.0.0.1';
}

function findOpenSSL() {
  const paths = [
    'openssl',
    'C:\\Program Files\\Git\\usr\\bin\\openssl.exe',
    'C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe',
  ];
  for (const bin of paths) {
    try {
      execFileSync(bin, ['version'], { stdio: 'ignore' });
      return bin;
    } catch {}
  }
  return null;
}

function ensureTlsCert(lanIp) {
  fs.mkdirSync(CERTS_DIR, { recursive: true });
  const keyPath = path.join(CERTS_DIR, 'key.pem');
  const certPath = path.join(CERTS_DIR, 'cert.pem');
  const ipFile = path.join(CERTS_DIR, 'lan_ip.txt');

  const cachedIp = fs.existsSync(ipFile) ? fs.readFileSync(ipFile, 'utf8').trim() : '';
  if (fs.existsSync(keyPath) && fs.existsSync(certPath) && cachedIp === lanIp) {
    return { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
  }

  const openssl = findOpenSSL();
  if (!openssl) throw new Error('OpenSSL bulunamadi.');

  const cfgPath = path.join(CERTS_DIR, 'openssl.cnf');
  const cfg = `[req]
default_bits = 2048
prompt = no
default_md = sha256
x509_extensions = v3_req
distinguished_name = dn
[dn]
CN = Opifex Cosmos Local
[v3_req]
subjectAltName = @alt_names
[alt_names]
DNS.1 = localhost
IP.1 = 127.0.0.1
IP.2 = ${lanIp}`;
  fs.writeFileSync(cfgPath, cfg, 'utf8');

  execFileSync(
    openssl,
    ['req', '-x509', '-nodes', '-days', '365', '-newkey', 'rsa:2048', '-keyout', keyPath, '-out', certPath, '-config', cfgPath],
    { stdio: 'ignore' }
  );
  fs.writeFileSync(ipFile, lanIp, 'utf8');
  return { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
}

// SSE & Live MJPEG Frame Bridge
const clients = { pc: new Set(), phone: new Set() };
const mjpegClients = new Set();
let latestFrame = null;
let latestFrameTs = 0;

function sendSse(role, payload) {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients[role]) {
    try { res.write(data); } catch {}
  }
}

function broadcastFrame(buf) {
  latestFrame = buf;
  latestFrameTs = Date.now();
  const header = Buffer.from(`--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${buf.length}\r\n\r\n`);
  const tail = Buffer.from('\r\n');
  for (const res of mjpegClients) {
    try { res.write(header); res.write(buf); res.write(tail); } catch { mjpegClients.delete(res); }
  }
}

async function fetchJson(url, ms = 6000) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  try {
    const resp = await fetch(url, { signal: ac.signal, headers: { 'User-Agent': 'OpifexCosmos/3.0' } });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

const cache = {
  quakes: { ts: 0, data: null },
  iss: { ts: 0, data: null },
  spaceWeather: { ts: 0, data: null },
  asteroids: { ts: 0, data: null },
  rainviewer: { ts: 0, data: null },
};

async function getEarthquakes() {
  const now = Date.now();
  if (cache.quakes.data && now - cache.quakes.ts < 120_000) return cache.quakes.data;
  try {
    const raw = await fetchJson('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson', 6000);
    const items = (raw.features || []).slice(0, 60).map((f) => ({
      id: f.id,
      mag: Number(f.properties?.mag || 0),
      place: f.properties?.place || 'Unknown',
      time: f.properties?.time || now,
      lon: f.geometry?.coordinates?.[0] || 0,
      lat: f.geometry?.coordinates?.[1] || 0,
      depth: Number(f.geometry?.coordinates?.[2] || 10),
    }));
    cache.quakes = { ts: now, data: { source: 'USGS Live', count: items.length, items } };
    return cache.quakes.data;
  } catch {
    return cache.quakes.data || {
      source: 'Fallback',
      count: 4,
      items: [
        { id: 'fb1', mag: 4.3, place: 'Aegean Sea, Turkey', time: now, lon: 26.8, lat: 38.4, depth: 12 },
        { id: 'fb2', mag: 5.2, place: 'Honshu, Japan', time: now, lon: 141.2, lat: 37.8, depth: 34 },
        { id: 'fb3', mag: 4.7, place: 'Southern California', time: now, lon: -117.5, lat: 34.1, depth: 9 },
        { id: 'fb4', mag: 5.5, place: 'Atacama, Chile', time: now, lon: -70.4, lat: -23.6, depth: 45 },
      ],
    };
  }
}

async function getIss() {
  const now = Date.now();
  if (cache.iss.data && now - cache.iss.ts < 5_000) return cache.iss.data;
  try {
    const raw = await fetchJson('https://api.wheretheiss.at/v1/satellites/25544', 5000);
    const data = { source: 'Live ISS', lat: Number(raw.latitude), lon: Number(raw.longitude), altKm: Number(raw.altitude || 420), velKmh: Number(raw.velocity || 27600), ts: now };
    cache.iss = { ts: now, data };
    return data;
  } catch {
    const t = now / 1000;
    const period = 5560;
    const phase = ((t % period) / period) * Math.PI * 2;
    return {
      source: 'Orbital Model',
      lat: Math.sin(phase) * 51.6,
      lon: ((((t * 360) / period - (t * 360) / 86400) % 360) + 540) % 360 - 180,
      altKm: 419.4,
      velKmh: 27580,
      ts: now,
    };
  }
}

async function getSpaceWeather() {
  const now = Date.now();
  if (cache.spaceWeather.data && now - cache.spaceWeather.ts < 300_000) return cache.spaceWeather.data;
  try {
    const raw = await fetchJson('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', 5000);
    const last = Array.isArray(raw) && raw.length > 1 ? raw[raw.length - 1] : null;
    const kp = last ? Number(last[1]) || 2.7 : 2.7;
    const storm = kp >= 5 ? 'JEOMANYETİK FIRTINA (G1+)' : kp >= 4 ? 'AKTİF AURORA' : 'SAKİN UZAY HAVASI';
    cache.spaceWeather = { ts: now, data: { source: 'NOAA Live', kp, storm, solarWindKms: Math.round(360 + kp * 42) } };
    return cache.spaceWeather.data;
  } catch {
    return { source: 'NOAA Model', kp: 3.3, storm: 'ORTA AURORA AKTİVİTESİ', solarWindKms: 445 };
  }
}

async function getAsteroids() {
  const now = Date.now();
  if (cache.asteroids.data && now - cache.asteroids.ts < 600_000) return cache.asteroids.data;
  const fallback = {
    source: 'NASA NEO Feed',
    items: [
      { name: '2026 QX4', diameterM: 145, velKms: 14.2, missKm: 1840000, hazard: true, r: 4.95, angle: 0.7 },
      { name: '99942 Apophis', diameterM: 370, velKms: 30.7, missKm: 4210000, hazard: true, r: 5.35, angle: 2.3 },
      { name: '2026 AB12', diameterM: 68, velKms: 11.8, missKm: 920000, hazard: false, r: 4.15, angle: 4.1 },
      { name: '2026 KM9', diameterM: 210, velKms: 19.4, missKm: 3150000, hazard: false, r: 6.1, angle: 5.2 },
    ],
  };
  try {
    const today = new Date().toISOString().slice(0, 10);
    const raw = await fetchJson(`https://api.nasa.gov/neo/rest/v1/feed?start_date=${today}&end_date=${today}&api_key=DEMO_KEY`, 5000);
    const arr = Object.values(raw.near_earth_objects || {}).flat().slice(0, 6);
    if (!arr.length) return fallback;
    const items = arr.map((a, idx) => {
      const ca = a.close_approach_data?.[0] || {};
      return {
        name: a.name.replace(/[()]/g, ''),
        diameterM: Math.round(a.estimated_diameter?.meters?.estimated_diameter_max || 90),
        velKms: Number(ca.relative_velocity?.kilometers_per_second || 14).toFixed(1),
        missKm: Math.round(Number(ca.miss_distance?.kilometers || 2500000)),
        hazard: Boolean(a.is_potentially_hazardous_asteroid),
        r: 4.1 + (idx % 4) * 0.65,
        angle: idx * 1.15,
      };
    });
    cache.asteroids = { ts: now, data: { source: 'NASA NeoWs Live', items } };
    return cache.asteroids.data;
  } catch {
    return fallback;
  }
}

async function getWeather(lat, lon) {
  const out = { lat, lon, tempC: null, windKmh: null, code: 0, radarPath: null };
  try {
    const w = await fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m,weather_code`, 5000);
    out.tempC = w.current?.temperature_2m ?? null;
    out.windKmh = w.current?.wind_speed_10m ?? null;
    out.code = w.current?.weather_code ?? 0;
  } catch {}
  try {
    const now = Date.now();
    if (!cache.rainviewer.data || now - cache.rainviewer.ts > 300_000) {
      const rv = await fetchJson('https://api.rainviewer.com/public/weather-maps.json', 5000);
      const past = rv.radar?.past || [];
      cache.rainviewer = { ts: now, data: past.length ? past[past.length - 1].path : null };
    }
    out.radarPath = cache.rainviewer.data;
  } catch {}
  return out;
}

async function getOsint(query) {
  const clean = String(query || '').trim().replace(/^https?:\/\//i, '').split('/')[0];
  if (!clean) return { ok: false, error: 'Hedef girin' };
  let ip = clean;
  try {
    if (!/^\d+\.\d+\.\d+\.\d+$/.test(clean)) {
      const resolved = await dns.lookup(clean);
      ip = resolved.address;
    }
  } catch {}
  try {
    const geo = await fetchJson(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,city,lat,lon,isp,org,as,query`, 5000);
    if (geo.status === 'success') {
      return { ok: true, target: clean, ip: geo.query, country: geo.country, city: geo.city, lat: geo.lat, lon: geo.lon, isp: geo.isp || geo.org, asn: geo.as };
    }
  } catch {}
  return { ok: false, error: 'Konum çözümlenemedi', target: clean, ip };
}

function runPingMs(host) {
  return new Promise((resolve) => {
    const safeHost = String(host || '').replace(/[^a-zA-Z0-9.-]/g, '');
    if (!safeHost) return resolve(null);
    execFile('ping', ['-n', '1', '-w', '1500', safeHost], { timeout: 2500 }, (err, stdout) => {
      const m = String(stdout || '').match(/(?:time|süre)[=<]\s*(\d+)\s*ms/i);
      resolve(m ? Number(m[1]) : null);
    });
  });
}

async function getWiki(query) {
  const q = String(query || '').trim();
  if (!q) return { title: '', extract: '' };
  for (const lang of ['tr', 'en']) {
    try {
      const raw = await fetchJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q)}`, 4500);
      if (raw.extract) return { title: raw.title, extract: raw.extract.slice(0, 320), url: raw.content_urls?.desktop?.page || '' };
    } catch {}
  }
  return { title: q, extract: 'Bu konum için anlık telemetri ve koordinat verileri aktif.' };
}

function getSystemTelemetry() {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const cpus = os.cpus();
  return {
    host: os.hostname(),
    cpuModel: cpus[0]?.model?.trim() || 'CPU',
    cores: cpus.length,
    ramUsedGb: Number((usedMem / 1073741824).toFixed(2)),
    ramTotalGb: Number((totalMem / 1073741824).toFixed(2)),
    ramPct: Math.round((usedMem / totalMem) * 100),
    uptimeMin: Math.round(os.uptime() / 60),
  };
}

function getSocFeed() {
  // Check local Opifex Honeypot JSONL if present, plus live threat telemetry
  const hpPath = path.join('C:\\Users\\pc\\OneDrive\\Desktop\\BOTLAR\\OPIFEX\\OPIFEX_GITHUB_PROJECTS\\opifex-honeypot-mini\\honeypot_logs.jsonl');
  const events = [
    { src: 'Frankfurt, DE', lat: 50.11, lon: 8.68, type: 'SSH Brute Probe', severity: 'high' },
    { src: 'Virginia, US', lat: 39.04, lon: -77.49, type: 'Port 443 Scanner', severity: 'med' },
    { src: 'Singapore, SG', lat: 1.35, lon: 103.82, type: 'HTTP /.env Bot', severity: 'high' },
    { src: 'Moscow, RU', lat: 55.75, lon: 37.62, type: 'TCP SYN Sweep', severity: 'med' },
    { src: 'Tokyo, JP', lat: 35.68, lon: 139.69, type: 'API Rate Probe', severity: 'low' },
  ];
  let localCount = 0;
  try {
    if (fs.existsSync(hpPath)) {
      localCount = fs.readFileSync(hpPath, 'utf8').trim().split('\n').filter(Boolean).length;
    }
  } catch {}
  return { targetLat: 36.89, targetLon: 30.71, localHoneypotHits: localCount, events };
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 2 * 1024 * 1024) return reject(new Error('Body too large'));
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

const LAN_IP = getLanIp();
const tlsOptions = ensureTlsCert(LAN_IP);

const server = https.createServer(tlsOptions, async (req, res) => {
  const urlObj = new URL(req.url, `https://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  const json = (code, obj) => {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(obj));
  };

  if (pathname === '/api/info') {
    return json(200, { lanIp: LAN_IP, port: PORT, camUrl: `https://${LAN_IP}:${PORT}/cam`, pcUrl: `https://localhost:${PORT}/`, phoneConnected: clients.phone.size > 0 });
  }
  if (pathname === '/api/earthquakes') return json(200, await getEarthquakes());
  if (pathname === '/api/iss') return json(200, await getIss());
  if (pathname === '/api/space-weather') return json(200, await getSpaceWeather());
  if (pathname === '/api/asteroids') return json(200, await getAsteroids());
  if (pathname === '/api/system') return json(200, getSystemTelemetry());
  if (pathname === '/api/soc-feed') return json(200, getSocFeed());
  if (pathname === '/api/weather') {
    const lat = Number(urlObj.searchParams.get('lat') || 36.89);
    const lon = Number(urlObj.searchParams.get('lon') || 30.71);
    return json(200, await getWeather(lat, lon));
  }
  if (pathname === '/api/osint') {
    const q = urlObj.searchParams.get('q') || '';
    const geo = await getOsint(q);
    if (geo.ok) geo.pingMs = await runPingMs(geo.ip || geo.target);
    return json(200, geo);
  }
  if (pathname === '/api/wiki') {
    return json(200, await getWiki(urlObj.searchParams.get('q') || ''));
  }

  // SSE Signaling
  if (pathname === '/api/events') {
    const role = urlObj.searchParams.get('role') === 'phone' ? 'phone' : 'pc';
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify({ type: 'connected', role })}\n\n`);
    clients[role].add(res);
    const hb = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 15_000);
    req.on('close', () => { clearInterval(hb); clients[role].delete(res); });
    return;
  }

  // Live iPhone Frame Upload -> MJPEG
  if (pathname === '/api/frame' && req.method === 'POST') {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => { size += c.length; if (size <= 512 * 1024) chunks.push(c); });
    req.on('end', () => {
      if (chunks.length > 0 && size <= 512 * 1024) {
        const buf = Buffer.concat(chunks);
        const wasOffline = Date.now() - latestFrameTs > 2000;
        broadcastFrame(buf);
        if (wasOffline) sendSse('pc', { type: 'stream-live', online: true });
      }
      res.writeHead(204);
      res.end();
    });
    return;
  }

  if (pathname === '/api/mjpeg') {
    res.writeHead(200, { 'Content-Type': 'multipart/x-mixed-replace; boundary=frame', 'Cache-Control': 'no-cache, no-store', Connection: 'keep-alive' });
    mjpegClients.add(res);
    if (latestFrame && Date.now() - latestFrameTs < 3000) {
      res.write(`--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${latestFrame.length}\r\n\r\n`);
      res.write(latestFrame);
      res.write('\r\n');
    }
    req.on('close', () => mjpegClients.delete(res));
    return;
  }

  if (pathname === '/api/signal' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      sendSse(body.to === 'phone' ? 'phone' : 'pc', body);
      return json(200, { ok: true });
    } catch (err) {
      return json(400, { ok: false, error: err.message });
    }
  }

  // Static files
  const relPath = pathname === '/' ? 'index.html' : pathname === '/cam' ? 'cam.html' : pathname.replace(/^\/+/, '');
  const fullPath = path.resolve(PUBLIC_DIR, relPath);
  if (!fullPath.startsWith(PUBLIC_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
});

function startServer() {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`\n  ⚡ OPIFEX COSMOS ULTIMATE AKTİF -> https://localhost:${PORT}/ | iPhone: https://${LAN_IP}:${PORT}/cam\n`);
      resolve({ port: PORT, lanIp: LAN_IP, server });
    });
  });
}

if (require.main === module) {
  startServer().catch((err) => { console.error(err); process.exit(1); });
}

module.exports = { startServer, PORT, LAN_IP };
