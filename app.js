/* =========================================================
   Germany Robotics Map – main code
   Most changes don't need this file: edit the CSV files in /data instead.
   ========================================================= */

// ===== MAP SETTINGS =====
const START_CENTER = [51.1, 10.4];  // centre of Germany (latitude, longitude)
const START_ZOOM = 6;               // bigger number = more zoomed in
const START_ZOOM_PHONE = 5;         // starting zoom on small screens (phones)
const JOBS_PER_PAGE = 24;           // how many job cards show before "Show more"
const NEW_DAYS = 7;                 // a job counts as "new" for this many days

// Pin colour + letter for each type (colours come from style.css)
const TYPES = {
  University: { letter: 'U', cssVar: '--uni-color' },
  Startup:    { letter: 'S', cssVar: '--startup-color' },
  Company:    { letter: 'C', cssVar: '--company-color' },
  Research:   { letter: 'R', cssVar: '--research-color' },
  Job:        { letter: '',  cssVar: '--job-color' }
};

// ---------- small helpers ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cssColor = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const daysAgo = d => d ? (Date.now() - new Date(d)) / 864e5 : Infinity;

function parseCsv(text) {               // turns CSV text into a list of objects
  const rows = []; let row = [], f = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const clean = rows.filter(r => r.some(v => v.trim() !== ''));
  if (!clean.length) return [];
  const h = clean[0].map(x => x.trim());
  return clean.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] ?? '').trim()])));
}
async function loadCsv(file) {
  try { const r = await fetch(file, { cache: 'no-cache' }); return r.ok ? parseCsv(await r.text()) : []; }
  catch (e) { console.warn('Could not load', file, e); return []; }
}
function distanceKm(a, b) {             // straight-line distance between two points
  const R = 6371, rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ---------- app state ----------
const state = { places: [], jobs: [], roles: [], software: [], selectedRole: '', jobsShown: JOBS_PER_PAGE,
  progSort: 'country', progAsc: true };
let map, cluster, chart, tiles;
const markers = new Map(); // place -> Leaflet marker

// =========================================================
// START
// =========================================================
(async function init() {
  setupTheme();
  const [unis, companies, roles, software, jobs, meta] = await Promise.all([
    loadCsv('data/universities.csv'), loadCsv('data/companies.csv'), loadCsv('data/job_roles.csv'),
    loadCsv('data/software_ranking.csv'), loadCsv('data/jobs.csv'),
    fetch('data/last_updated.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({}))
  ]);

  state.places = [
    ...unis.map(u => ({ ...u, kind: 'University' })),
    ...companies.map(c => ({ ...c, kind: c.type }))
  ].map(p => ({ ...p, lat: Number(p.lat), lon: Number(p.lon) })).filter(p => !isNaN(p.lat) && !isNaN(p.lon));
  state.jobs = jobs;
  state.roles = roles;
  state.software = software;

  $('meta-jobs').textContent = meta.jobs_updated || 'not yet';
  $('meta-software').textContent = meta.software_updated || 'not yet';
  if (meta.jobs_updated) $('jobs-updated').textContent = `Last updated ${meta.jobs_updated}.`;

  setupMap();
  setupFilters();
  renderMarkers();
  setupProgrammes();
  renderRoleCards();
  setupChart();
  setupJobs();
})();

// =========================================================
// LIGHT / DARK MODE
// =========================================================
function setupTheme() {
  const btn = $('theme-toggle');
  const paint = () => { btn.textContent = document.documentElement.dataset.theme === 'dark' ? '☀️' : '🌙'; };
  paint();
  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    paint();
    setTiles();           // light or dark background map
    renderMarkers();      // pin colours
    drawChart();          // chart colours
  });
}

// =========================================================
// MAP
// =========================================================
function setupMap() {
  const startZoom = () => window.innerWidth < 800 ? START_ZOOM_PHONE : START_ZOOM;
  map = L.map('map', { zoomControl: true }).setView(START_CENTER, startZoom());
  setTiles();
  cluster = L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 30,          // smaller number = less grouping of nearby pins
    disableClusteringAtZoom: 10,   // from this zoom level on, every pin is shown separately
    spiderfyOnMaxZoom: true,
    iconCreateFunction: clusterIcon
  });
  map.addLayer(cluster);
  $('reset-view').addEventListener('click', () => { map.setView(START_CENTER, startZoom()); closeFilters(); });
}

