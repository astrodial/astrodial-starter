'use strict';

/*
 * AstroDial Starter — drawing only.
 * This file contains NO astronomy/astrology calculation: no ephemeris,
 * no house math, no aspect math. Every longitude, cusp and map line is
 * returned by the AstroDial API (https://api.astrodial.app). The only
 * arithmetic here converts an API-returned ecliptic longitude into SVG
 * pixel coordinates, and a sign + degree-in-sign pair into that longitude
 * for placement.
 *
 * Privacy: the API key is the only thing kept in localStorage. Birth data
 * lives in memory only, is never written to storage or a URL, and is sent
 * exclusively in the JSON POST body.
 */

const API_BASE = 'https://api.astrodial.app';
const KEY_STORAGE = 'astrodial_api_key';

const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const SIGN_GLYPHS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const BODY_GLYPHS = {
  Sun: '☉',
  Moon: '☽',
  Mercury: '☿',
  Venus: '♀',
  Mars: '♂',
  Jupiter: '♃',
  Saturn: '♄',
  Uranus: '♅',
  Neptune: '♆',
  Pluto: '♇',
  Chiron: '⚷',
  Lilith: '⚸',
  PartOfFortune: '⊗',
  Vertex: 'Vx',
  Ascendant: 'AC',
  Midheaven: 'MC',
};

const $ = (id) => document.getElementById(id);
const statusEl = $('status');

function setStatus(msg, isError) {
  statusEl.textContent = msg || '';
  statusEl.className = isError ? 'error' : '';
}

$('api-key').value = localStorage.getItem(KEY_STORAGE) || '';

$('btn-forget').addEventListener('click', () => {
  localStorage.removeItem(KEY_STORAGE);
  $('api-key').value = '';
  setStatus('API key removed from this browser.');
});

function birthProfile() {
  const profile = {
    birth_date: $('birth-date').value,
    city: $('city').value.trim(),
    lang: 'en',
  };
  if ($('birth-time').value) profile.birth_time = $('birth-time').value;
  return profile;
}

async function callApi(path, body) {
  const key = $('api-key').value.trim();
  if (!key) throw new Error('Enter your AstroDial API key first (free key link above).');
  localStorage.setItem(KEY_STORAGE, key); // key only — never birth data
  const res = await fetch(API_BASE + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + key,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.message || data.error || res.statusText;
    throw new Error('API error ' + res.status + ': ' + detail);
  }
  return data;
}

/* ---------- longitude extraction (placement only, not calculation) ------ */

// Parses both object shapes returned in full mode ({ sign: 'Libra', deg: 12.3,
// house: 9, rx: true }) and compact strings returned in free-tier summary mode
// ("Gemini 23.91 H9", "Mercury": "Gemini 5.3 H9 Rx", asc: "Libra 12.34").
function parsePosition(entry) {
  if (!entry) return null;
  if (typeof entry === 'string') {
    const m = entry.trim().match(/^([A-Za-z]+)\s+(\d+(?:\.\d+)?)\s*(?:°)?(?:\s+H(\d+))?(?:\s+(Rx|℞))?$/i);
    if (!m) return null;
    return {
      sign: m[1],
      deg: parseFloat(m[2]),
      house: m[3] ? Number(m[3]) : null,
      rx: Boolean(m[4]),
    };
  }
  if (typeof entry === 'object') return entry;
  return null;
}

// Accepts the shapes the API returns: { sign: 'Libra', deg: 12.3 } (degree
// within sign), compact summary strings, or an absolute longitude under
// lon/longitude/deg >= 30.
function longitudeOf(entry) {
  const p = parsePosition(entry);
  if (!p) return null;
  if (typeof p.longitude === 'number') return p.longitude;
  if (typeof p.lon === 'number') return p.lon;
  if (typeof p.deg === 'number') {
    if (p.deg >= 30) return p.deg;
    const i = SIGNS.indexOf(p.sign);
    if (i >= 0) return i * 30 + p.deg;
  }
  return null;
}

function bodiesFrom(western) {
  const out = [];
  const planets = (western && western.planets) || {};
  if (Array.isArray(planets)) {
    for (const p of planets) {
      const raw = parsePosition(p);
      const lon = longitudeOf(raw);
      if (lon != null && (p.name || p.body)) out.push({ name: p.name || p.body, lon, raw });
    }
  } else {
    for (const [name, p] of Object.entries(planets)) {
      const raw = parsePosition(p);
      const lon = longitudeOf(raw);
      if (lon != null) out.push({ name, lon, raw });
    }
  }
  const extra = (western && western.extra_bodies) || {};
  for (const [name, p] of Object.entries(extra)) {
    const raw = parsePosition(p);
    const lon = longitudeOf(raw);
    if (lon != null) out.push({ name, lon, raw });
  }
  return out;
}

