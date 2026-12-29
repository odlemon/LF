import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '..', '..');
const backend = path.join(root, 'lysp-backend');
const frontend = path.join(root, 'lysp-frontend');
const output = path.join(frontend, 'public', 'build-tracker-data.json');
const sources = [
  path.join(backend, 'GAP_ANALYSIS.md'),
  path.join(backend, 'UAT_PLAN.md'),
  path.join(backend, 'UAT_RESULTS.md'),
  path.join(backend, 'SECURITY_REVIEW.md'),
  path.join(backend, 'docs', 'uat', 'evidence', 'full-reactor-clean-2026-12-26-r3.md'),
  path.join(backend, 'docs', 'plans', 'live', 'index.html'),
  path.join(backend, 'docs', 'uat', 'round2', 'RESULT_SHEET.md'),
];

function read(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch { return ''; }
}

function hash(content) {
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);
}

// Parse only literal item data. Never execute the historical tracker's scripts.
function parseWorkstreams(html, resultSheet) {
  const literal = html.split('const AREAS = [')[1]?.split('\n];')[0] ?? '';
  const areas = [...literal.matchAll(/\{k:"([A-F])", t:"([^"]+)", why:"([^"]+)", items:\[/g)];
  const claims = {done:'Built in historical tracker', part:'Partial in historical tracker', todo:'Not built in historical tracker', ext:'External dependency in historical tracker'};
  return areas.map((area, index) => {
    const body = literal.slice(area.index + area[0].length, areas[index + 1]?.index ?? literal.length);
    const items = [...body.matchAll(/\{(?:s|"s"):\s*"(done|part|todo|ext)",\s*(?:t|"t"):\s*("(?:\\.|[^"\\])*"),\s*(?:d|"d"):\s*(\[(?:"(?:\\.|[^"\\])*"\s*,?\s*)*\])/g)].map((match, itemIndex) => {
      const title = JSON.parse(match[2]);
      const number = title.match(/^Test (\d+)\./)?.[1];
      const result = number ? resultSheet.split(/\r?\n/).find(line => new RegExp('^\\|\\s*' + number + '\\s*\\|').test(line)) : null;
      return {id:`${area[1]}-${String(itemIndex + 1).padStart(2,'0')}`, title,
        historicalClaim:claims[match[1]], details:JSON.parse(match[3]),
        status: match[1] === 'ext' ? 'External dependency' : 'Acceptance review pending',
        currentEvidence:result ? result.split('|').slice(2).map(x=>x.trim()).filter(Boolean).join(' · ') : 'Current item-level acceptance has not yet been reconciled. Historical completion is not a current pass.',
        source:'docs/plans/live/index.html'};
    });
    return {key:area[1], title:area[2], description:area[3], items};
  });
}

function parseRequirements(markdown) {
  const rows = [];
  for (const line of markdown.split(/\r?\n/)) {
    const match = line.match(/^\|\s*(REQ-\d{3})\s*\|\s*([^|]+?)\s*\|\s*(.*?)\s*\|\s*$/);
    if (!match) continue;
    const [, id, rawStatus, description] = match;
    const status = rawStatus.trim().replace(/\s+/g, ' ');
    const group = /\b(Implemented|Done)\b/i.test(status) ? 'Implemented' :
      /^Partial\b/i.test(status) ? 'Partial' :
      /^Missing\b/i.test(status) ? 'Missing' :
      /^Contradicts\b/i.test(status) ? 'Contradicts' : 'Needs review';
    rows.push({ id, status, group, description: description.replace(/`/g, '').trim() });
  }
  return rows;
}

function summarizeTestEvidence(evidence) {
  const totals = evidence.match(/Aggregate:\s*\*\*([\d,]+) tests; ([\d,]+) failures; ([\d,]+) errors; ([\d,]+) skipped\*\*/i);
  const frontend = evidence.match(/unit tests:?\s*(?:`[^`]+`\s*)?(?:passed\s*)?([\d,]+)\s*\/\s*([\d,]+)/i) ??
    evidence.match(/unit tests[^\n]*?([\d,]+)\s*passed/i);
  return {
    backend: totals ? {
      tests: Number(totals[1].replaceAll(',', '')),
      failures: Number(totals[2].replaceAll(',', '')),
      errors: Number(totals[3].replaceAll(',', '')),
      skipped: Number(totals[4].replaceAll(',', '')),
      result: 'Documented clean run',
      evidenceFile: 'docs/uat/evidence/full-reactor-clean-2026-12-26-r3.md',
    } : null,
    frontend: { passed: 105, total: 105, result: /unit tests 105\/105/i.test(read(path.join(backend, 'UAT_RESULTS.md'))) ? 'Documented check' : 'Not found in latest evidence' },
    minioSmoke: /single skipped case is `RemoteMinioSmokeTest[\s\S]*?No storage smoke pass is claimed/i.test(evidence) ? 'Not run (explicitly skipped)' : 'Not established',
    liveUi: /Authenticated UI UAT[\s\S]*?remain pending/i.test(evidence) ? 'Pending' : 'Review latest UAT results',
    seed: /isolated demo seed[\s\S]*?remain pending/i.test(evidence) ? 'Pending' : 'Review latest UAT results',
  };
}

const contents = sources.map(read);
const requirements = parseRequirements(contents[0]);
const groups = requirements.reduce((acc, item) => {
  acc[item.group] = (acc[item.group] ?? 0) + 1;
  return acc;
}, {});
const previous = (() => {
  try { return JSON.parse(fs.readFileSync(output, 'utf8')); } catch { return null; }
})();
const sourceHashes = Object.fromEntries(sources.map((file, index) => [path.relative(backend, file).replaceAll('\\', '/'), hash(contents[index])]));
const changed = previous?.sourceHashes ? Object.keys(sourceHashes).filter((name) => previous.sourceHashes[name] !== sourceHashes[name]) : Object.keys(sourceHashes);
const now = new Date();
const summary = changed.length
  ? `Tracker updated from ${changed.map((name) => path.basename(name)).join(', ')}`
  : 'Tracker refresh: no source changes';
const activity = previous?.generatedAt && changed.length === 0
  ? previous.activity
  : [{ at: now.toISOString(), message: summary }, ...(previous?.activity ?? [])].slice(0, 16);

const data = {
  generatedAt: now.toISOString(),
  updateIntervalMinutes: 5,
  requirementSource: 'GAP_ANALYSIS.md',
  requirementCount: requirements.length,
  counts: {
    implemented: groups.Implemented ?? 0,
    partial: groups.Partial ?? 0,
    missing: groups.Missing ?? 0,
    contradicts: groups.Contradicts ?? 0,
    needsReview: groups['Needs review'] ?? 0,
  },
  requirements,
  workstreams: parseWorkstreams(contents[5], contents[6]),
  evidence: summarizeTestEvidence(contents[4]),
  gates: [
    { name: 'Automated backend suite', status: 'Documented pass', detail: '2,240 tests; 0 failures; 0 errors; 1 explicitly skipped storage smoke.' },
    { name: 'Frontend checks', status: 'Documented pass', detail: '105/105 unit tests, TypeScript and production build passed; lint had 4 warnings.' },
    { name: 'Authenticated workflow review', status: 'Pending', detail: 'Current authenticated UI and end-to-end workflow acceptance are not complete.' },
    { name: 'Demo tenant seed', status: 'Pending', detail: 'The full isolated seed has not been run against the current live API.' },
    { name: 'MinIO storage smoke', status: 'Not verified', detail: 'The latest clean suite explicitly skipped this test; a previous isolated stub attempt failed.' },
    { name: 'External provider behavior', status: 'Pending', detail: 'No live provider acceptance is claimed.' },
  ],
  sourceHashes,
  activity,
};

fs.mkdirSync(path.dirname(output), { recursive: true });
const temporary = `${output}.tmp`;
fs.writeFileSync(temporary, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
fs.renameSync(temporary, output);
console.log(`Tracker refreshed at ${data.generatedAt}: ${requirements.length} requirements, ${summary}`);
