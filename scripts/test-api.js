// Diagnoses the job-search connection. Run with:  npm run test-api
// Copy everything it prints and send it when asking for help.
const { VARIANTS, tryVariant, listJobs, totalResults, readJob } = require('./lib/jobsuche');

(async () => {
  console.log(`Node ${process.version}\n`);
  for (const v of VARIANTS) {
    try {
      const res = await tryVariant(v, { was: 'Konstrukteur', angebotsart: 1, size: 2, page: 1 });
      const text = await res.text();
      console.log(`${v.name.padEnd(15)} HTTP ${res.status}`);
      if (res.ok) {
        const data = JSON.parse(text);
        const list = listJobs(data);
        console.log(`   top-level keys: ${Object.keys(data).join(', ')}`);
        console.log(`   total results : ${totalResults(data)}, jobs in page: ${list.length}`);
        if (list[0]) {
          console.log(`   job keys      : ${Object.keys(list[0]).join(', ')}`);
          console.log(`   parsed job    : ${JSON.stringify(readJob(list[0]))}`);
          if (list[0].stellenlokationen) console.log(`   location data : ${JSON.stringify(list[0].stellenlokationen[0])}`);
        }
        console.log('\n✓ This one works.');
        return;
      }
      console.log(`   answer: ${text.slice(0, 200).replace(/\s+/g, ' ')}`);
    } catch (err) {
      console.log(`${v.name.padEnd(15)} network error: ${err.message}`);
    }
  }
  console.log('\n✗ None worked. Send this whole output for help.');
})();
