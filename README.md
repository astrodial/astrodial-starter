# AstroDial Starter

A minimal, MIT-licensed front-end starter: an **SVG natal chart wheel** and a **MapLibre astrocartography (ACG) viewer**, powered by the [AstroDial API](https://astrodial.app?utm_source=github&utm_medium=readme&utm_campaign=v21_launch).

**This repo contains no astronomy or astrology calculation logic** — no ephemeris, no house math, no aspect math. It only draws positions, house cusps, and GeoJSON planetary lines returned by the API. That is the point: fork it, restyle it, and build your own product on top of the API instead of maintaining an ephemeris.

## Features

- **Chart wheel (SVG)** — zodiac ring, house cusps (when the API returns them), Ascendant/Midheaven markers, planet glyphs placed by API-returned ecliptic longitude, plus a body/sign/degree/house table.
- **ACG map (MapLibre GL JS)** — renders the GeoJSON `FeatureCollection` from `POST /v1/astrocartography` (MC/IC/ASC/DSC planetary lines, colored by line type, click a line for its label) and lists the API's ranked cities.
- **No build step** — plain HTML/CSS/JS. Open `index.html` or serve the folder with any static host.
- **Zero-PII by design** — your API key is the only thing stored (in `localStorage`). Birth data stays in memory, never enters a URL, and is sent only in the JSON POST body. The AstroDial API retains no birth data.

## Quick start

1. Get a free API key (1,000 calls/month, no credit card):
   <https://astrodial.app/free-key?utm_source=github&utm_medium=readme&utm_campaign=v21_launch>

   Note: on the free tier, flagship endpoints such as `/v1/astrocartography` are trial-capped (10 calls/month each); standard endpoints like `/v1/natal/hybrid` draw from the full 1,000/month quota.

2. Clone and serve:

   ```bash
   git clone https://github.com/astrodial/astrodial-starter.git
   cd astrodial-starter
   python3 -m http.server 8000
   # open http://localhost:8000
   ```

3. Paste your key (`ad_free_…`), enter a birth date/time/city, then **Draw chart wheel** or **Draw ACG map**.

## API endpoints used

Verified against the live OpenAPI spec at <https://api.astrodial.app/openapi.json> (v2.1.0):

| Action | Endpoint | Request body (essentials) |
| --- | --- | --- |
| Chart wheel | `POST https://api.astrodial.app/v1/natal/hybrid` | `birth_date`, `birth_time`, `city`, `systems: ["western"]`, `house_system`, `lang: "en"` |
| ACG map | `POST https://api.astrodial.app/v1/astrocartography` | `birth_date`, `birth_time`, `city`, `theme`, `include_geojson: true`, `top_n: 10`, `lang: "en"` |

Authentication: `Authorization: Bearer <key>` (free-tier `ad_free_*` keys call `api.astrodial.app` directly; `X-Api-Key: <key>` also works). The wheel reads `western.planets` (each `{ sign, deg, house }`), `western.house_cusps`, and `angles` from the response; the map reads the returned GeoJSON `FeatureCollection` and city ranking. Response parsing in `app.js` is defensive about field naming, so minor API additions won't break the drawing.

More about the API, pricing, and the MCP server:
[astrodial.app](https://astrodial.app?utm_source=github&utm_medium=readme&utm_campaign=v21_launch) ·
[Free API key](https://astrodial.app/free-key?utm_source=github&utm_medium=readme&utm_campaign=v21_launch)

## Dependencies

Runtime: [MapLibre GL JS](https://maplibre.org/) via CDN (BSD-3-Clause) and its public demo basemap style. No other dependencies, no build tooling.

## License

MIT — see [LICENSE](LICENSE). The AstroDial API itself is a hosted service; this starter is yours to fork, rebrand, and ship.
