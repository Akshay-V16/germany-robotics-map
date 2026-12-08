// Checks your CSV files for common mistakes before you publish.
// Run with:  npm run check-data
const path = require('path');
const { readCsv } = require('./lib/csv');
const DATA = path.join(__dirname, '..', 'data');

const RULES = {
  'universities.csv': ['name', 'city', 'country', 'type', 'programme', 'website', 'lat', 'lon'],
  'companies.csv': ['name', 'type', 'focus', 'city', 'country', 'website', 'lat', 'lon'],
  'job_roles.csv': ['role', 'keywords', 'description', 'typical_software'],
  'software_list.csv': ['software', 'category']
};
const COMPANY_TYPES = ['Startup', 'Company', 'Research'];

let problems = 0;
const bad = (file, line, msg) => { problems++; console.log(`  ✗ ${file} line ${line}: ${msg}`); };

for (const [file, required] of Object.entries(RULES)) {
  const rows = readCsv(path.join(DATA, file));
  console.log(`${file}: ${rows.length} rows`);
  const seen = new Set();
  rows.forEach((r, i) => {
    const line = i + 2; // line 1 is the header
    for (const col of required) if (!r[col]) bad(file, line, `"${col}" is empty`);
    if ('lat' in r) {
      const lat = Number(r.lat), lon = Number(r.lon);
      if (isNaN(lat) || lat < 34 || lat > 72) bad(file, line, `latitude "${r.lat}" is not in Europe (should be 34 to 72)`);
      if (isNaN(lon) || lon < -25 || lon > 45) bad(file, line, `longitude "${r.lon}" is not in Europe (should be -25 to 45)`);
    }
    if (r.website && !/^https?:\/\//.test(r.website)) bad(file, line, 'website must start with https://');
    if (file === 'companies.csv' && r.type && !COMPANY_TYPES.includes(r.type)) bad(file, line, `type must be one of: ${COMPANY_TYPES.join(', ')}`);
    const key = (r.name || r.role || r.software || '').toLowerCase();
    if (key && seen.has(key)) bad(file, line, `"${key}" appears twice`);
    seen.add(key);
  });
}
console.log(problems ? `\n${problems} problem(s) found. Fix them and run again.` : '\nAll good ✓');
process.exit(problems ? 1 : 0);
