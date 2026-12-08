// WEEKLY UPDATE: fetches new mechanical / robotics jobs in Germany.
// Run by hand with:  npm run update-jobs
// GitHub runs it automatically every Monday (see .github/workflows/update-jobs.yml).
//
// ===== SETTINGS YOU CAN CHANGE =====
const SEARCH_TERMS = [
  'Konstrukteur Maschinenbau',
  'Maschinenbauingenieur',
  'Mechanical Engineer',
  'Robotik Ingenieur',
  'Robotics Engineer',
  'Mechatronik Ingenieur',
  'Berechnungsingenieur',
  'Simulation Engineer',
  'Automatisierungsingenieur',
  'Entwicklungsingenieur Maschinenbau',
  'Ingenieur Medizintechnik',
  'Medical Robotics',
  'Surgical Robotics'
];
const DAYS_BACK = 7;        // only jobs published in the last 7 days
const PAGES_PER_TERM = 2;   // 100 jobs per page
const KEEP_DAYS = 56;       // jobs older than 8 weeks are removed from the list
// ===================================

const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('./lib/csv');
const { search, readJob, listJobs, wait } = require('./lib/jobsuche');

const DATA = path.join(__dirname, '..', 'data');
const HEADERS = ['ref', 'title', 'role', 'employer', 'city', 'region', 'lat', 'lon', 'published', 'first_seen', 'url', 'on_map'];

function guessRole(title, roles) {
  const t = title.toLowerCase();
  const hit = roles.find(r => r.keywords.split('|').some(k => k && t.includes(k.toLowerCase())));
  return hit ? hit.role : 'Other mechanical role';
}

function matchCompany(employer, companies) {
  const e = employer.toLowerCase();
  const hit = companies.find(c => {
    const first = c.name.toLowerCase().split(/[\s(]/)[0];
    return first.length > 2 && e.includes(first);
  });
  return hit ? hit.name : '';
}

(async () => {
  const today = new Date().toISOString().slice(0, 10);
  const roles = readCsv(path.join(DATA, 'job_roles.csv'));
  const companies = readCsv(path.join(DATA, 'companies.csv'));
  const existing = readCsv(path.join(DATA, 'jobs.csv'));
  const byRef = new Map(existing.map(j => [j.ref, j]));
  let added = 0;

  for (const term of SEARCH_TERMS) {
    console.log(`Searching: ${term}`);
    for (let page = 1; page <= PAGES_PER_TERM; page++) {
      const data = await search({ was: term, angebotsart: 1, veroeffentlichtseit: DAYS_BACK, size: 100, page, pav: false });
      const list = listJobs(data);
      for (const raw of list) {
        const job = readJob(raw);
        if (!job.ref || byRef.has(job.ref)) continue;
        job.role = guessRole(job.title, roles);
        job.on_map = matchCompany(job.employer, companies);
        job.first_seen = today;
        byRef.set(job.ref, job);
        added++;
      }
      if (list.length < 100) break;
      await wait(400); // be polite to the server
    }
  }

  const cutoff = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
  const jobs = [...byRef.values()]
    .filter(j => (j.first_seen || today) >= cutoff)
    .sort((a, b) => (b.published || '').localeCompare(a.published || ''));

  writeCsv(path.join(DATA, 'jobs.csv'), jobs, HEADERS);
  const metaPath = path.join(DATA, 'last_updated.json');
  const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};
  meta.jobs_updated = today;
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n');
  const withMap = jobs.filter(j => j.lat !== '' && j.lat != null).length;
  console.log(`\nDone. ${added} new jobs added, ${jobs.length} jobs in the list (${withMap} have map coordinates).`);
})().catch(err => { console.error('\nERROR:', err.message); process.exit(1); });