function angleLongitude(western, names) {
  const angles = (western && western.angles) || {};
  for (const n of names) {
    const lon = longitudeOf(angles[n]) ?? longitudeOf(western && western[n]);
    if (lon != null) return lon;
  }
  const cusps = (western && western.house_cusps) || [];
  if (names.includes('ascendant') && cusps.length) return longitudeOf(cusps[0]);
  return null;
}

/* ------------------------------- chart wheel ----------------------------- */

function drawWheel(western) {
  const bodies = bodiesFrom(western);
  if (!bodies.length) throw new Error('API response contained no planet positions to draw.');
  const asc = angleLongitude(western, ['ascendant', 'Ascendant', 'asc']);
  const mc = angleLongitude(western, ['midheaven', 'Midheaven', 'mc']);
  const cusps = ((western && western.house_cusps) || [])
    .map((c) => ({ house: c.house, lon: longitudeOf(c) }))
    .filter((c) => c.lon != null);
  const size = 560, c = size / 2;
  const rOuter = 260, rSign = 228, rBody = 188, rInner = 120;
  // Ascendant on the left horizon; longitudes increase counter-clockwise.
  const origin = asc != null ? asc : 0;
  const pt = (lon, r) => {
    const a = ((180 - (lon - origin)) * Math.PI) / 180;
    return [c + r * Math.cos(a), c - r * Math.sin(a)];
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, '');

  let svg = `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Natal chart wheel">`;
  svg += `<circle cx="${c}" cy="${c}" r="${rOuter}" fill="none" stroke="currentColor"/>`;
  svg += `<circle cx="${c}" cy="${c}" r="${rSign}" fill="none" stroke="currentColor" opacity=".5"/>`;
  svg += `<circle cx="${c}" cy="${c}" r="${rInner}" fill="none" stroke="currentColor" opacity=".5"/>`;

  for (let i = 0; i < 12; i++) {
    const [x1, y1] = pt(i * 30, rSign);
    const [x2, y2] = pt(i * 30, rOuter);
    const [gx, gy] = pt(i * 30 + 15, (rSign + rOuter) / 2);
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" opacity=".5"/>`;
    svg += `<text x="${gx}" y="${gy}" text-anchor="middle" dominant-baseline="middle" font-size="20">${SIGN_GLYPHS[i]}</text>`;
  }

  for (const cusp of cusps) {
    const [x1, y1] = pt(cusp.lon, rInner);
    const [x2, y2] = pt(cusp.lon, rSign);
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" opacity=".35"/>`;
  }

  if (asc != null) {
    const [x, y] = pt(asc, rOuter + 2);
    svg += `<text x="${x - 14}" y="${y}" font-size="13" font-weight="bold">AC</text>`;
  }
  if (mc != null) {
    const [x, y] = pt(mc, rOuter + 2);
    svg += `<text x="${x}" y="${y - 6}" text-anchor="middle" font-size="13" font-weight="bold">MC</text>`;
  }

  for (const b of bodies) {
    const [tx, ty] = pt(b.lon, rSign - 6);
    const [gx, gy] = pt(b.lon, rBody);
    const glyph = BODY_GLYPHS[b.name] || esc(b.name.slice(0, 2));
    svg += `<line x1="${tx}" y1="${ty}" x2="${gx}" y2="${gy}" stroke="currentColor" opacity=".4"/>`;
    svg += `<text x="${gx}" y="${gy}" text-anchor="middle" dominant-baseline="middle" font-size="20"><title>${esc(b.name)}</title>${glyph}</text>`;
  }

  svg += '</svg>';
  $('wheel').innerHTML = svg;

  const rows = bodies.map((b) => {
    const sign = b.raw.sign || SIGNS[Math.floor(((b.lon % 360) + 360) % 360 / 30)];
    const deg = typeof b.raw.deg === 'number' && b.raw.deg < 30 ? b.raw.deg : ((b.lon % 30) + 30) % 30;
    const house = b.raw.house != null ? b.raw.house : '';
    const retro = (b.raw.retrograde || b.raw.rx) ? ' ℞' : '';
    return `<tr><td>${esc(b.name)}${retro}</td><td>${esc(sign)}</td><td>${deg.toFixed(2)}°</td><td>${house}</td></tr>`;
  }).join('');

  $('planet-table').innerHTML = `<table><thead><tr><th>Body</th><th>Sign</th><th>Degree</th><th>House</th></tr></thead><tbody>${rows}</tbody></table>`;
}

