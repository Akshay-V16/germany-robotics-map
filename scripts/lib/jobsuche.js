// Talks to the Bundesagentur für Arbeit job search (Germany's Federal Employment Agency).
// Public endpoint documented by the bundesAPI project: https://github.com/bundesAPI/jobsuche-api
//
// The agency changes its API from time to time, so this file tries several
// known versions / headers and remembers the first one that works.
const ROOT = 'https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc';
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const APP_UA = 'Jobsuche/2.9.2 (de.arbeitsagentur.jobboerse; build:1077; iOS 15.1.0) Alamofire/5.4.4';

// ===== Variants tried in this order (add a new one here if the API changes) =====
const VARIANTS = [
  { name: 'v6 + browser',  version: 'v6', headers: { 'X-API-Key': 'jobboerse-jobsuche', 'User-Agent': BROWSER_UA } },
  { name: 'v4 + browser',  version: 'v4', headers: { 'X-API-Key': 'jobboerse-jobsuche', 'User-Agent': BROWSER_UA } },
  { name: 'v6 + app',      version: 'v6', headers: { 'X-API-Key': 'jobboerse-jobsuche', 'User-Agent': APP_UA } },
  { name: 'v4 + app',      version: 'v4', headers: { 'X-API-Key': 'jobboerse-jobsuche', 'User-Agent': APP_UA } },
  { name: 'v6 + client id',version: 'v6', headers: { 'X-API-Key': 'jobboerse-jobsuche', 'client_id': 'jobboerse-jobsuche', 'User-Agent': BROWSER_UA } },
  { name: 'v4 + client id',version: 'v4', headers: { 'X-API-Key': 'jobboerse-jobsuche', 'client_id': 'jobboerse-jobsuche', 'User-Agent': BROWSER_UA } },
];
let working = null; // remembered after the first success

const wait = ms => new Promise(r => setTimeout(r, ms));

async function tryVariant(v, params) {
  const url = `${ROOT}/${v.version}/jobs?` + new URLSearchParams(params).toString();
  const res = await fetch(url, { headers: { Accept: 'application/json', ...v.headers } });
  return res;
}

async function search(params, { verbose = false } = {}) {
  // 1) use the variant that worked before
  if (working) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await tryVariant(working, params);
        if (res.ok) return await res.json();
        console.warn(`  ! HTTP ${res.status} (attempt ${attempt})`);
      } catch (err) { console.warn(`  ! Network error: ${err.message} (attempt ${attempt})`); }
      await wait(2000 * attempt);
    }
    throw new Error('Job search stopped working. Run  npm run test-api  and send the output for help.');
  }
  // 2) first call: find a variant that works
  for (const v of VARIANTS) {
    try {
      const res = await tryVariant(v, params);
      if (verbose || !res.ok) console.log(`  trying ${v.name.padEnd(15)} → HTTP ${res.status}`);
      if (res.ok) { working = v; console.log(`  ✓ using ${v.name}`); return await res.json(); }
    } catch (err) { console.log(`  trying ${v.name.padEnd(15)} → network error: ${err.message}`); }
    await wait(500);
  }
  throw new Error('No API version worked. Run  npm run test-api  and send the output for help.');
}

// Looks anywhere inside a location object for latitude/longitude numbers.
function findCoords(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 4) return null;
  const lat = obj.lat ?? obj.latitude ?? obj.breite ?? obj.breitengrad;
  const lon = obj.lon ?? obj.lng ?? obj.longitude ?? obj.laenge ?? obj.laengengrad;
  if (lat != null && lon != null && !isNaN(lat) && !isNaN(lon)) return { lat: Number(lat), lon: Number(lon) };
  for (const v of Object.values(obj)) { const hit = findCoords(v, depth + 1); if (hit) return hit; }
  return null;
}

// The API has changed field names over time, so read them carefully.
function readJob(j) {
  const ref = j.refnr || j.referenznummer || j.hashId || '';
  const place = j.arbeitsort || (Array.isArray(j.arbeitsorte) ? j.arbeitsorte[0] : null) || j.stellenlokationen?.[0]?.adresse || {};
  const coords = findCoords(j.stellenlokationen?.[0]) || findCoords(place) || {};
  return {
    ref,
    title: j.titel || j.stellenangebotsTitel || j.beruf || '',
    employer: j.arbeitgeber || j.firma || j.arbeitgeberName || '',
    city: place.ort || place.stadt || '',
    region: place.region || place.bundesland || '',
    lat: coords.lat ?? coords.breite ?? '',
    lon: coords.lon ?? coords.laenge ?? '',
    published: String(j.aktuelleVeroeffentlichungsdatum || j.veroeffentlichungsdatum || j.datumErsteVeroeffentlichung || '').slice(0, 10),
    url: ref ? `https://www.arbeitsagentur.de/jobsuche/jobdetail/${ref}` : (j.externeUrl || '')
  };
}

function totalResults(data) {
  return Number(data.maxErgebnisse ?? data.anzahlErgebnisse ?? data.totalElements ?? data.page?.totalElements ?? 0);
}

function listJobs(data) {
  return data.stellenangebote || data.ergebnisliste || data.jobs || data.content || [];
}

module.exports = { search, readJob, totalResults, listJobs, wait, VARIANTS, tryVariant };