// Background map: free OpenStreetMap (no account or key needed).
// It is turned grey in style.css (search for "MAP BACKGROUND TONE").
function setTiles() {
  if (tiles) return;
  tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);
}

// Group bubble: a ring split into the colours of the pins inside it
function clusterIcon(group) {
  const kids = group.getAllChildMarkers();
  const counts = {};
  kids.forEach(m => { counts[m.options.kind] = (counts[m.options.kind] || 0) + 1; });
  let start = 0; const parts = [];
  for (const [kind, n] of Object.entries(counts)) {
    const end = start + n / kids.length * 360;
    parts.push(`${cssColor((TYPES[kind] || TYPES.Company).cssVar)} ${start}deg ${end}deg`);
    start = end;
  }
  const size = kids.length < 10 ? 34 : kids.length < 50 ? 40 : 46;
  return L.divIcon({
    className: '',
    html: `<div class="cluster" style="width:${size}px;height:${size}px;background:conic-gradient(${parts.join(',')})"><span>${kids.length}</span></div>`,
    iconSize: [size, size]
  });
}

function makeIcon(kind) {
  const t = TYPES[kind] || TYPES.Company;
  const isJob = kind === 'Job';
  return L.divIcon({
    className: '',
    html: `<div class="pin ${isJob ? 'pin-job' : ''}" style="background:${cssColor(t.cssVar)}">${t.letter}</div>`,
    iconSize: isJob ? [12, 12] : [22, 22], iconAnchor: isJob ? [6, 6] : [11, 11], popupAnchor: [0, -10]
  });
}

function popupHtml(p) {
  const color = cssColor((TYPES[p.kind] || TYPES.Company).cssVar);
  let html = `<div class="popup"><span class="tag" style="background:${color}">${esc(p.kind)}</span>
    <h4>${esc(p.name)}</h4><p class="muted">📍 ${esc(p.city)}, ${esc(p.country)}</p>`;
  if (p.kind === 'University') {
    html += `<p>🎓 ${esc(p.programme)}${p.language ? ` <span class="muted">(${esc(p.language)})</span>` : ''}</p>`;
    const near = state.places.filter(o => o.kind !== 'University' && distanceKm(p, o) <= 60);
    html += `<p>🏭 ${near.length} robotics organisation${near.length === 1 ? '' : 's'} within 60 km</p>`;
  } else {
    html += `<p>⚙️ ${esc(p.focus)}</p>`;
    if (p.note) html += `<p class="muted">${esc(p.note)}</p>`;
    const unis = state.places.filter(o => o.kind === 'University')
      .map(u => ({ u, d: distanceKm(p, u) })).sort((a, b) => a.d - b.d).slice(0, 3);
    html += `<p><b>Nearest universities:</b></p><ul>${unis.map(x => `<li>${esc(x.u.name)} – ${Math.round(x.d)} km</li>`).join('')}</ul>`;
    const jobCount = state.jobs.filter(j => j.on_map === p.name).length;
    if (jobCount) html += `<p>💼 <a href="#jobs-section" onclick="showCompanyJobs('${esc(p.name).replace(/'/g, "\\'")}')">${jobCount} current job${jobCount === 1 ? '' : 's'}</a></p>`;
  }
  html += `<p><a href="${esc(p.website)}" target="_blank" rel="noopener">Visit website ↗</a></p></div>`;
  return html;
}

function jobPopupHtml(j) {
  return `<div class="popup"><span class="tag" style="background:${cssColor('--job-color')}">Job</span>
    <h4>${esc(j.title)}</h4><p class="muted">🏢 ${esc(j.employer)}<br>📍 ${esc(j.city)}</p>
    <p><a href="${esc(j.url)}" target="_blank" rel="noopener">View job ↗</a></p></div>`;
}

function currentFilters() {
  const on = new Set([...document.querySelectorAll('[data-layer]')].filter(c => c.checked).map(c => c.dataset.layer));
  return { on, country: $('country-filter').value, focus: $('focus-filter').value };
}

