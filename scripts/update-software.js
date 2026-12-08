// YEARLY UPDATE: counts how many current German job ads mention each software.
// Run by hand with:  npm run update-software
// GitHub runs it automatically on 1 January (see .github/workflows/update-software.yml).
// Running it again in the same year replaces that year's numbers.
// To add a software to the chart, add a row to data/software_list.csv.

const fs = require('fs');
const path = require('path');
const { readCsv, writeCsv } = require('./lib/csv');
const { search, totalResults, wait } = require('./lib/jobsuche');

const DATA = path.join(__dirname, '..', 'data');
const HEADERS = ['year', 'software', 'category', 'job_ads', 'date_collected'];

(async () => {
  const today = new Date().toISOString().slice(0, 10);
  const year = today.slice(0, 4);
  const list = readCsv(path.join(DATA, 'software_list.csv'));
  const results = [];

  for (const s of list) {
    const data = await search({ was: s.search_term || s.software, angebotsart: 1, size: 1, page: 1, pav: false });
    const count = totalResults(data);
    console.log(`${s.software.padEnd(20)} ${count}`);
    results.push({ year, software: s.software, category: s.category, job_ads: count, date_collected: today });
    await wait(400);
  }

  const old = readCsv(path.join(DATA, 'software_ranking.csv')).filter(r => r.year !== year);
  const all = old.concat(results).sort((a, b) => a.year.localeCompare(b.year) || b.job_ads - a.job_ads);
  writeCsv(path.join(DATA, 'software_ranking.csv'), all, HEADERS);

  const metaPath = path.join(DATA, 'last_updated.json');
  const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};
  meta.software_updated = today;
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n');
  console.log(`\nDone. Saved ${results.length} software counts for ${year}.`);
})().catch(err => { console.error('\nERROR:', err.message); process.exit(1); });
