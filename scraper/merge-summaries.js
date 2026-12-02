// Used by the scrape workflow when GitHub changed during the run (usually the VM adding AI summaries).
// Keeps this run's scraped data, and copies in any summaries that GitHub's newer copy has for rows
// this run has without one. Usage: node merge-summaries.js <ours.json> <theirs.json>
const fs = require('fs');
const [oursPath, theirsPath] = process.argv.slice(2);
const ours = JSON.parse(fs.readFileSync(oursPath, 'utf8'));
let theirs = {};
try { theirs = JSON.parse(fs.readFileSync(theirsPath, 'utf8')); } catch (e) { console.log('No newer copy to merge from.'); }

const key = r => r.link || `${r.title}|${r.date}`;   // same matching as scraper.js
const fromGitHub = new Map();
for (const entry of Object.values(theirs.data || {})) {
  for (const r of (entry && entry.rows) || []) {
    if (r.summary) fromGitHub.set(key(r), { summary: r.summary, summarySource: r.summarySource });
  }
}
let copied = 0;
for (const entry of Object.values(ours.data || {})) {
  for (const r of (entry && entry.rows) || []) {
    const s = !r.summary && fromGitHub.get(key(r));
    if (s) { r.summary = s.summary; if (s.summarySource) r.summarySource = s.summarySource; copied++; }
  }
}
fs.writeFileSync(oursPath, JSON.stringify(ours, null, 2));
console.log(`Merged: kept this run's data, copied ${copied} summary(ies) added on GitHub meanwhile.`);