function renderMarkers() {
  if (!cluster) return;
  cluster.clearLayers(); markers.clear();
  const f = currentFilters();
  const counts = { University: 0, Startup: 0, Company: 0, Research: 0, Job: 0 };
  for (const p of state.places) {
    if (f.country && p.country !== f.country) continue;
    if (f.focus && p.kind !== 'University' && p.focus !== f.focus) continue;
    if (f.focus && p.kind === 'University') continue;
    counts[p.kind] = (counts[p.kind] || 0) + 1;
    if (!f.on.has(p.kind)) continue;
    const m = L.marker([p.lat, p.lon], { icon: makeIcon(p.kind), kind: p.kind }).bindPopup(() => popupHtml(p))
      .bindTooltip(p.name, { direction: 'top', offset: [0, -10] });
    markers.set(p, m); cluster.addLayer(m);
  }
  for (const j of state.jobs) {
    const lat = Number(j.lat), lon = Number(j.lon);
    if (!j.lat || isNaN(lat) || isNaN(lon)) continue;
    if (f.country && f.country !== 'Germany') continue;
    counts.Job++;
    if (!f.on.has('Job')) continue;
    cluster.addLayer(L.marker([lat, lon], { icon: makeIcon('Job'), kind: 'Job' }).bindPopup(() => jobPopupHtml(j))
      .bindTooltip(j.title, { direction: 'top', offset: [0, -6] }));
  }
  for (const k in counts) { const el = $('count-' + k); if (el) el.textContent = counts[k]; }
}

function flyTo(p) {
  if (!markers.get(p)) {               // pin hidden by a filter? show it first
    const box = document.querySelector(`[data-layer="${p.kind}"]`);
    if (box) box.checked = true;
    $('country-filter').value = ''; $('focus-filter').value = '';
    renderMarkers();
  }
  map.setView([p.lat, p.lon], 12);
  const m = markers.get(p);
  if (m) cluster.zoomToShowLayer(m, () => m.openPopup());
  closeFilters();
  document.getElementById('map-section').scrollIntoView();
}