$('birth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  setStatus('Calling POST /v1/natal/hybrid …');
  try {
    const data = await callApi('/v1/natal/hybrid', {
      ...birthProfile(),
      systems: ['western'],
      house_system: $('house-system').value,
    });
    drawWheel(data.western || data);
    setStatus('Chart drawn from API-returned positions.');
  } catch (err) {
    setStatus(err.message, true);
  }
});

/* --------------------------- astrocartography ---------------------------- */

let map = null;

function findGeoJson(node, depth) {
  if (!node || typeof node !== 'object' || depth > 4) return null;
  if (node.type === 'FeatureCollection' && Array.isArray(node.features)) return node;
  for (const v of Object.values(node)) {
    const found = findGeoJson(v, depth + 1);
    if (found) return found;
  }
  return null;
}

function drawMap(geojson) {
  if (!map) {
    map = new maplibregl.Map({
      container: 'map',
      style: 'https://demotiles.maplibre.org/style.json',
      center: [0, 20],
      zoom: 1.2,
    });
    map.addControl(new maplibregl.NavigationControl());
  }

  const render = () => {
    if (map.getSource('acg')) {
      map.getSource('acg').setData(geojson);
      return;
    }
    map.addSource('acg', { type: 'geojson', data: geojson });
    map.addLayer({
      id: 'acg-lines',
      type: 'line',
      source: 'acg',
      paint: {
        'line-width': 1.6,
        'line-opacity': 0.85,
        'line-color': [
          'match',
          ['coalesce', ['get', 'line_type'], ['get', 'line'], ['get', 'angle'], ''],
          'MC', '#e67e22',
          'IC', '#2980b9',
          'ASC', '#27ae60',
          'DSC', '#8e44ad',
          '#c0392b',
        ],
      },
    });
    map.on('click', 'acg-lines', (e) => {
      const p = e.features[0].properties || {};
      const label = [p.planet || p.body, p.line_type || p.line || p.angle]
        .filter(Boolean).join(' ');
      if (label) {
        new maplibregl.Popup().setLngLat(e.lngLat).setText(label).addTo(map);
      }
    });
  };

  if (map.loaded()) render();
  else map.once('load', render);
}

function drawRanking(data) {
  const ranking = data.ranking || (data.astrocartography && data.astrocartography.ranking);
  if (!Array.isArray(ranking) || !ranking.length) {
    $('ranking').innerHTML = '';
    return;
  }
  const items = ranking.slice(0, 10).map((r) => {
    const name = r.city || r.name || '';
    const score = r.score != null ? ` — score ${r.score}` : '';
    let nearLabel = r.nearest_line || r.line || '';
    if (!nearLabel && Array.isArray(r.nearest_lines) && r.nearest_lines.length) {
      const top = r.nearest_lines[0];
      if (top && typeof top === 'object') {
        nearLabel = [top.planet || top.body, top.angle || top.line_type || top.line]
          .filter(Boolean).join(' ');
      }
    }
    const near = nearLabel ? ` (${String(nearLabel).replace(/[&<>"]/g, '')})` : '';
    return `<li>${String(name).replace(/[&<>"]/g, '')}${score}${near}</li>`;
  }).join('');
  $('ranking').innerHTML = `<h3>Top ranked cities (from API)</h3><ol>${items}</ol>`;
}

$('btn-acg').addEventListener('click', async () => {
  setStatus('Calling POST /v1/astrocartography …');
  try {
    const data = await callApi('/v1/astrocartography', {
      ...birthProfile(),
      theme: $('theme').value,
      house_system: $('house-system').value,
      include_geojson: true,
      top_n: 10,
    });
    const geojson = findGeoJson(data, 0);
    if (!geojson) throw new Error('API response contained no GeoJSON FeatureCollection.');
    drawMap(geojson);
    drawRanking(data);
    setStatus(`ACG map drawn: ${geojson.features.length} API-returned line features.`);
  } catch (err) {
    setStatus(err.message, true);
  }
});
