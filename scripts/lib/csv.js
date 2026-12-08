// Tiny CSV helper (no extra packages needed).
// readCsv('data/companies.csv') -> array of objects, one per row.
// writeCsv(path, rows, headers) writes them back.
const fs = require('fs');

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  text = text.replace(/^﻿/, ''); // remove Excel's invisible BOM
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const clean = rows.filter(r => r.some(v => v.trim() !== ''));
  if (!clean.length) return [];
  const headers = clean[0].map(h => h.trim());
  return clean.slice(1).map(r => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()])));
}

function readCsv(path) {
  return fs.existsSync(path) ? parseCsv(fs.readFileSync(path, 'utf8')) : [];
}

function toCsvValue(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function writeCsv(path, rows, headers) {
  const lines = [headers.join(',')].concat(rows.map(r => headers.map(h => toCsvValue(r[h])).join(',')));
  fs.writeFileSync(path, lines.join('\n') + '\n', 'utf8');
}

module.exports = { parseCsv, readCsv, writeCsv };