// =========================================================
// FILTERS & SEARCH
// =========================================================
function setupFilters() {
  const fill = (sel, values) => [...new Set(values)].filter(Boolean).sort()
    .forEach(v => sel.insertAdjacentHTML('beforeend', `<option>${esc(v)}</option>`));
  fill($('country-filter'), state.places.map(p => p.country));
  fill($('focus-filter'), state.places.filter(p => p.kind !== 'University').map(p => p.focus));

  document.querySelectorAll('[data-layer]').forEach(c => c.addEventListener('change', renderMarkers));
  $('country-filter').addEventListener('change', renderMarkers);
  $('focus-filter').addEventListener('change', renderMarkers);

  $('search').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    const list = $('search-results');
    list.innerHTML = '';
    if (q.length < 2) return;
    state.places.filter(p => [p.name, p.city, p.focus, p.programme].join(' ').toLowerCase().includes(q))
      .slice(0, 8).forEach(p => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="dot" style="background:${cssColor(TYPES[p.kind].cssVar)}"></span> ${esc(p.name)} <span class="muted">· ${esc(p.city)}</span>`;
        li.addEventListener('click', () => flyTo(p));
        list.appendChild(li);
      });
    if (!list.children.length) list.innerHTML = '<li class="muted">No matches</li>';
  });

  $('filters-open').addEventListener('click', () => $('filters').classList.add('open'));
  $('filters-close').addEventListener('click', closeFilters);
}
function closeFilters() { $('filters').classList.remove('open'); }

// =========================================================
// MASTER'S PROGRAMMES TABLE
// =========================================================
function setupProgrammes() {
  const unis = state.places.filter(p => p.kind === 'University');
  const fill = (sel, values) => [...new Set(values)].filter(Boolean).sort()
    .forEach(v => sel.insertAdjacentHTML('beforeend', `<option>${esc(v)}</option>`));
  fill($('prog-country'), unis.map(u => u.country));
  fill($('prog-type'), unis.map(u => u.type));
  ['prog-search', 'prog-country', 'prog-type', 'prog-english'].forEach(id =>
    $(id).addEventListener(id === 'prog-search' ? 'input' : 'change', renderProgrammes));
  document.querySelectorAll('.prog-table th[data-sort]').forEach(th => th.addEventListener('click', () => {
    const key = th.dataset.sort;
    state.progAsc = state.progSort === key ? !state.progAsc : true;
    state.progSort = key;
    renderProgrammes();
  }));
  renderProgrammes();
}

function renderProgrammes() {
  const q = $('prog-search').value.trim().toLowerCase();
  const country = $('prog-country').value, type = $('prog-type').value, english = $('prog-english').checked;
  const key = state.progSort, dir = state.progAsc ? 1 : -1;
  const list = state.places.filter(p => p.kind === 'University' &&
      (!q || [p.name, p.programme, p.city, p.country].join(' ').toLowerCase().includes(q)) &&
      (!country || p.country === country) && (!type || p.type === type) &&
      (!english || (p.language || '').includes('English')))
    .sort((a, b) => dir * String(a[key] || '').localeCompare(String(b[key] || '')) || a.name.localeCompare(b.name));

  document.querySelectorAll('.prog-table th[data-sort]').forEach(th => {
    th.classList.toggle('sorted', th.dataset.sort === key);
    th.dataset.arrow = th.dataset.sort === key ? (state.progAsc ? '▲' : '▼') : '';
  });
  $('prog-count').textContent = `${list.length} programme${list.length === 1 ? '' : 's'}`;
  const body = $('prog-body');
  body.innerHTML = list.map((p, i) => `
    <tr>
      <td data-label="University"><a href="${esc(p.website)}" target="_blank" rel="noopener"><b>${esc(p.name)}</b></a></td>
      <td data-label="Programme">${esc(p.programme)}</td>
      <td data-label="Language"><span class="chip">${esc(p.language || '–')}</span></td>
      <td data-label="City">${esc(p.city)}</td>
      <td data-label="Country">${esc(p.country)}</td>
      <td data-label="Type" class="muted">${esc(p.type)}</td>
      <td><button class="btn btn-small" data-i="${i}">📍 Map</button></td>
    </tr>`).join('') || '<tr><td colspan="7" class="muted">No programmes match your filters.</td></tr>';
  body.querySelectorAll('button[data-i]').forEach(b => b.addEventListener('click', () => flyTo(list[b.dataset.i])));
}

// =========================================================
// MECHANICAL ENGINEERS: ROLE CARDS
// =========================================================
function renderRoleCards() {
  const box = $('role-cards');
  box.innerHTML = '';
  for (const r of state.roles) {
    const n = state.jobs.filter(j => j.role === r.role).length;
    const card = document.createElement('button');
    card.className = 'card' + (state.selectedRole === r.role ? ' active' : '');
    card.innerHTML = `<h4>${esc(r.role)}</h4><p class="muted small">${esc(r.description)}</p>
      <div class="count">${n} current job${n === 1 ? '' : 's'}</div>
      <div class="chips">${r.typical_software.split('|').map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div>`;
    card.addEventListener('click', () => {
      state.selectedRole = state.selectedRole === r.role ? '' : r.role;
      $('role-filter').value = state.selectedRole;
      renderRoleCards(); renderJobs();
      if (state.selectedRole) $('jobs-section').scrollIntoView();
    });
    box.appendChild(card);
  }
}

// =========================================================
// MECHANICAL ENGINEERS: SOFTWARE CHART
// =========================================================
function setupChart() {
  const years = [...new Set(state.software.map(s => s.year))].sort().reverse();
  const sel = $('year-select');
  years.forEach(y => sel.insertAdjacentHTML('beforeend', `<option>${esc(y)}</option>`));
  sel.addEventListener('change', drawChart);
  drawChart();
}

function drawChart() {
  const year = $('year-select').value;
  const rows = state.software.filter(s => s.year === year)
    .map(s => ({ ...s, job_ads: Number(s.job_ads) || 0 })).sort((a, b) => b.job_ads - a.job_ads);
  $('chart-empty').classList.toggle('hidden', rows.length > 0);
  document.querySelector('.chart-box').classList.toggle('hidden', rows.length === 0);
  if (!rows.length) return;

  const text = cssColor('--text'), muted = cssColor('--muted'), grid = cssColor('--border');
  const palette = { 'CAD': '--company-color', 'Simulation': '--uni-color', 'Programming & control': '--startup-color',
    'Robotics': '--research-color', 'Automation': '--job-color', 'Testing': '--uni-color', 'Business / PLM': '--muted' };
  // (chart bar colours by software category – add a line here if you add a new category)
  const colors = rows.map(r => cssColor(palette[r.category] || '--muted'));

  if (chart) chart.destroy();
  chart = new Chart($('software-chart'), {
    type: 'bar',
    data: { labels: rows.map(r => r.software), datasets: [{ label: 'Job ads', data: rows.map(r => r.job_ads), backgroundColor: colors, borderRadius: 4 }] },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => `${c.raw.toLocaleString()} job ads · ${rows[c.dataIndex].category}` } }
      },
      scales: {
        x: { ticks: { color: muted }, grid: { color: grid }, title: { display: true, text: 'Number of job ads in Germany', color: muted } },
        y: { ticks: { color: text, autoSkip: false }, grid: { display: false } }
      },
      onClick: (e, els) => {
        if (!els.length) return;
        const s = rows[els[0].index].software;
        window.open('https://www.arbeitsagentur.de/jobsuche/suche?angebotsart=1&was=' + encodeURIComponent(s), '_blank', 'noopener');
      }
    }
  });
}

// =========================================================
// JOBS LIST
// =========================================================
function setupJobs() {
  const roleNames = [...new Set(state.roles.map(r => r.role).concat(state.jobs.map(j => j.role)))].filter(Boolean);
  roleNames.forEach(r => $('role-filter').insertAdjacentHTML('beforeend', `<option>${esc(r)}</option>`));
  const reset = () => { state.jobsShown = JOBS_PER_PAGE; renderJobs(); };
  $('job-search').addEventListener('input', reset);
  $('role-filter').addEventListener('change', e => { state.selectedRole = e.target.value; renderRoleCards(); reset(); });
  $('new-only').addEventListener('change', reset);
  $('map-only').addEventListener('change', reset);
  $('more-jobs').addEventListener('click', () => { state.jobsShown += JOBS_PER_PAGE; renderJobs(); });
  renderJobs();
}

function showCompanyJobs(name) {       // used by "N current jobs" link in map popups
  $('job-search').value = name;
  $('map-only').checked = false;
  state.jobsShown = JOBS_PER_PAGE;
  renderJobs();
}
window.showCompanyJobs = showCompanyJobs;

function renderJobs() {
  const q = $('job-search').value.trim().toLowerCase();
  const role = state.selectedRole;
  const newOnly = $('new-only').checked, mapOnly = $('map-only').checked;
  const list = state.jobs.filter(j =>
    (!q || [j.title, j.employer, j.city, j.on_map].join(' ').toLowerCase().includes(q)) &&
    (!role || j.role === role) &&
    (!newOnly || daysAgo(j.first_seen) <= NEW_DAYS) &&
    (!mapOnly || j.on_map));

  $('jobs-empty').classList.toggle('hidden', state.jobs.length > 0);
  $('jobs-count').textContent = state.jobs.length ? `Showing ${Math.min(list.length, state.jobsShown)} of ${list.length} jobs` : '';
  $('job-list').innerHTML = list.slice(0, state.jobsShown).map(j => `
    <article class="job">
      <div class="badges">
        ${daysAgo(j.first_seen) <= NEW_DAYS ? '<span class="badge badge-new">NEW</span>' : ''}
        ${j.on_map ? '<span class="badge badge-map">On map</span>' : ''}
        <span class="badge">${esc(j.role)}</span>
      </div>
      <h4>${esc(j.title)}</h4>
      <div class="meta">🏢 ${esc(j.employer)}</div>
      <div class="meta">📍 ${esc(j.city)}${j.region ? ', ' + esc(j.region) : ''}${j.published ? ' · 📅 ' + esc(j.published) : ''}</div>
      <a class="apply" href="${esc(j.url)}" target="_blank" rel="noopener">View &amp; apply ↗</a>
    </article>`).join('');
  $('more-jobs').classList.toggle('hidden', list.length <= state.jobsShown);
}
