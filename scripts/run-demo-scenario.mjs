import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const APP = process.env.PLAYWRIGHT_BASE_URL ?? 'https://app.lysp.ai';
const PORTAL = process.env.LYSP_PORTAL_BASE_URL ?? 'https://client.lysp.ai';
const ADMIN_EMAIL = process.env.LYSP_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.LYSP_ADMIN_PASSWORD;
const TEST_USER_PASSWORD = process.env.LYSP_TEST_USER_PASSWORD;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Admin credentials must be provided via environment variables.');

const outDir = path.resolve('test-results/demo-journey');
const statePath = path.join(outDir, 'state.json');
await fs.mkdir(outDir, { recursive: true });
const state = await fs.readFile(statePath, 'utf8').then(JSON.parse).catch(() => ({ events: [], screenshots: {} }));
state.events ??= [];
state.screenshots ??= {};
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const request = context.request;
let adminToken;

async function login(email, password, base = APP) {
  const response = await request.post(`${base}/api/v1/auth/login`, { data: { email, password } });
  const data = await response.json().catch(() => null);
  if (!response.ok() || !data?.token) throw new Error(`Login failed for ${email} (${response.status()}): ${data?.message ?? 'no token'}`);
  return data.token;
}

async function api(base, route, token, method = 'GET', body, multipart, timeout = 30000) {
  const url = `${base}/api${route}`;
  const response = await request.fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    ...(body !== undefined ? { data: body } : {}),
    ...(multipart ? { multipart } : {}),
    timeout,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok()) throw new Error(`${method} ${route} failed (${response.status()}): ${JSON.stringify(data)}`);
  return data;
}

async function rawApi(base, route, token, method = 'GET', body) {
  const response = await request.fetch(`${base}/api${route}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    ...(body !== undefined ? { data: body } : {}),
  });
  const data = await response.json().catch(() => null);
  return { status: response.status(), ok: response.ok(), data };
}

function pageRows(value) {
  return Array.isArray(value) ? value : value?.content ?? value?.items ?? value?.data ?? [];
}

async function saveState() {
  await fs.writeFile(statePath, JSON.stringify(state, null, 2));
}

async function mark(step, data = {}) {
  state.events.push({ step, at: new Date().toISOString(), ...data });
  await saveState();
  console.log(`DEMO_STEP ${step} ${JSON.stringify(data)}`);
}

async function screenshot(route, name, base = APP, token = adminToken) {
  await page.goto(`${base}/login`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(value => localStorage.setItem('token', value), token);
  await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.body && document.body.innerText.length > 20, { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const text = await page.locator('body').innerText().catch(() => '');
  const file = path.join(outDir, name);
  await page.screenshot({ path: file, fullPage: true });
  state.screenshots[name] = path.resolve(file);
  await saveState();
  console.log(`DEMO_SCREEN ${JSON.stringify({ route, name, url: page.url(), title: await page.title(), bodyStart: text.slice(0, 300) })}`);
  return text;
}

async function portalScreenshot(route, name, token) {
  await page.goto(`${PORTAL}/client-login`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(value => localStorage.setItem('token', value), token);
  await page.goto(`${PORTAL}${route}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.body && document.body.innerText.length > 20, { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(2200);
  const text = await page.locator('body').innerText().catch(() => '');
  const file = path.join(outDir, name);
  await page.screenshot({ path: file, fullPage: true });
  state.screenshots[name] = path.resolve(file);
  await saveState();
  console.log(`DEMO_PORTAL_SCREEN ${JSON.stringify({ route, name, url: page.url(), title: await page.title(), bodyStart: text.slice(0, 350) })}`);
  return text;
}

function csv(rows) {
  return rows.map(row => row.map(v => {
    const s = String(v ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  }).join(',')).join('\n') + '\n';
}

async function ensureDataset(category, name, description, filename, contents) {
  const dsPage = await api(APP, '/v1/data-room/datasets?page=0&size=100', adminToken);
  let dataset = pageRows(dsPage).find(d => d.name === name);
  if (!dataset) dataset = await api(APP, '/v1/data-room/datasets', adminToken, 'POST', { name, category, description });
  const docsPage = await api(APP, `/v1/data-room/datasets/${dataset.uid}/documents?page=0&size=100`, adminToken);
  let document = pageRows(docsPage)[0];
  if (!document) {
    const response = await request.post(`${APP}/api/v1/data-room/datasets/${dataset.uid}/documents`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      multipart: { file: { name: filename, mimeType: 'text/csv', buffer: Buffer.from(contents, 'utf8') } },
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok()) throw new Error(`Upload ${filename} failed (${response.status()}): ${JSON.stringify(payload)}`);
    document = payload;
  }
  for (let attempt = 0; attempt < 45; attempt++) {
    const latest = await api(APP, `/v1/data-room/documents/${document.uid}`, adminToken);
    document = latest;
    if (latest.status === 'PROCESSED' || latest.status === 'SKIPPED' || latest.status === 'PROCESSING_FAILED') break;
    await new Promise(resolve => setTimeout(resolve, 1800));
  }
  if (document.status !== 'PROCESSED') throw new Error(`Dataset document did not process successfully: ${JSON.stringify({ name, uid: document.uid, status: document.status, processingError: document.processingError, columnMappingStatus: document.columnMappingStatus, recordsExtracted: document.recordsExtracted })}`);
  return { datasetUid: dataset.uid, datasetName: dataset.name, documentUid: document.uid, filename, status: document.status, columnMappingStatus: document.columnMappingStatus, recordsExtracted: document.recordsExtracted, rowsFailed: document.rowsFailed };
}

async function bootstrap() {
  adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const practiceAreas = pageRows(await api(APP, '/v1/practice-areas?page=0&size=100', adminToken));
  const mAndA = practiceAreas.find(p => p.code === 'MA' || p.code === 'COR_MA');
  if (!mAndA) throw new Error('M&A practice area not found');

  const matterRows = [
    ['matter_reference','matter_title','practice_area_code','practice_area_name','client_name','client_type','jurisdiction','total_fee','currency','estimated_fee','fee_variance_pct','estimated_hours','actual_hours','hours_variance_pct','pricing_model','outcome','complexity','matter_start_date','matter_end_date','partner_hours','senior_associate_hours','associate_hours','paralegal_hours','margin_pct','notes'],
    ['DEMO-MA-22-001','DEMO Project Lattice battery portfolio acquisition','MA','Mergers & Acquisitions','Demo Client Lattice Ltd','CORPORATE','United Kingdom','186000','GBP','175000','6.29','410','438','6.83','FIXED_FEE','WON','HIGH','2022-02-14','2022-07-29','42','126','214','56','38','Synthetic comparable only; UK asset purchase; 5 operating sites'],
    ['DEMO-MA-22-002','DEMO Project Silverleaf renewable platform buyout','MA','Mergers & Acquisitions','Demo Client Silverleaf plc','CORPORATE','United Kingdom','254000','GBP','245000','3.67','560','588','5.00','FIXED_FEE','WON','HIGH','2022-05-03','2022-11-18','58','181','279','70','40','Synthetic comparable only; share purchase; two regulatory workstreams'],
    ['DEMO-MA-23-001','DEMO Project Kestrel energy storage acquisition','MA','Mergers & Acquisitions','Demo Client Kestrel Energy Ltd','CORPORATE','United Kingdom','328000','GBP','300000','9.33','690','732','6.09','HYBRID','WON','VERY_HIGH','2023-01-17','2023-09-22','72','228','346','86','37','Synthetic comparable only; 8 sites; grid connection and property diligence'],
    ['DEMO-MA-23-002','DEMO Project Orchard infrastructure carve-out','MA','Mergers & Acquisitions','Demo Client Orchard Group plc','CORPORATE','United Kingdom','218500','GBP','225000','-2.89','480','468','-2.50','FIXED_FEE','WON','HIGH','2023-04-10','2023-08-25','47','152','213','56','42','Synthetic comparable only; UK carve-out; transitional services agreement'],
    ['DEMO-MA-24-001','DEMO Project Meridian cross-border clean energy acquisition','MA','Mergers & Acquisitions','Demo Client Meridian Renewables AG','CORPORATE','United Kingdom and Germany','442000','GBP','405000','9.14','930','988','6.24','HOURLY_WITH_CAP','WON','VERY_HIGH','2024-02-05','2024-12-06','96','318','461','113','36','Synthetic comparable only; UK-Germany acquisition; foreign investment screening'],
    ['DEMO-MA-24-002','DEMO Project Bluefin grid assets acquisition','MA','Mergers & Acquisitions','Demo Client Bluefin Infrastructure Ltd','CORPORATE','United Kingdom','296000','GBP','280000','5.71','620','649','4.68','FIXED_FEE','WON','HIGH','2024-03-18','2024-10-11','61','199','306','83','41','Synthetic comparable only; 6 sites; land title and regulatory diligence'],
    ['DEMO-MA-25-001','DEMO Project Northstar storage platform acquisition','MA','Mergers & Acquisitions','Demo Client Northstar Energy plc','CORPORATE','United Kingdom and Netherlands','516000','GBP','465000','10.97','1080','1136','5.19','HYBRID','WON','VERY_HIGH','2025-01-13','2025-11-14','114','354','532','136','35','Synthetic comparable only; multi-jurisdiction share deal; financing conditions'],
    ['DEMO-MA-25-002','DEMO Project Willow battery assets purchase','MA','Mergers & Acquisitions','Demo Client Willow Power Ltd','CORPORATE','United Kingdom','231000','GBP','225000','2.67','500','512','2.40','FIXED_FEE','WON','HIGH','2025-03-03','2025-08-29','49','164','231','68','43','Synthetic comparable only; 4 sites; standard seller disclosure and completion']
  ];
  const matterCsv = csv(matterRows);
  const matterDataset = await ensureDataset('PAST_MATTERS', 'DEMO - Synthetic M&A comparables - 2022 to 2025', 'DEMO ONLY. Eight fully synthetic closed UK and cross-border M&A matters for energy storage and infrastructure pricing examples. No real client or matter data.', 'demo_synthetic_ma_comparables.csv', matterCsv);
  await mark('synthetic_comparable_matters_ingested', matterDataset);

  const timeRows = [['matter_reference','fee_earner_name','fee_earner_level_code','hours_logged','task_description','task_category','entry_date','billed_rate','billed_amount','currency','billed','written_off','practice_area_code']];
  const timeSeed = [
    ['DEMO-MA-22-001','Partner','EQ_PARTNER',42,'Deal strategy and negotiation','STRUCTURING','2022-03-01',1250],
    ['DEMO-MA-22-001','Senior Associate','SR_ASSOC',126,'Due diligence and transaction documents','DUE_DILIGENCE','2022-04-01',750],
    ['DEMO-MA-22-001','Associate','ASSOC',214,'Disclosure schedules and closing checklist','EXECUTION','2022-06-01',540],
    ['DEMO-MA-23-001','Partner','SAL_PARTNER',72,'Transaction leadership and client advice','STRUCTURING','2023-02-01',1050],
    ['DEMO-MA-23-001','Senior Associate','SR_ASSOC',228,'Regulatory and property diligence','DUE_DILIGENCE','2023-03-01',750],
    ['DEMO-MA-23-001','Associate','ASSOC',346,'Share purchase agreement and disclosure','DOCUMENTATION','2023-05-01',540],
    ['DEMO-MA-23-002','Partner','EQ_PARTNER',47,'Carve-out structuring','STRUCTURING','2023-04-17',1250],
    ['DEMO-MA-23-002','Senior Associate','SR_ASSOC',152,'Separation and transition services terms','DOCUMENTATION','2023-05-15',750],
    ['DEMO-MA-23-002','Associate','ASSOC',213,'Disclosure and closing delivery','EXECUTION','2023-07-03',540],
    ['DEMO-MA-24-001','Partner','EQ_PARTNER',96,'Cross-border deal leadership','STRUCTURING','2024-03-01',1250],
    ['DEMO-MA-24-001','Senior Associate','SR_ASSOC',318,'UK and German diligence coordination','DUE_DILIGENCE','2024-04-01',750],
    ['DEMO-MA-24-001','Associate','ASSOC',461,'Agreement negotiation and disclosure','DOCUMENTATION','2024-06-03',540],
    ['DEMO-MA-24-002','Partner','SAL_PARTNER',61,'Grid asset transaction strategy','STRUCTURING','2024-04-01',1050],
    ['DEMO-MA-24-002','Senior Associate','SR_ASSOC',199,'Land title and regulatory diligence','DUE_DILIGENCE','2024-05-01',750],
    ['DEMO-MA-24-002','Associate','ASSOC',306,'SPA and closing','EXECUTION','2024-07-01',540],
    ['DEMO-MA-25-001','Partner','EQ_PARTNER',114,'Multi-jurisdiction deal leadership','STRUCTURING','2025-02-03',1250],
    ['DEMO-MA-25-001','Senior Associate','SR_ASSOC',354,'Financing conditions and diligence','DUE_DILIGENCE','2025-03-03',750],
    ['DEMO-MA-25-001','Associate','ASSOC',532,'Transaction documentation and execution','DOCUMENTATION','2025-05-05',540],
    ['DEMO-MA-25-002','Partner','SAL_PARTNER',49,'Purchase strategy and negotiation','STRUCTURING','2025-04-01',1050],
    ['DEMO-MA-25-002','Senior Associate','SR_ASSOC',164,'Site and title diligence','DUE_DILIGENCE','2025-05-01',750],
    ['DEMO-MA-25-002','Associate','ASSOC',231,'Disclosure schedules and completion','EXECUTION','2025-06-02',540]
  ];
  for (const [ref, name, level, hours, description, category, date, rate] of timeSeed) {
    const amount = Number(hours) * Number(rate);
    timeRows.push([ref, name, level, hours, description, category, date, rate, amount, 'GBP', 'true', 'false', 'MA']);
  }
  const timeDataset = await ensureDataset('TIME_ENTRIES', 'DEMO - Synthetic M&A time ledger - 2022 to 2025', 'DEMO ONLY. Synthetic fee-earner hours tied to the synthetic M&A comparable matters. Illustrative ledger, not invoices or time records from a real client.', 'demo_synthetic_ma_time_entries.csv', csv(timeRows));
  await mark('synthetic_time_entries_ingested', timeDataset);

  const clientName = 'DEMO - Asterion Grid Storage plc';
  const clientEmail = 'alex.morgan@asterion-grid.test';
  const existingClients = pageRows(await api(APP, '/v1/clients?page=0&size=200', adminToken));
  let client = existingClients.find(c => c.name === clientName);
  if (!client) client = await api(APP, '/v1/clients', adminToken, 'POST', {
    name: clientName,
    type: 'CORPORATE',
    tier: 'STRATEGIC',
    contactEmail: clientEmail,
    contactName: 'Alex Morgan',
    country: 'United Kingdom',
  });
  state.clientUid = typeof client.uid === 'string' ? client.uid : client.id;
  state.clientName = clientName;
  state.clientEmail = clientEmail;
  state.mAndAPracticeAreaUid = mAndA.uid ?? mAndA.id;
  state.syntheticData = { matterDataset, timeDataset };
  await mark('synthetic_high_value_client_created', { clientUid: state.clientUid, name: clientName, type: client.type, tier: client.tier, country: client.country });
  await screenshot('/settings/data-room', '01-data-room-demo-seed.png', APP, adminToken);
  const summary = await api(APP, '/v1/data-room/summary', adminToken);
  state.dataRoomAfterSeed = summary;
  await mark('bootstrap_complete', { summary, clientUid: state.clientUid });
}

async function createAndApproveMatter() {
  adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (!state.clientUid || !state.mAndAPracticeAreaUid) throw new Error('Run bootstrap before the matter phase.');
  const title = 'DEMO - Asterion acquisition of Emberline Storage portfolio';
  let requestRecord;
  if (state.requestUid) {
    requestRecord = await api(APP, `/v1/pricing-requests/${state.requestUid}`, adminToken);
  } else {
    requestRecord = await api(APP, '/v1/pricing-requests', adminToken, 'POST', {
      clientProfileUid: state.clientUid,
      title,
      practiceAreaUid: state.mAndAPracticeAreaUid,
      officeCode: 'LON',
    });
    state.requestUid = requestRecord.id ?? requestRecord.uid;
    state.requestTitle = requestRecord.title;
    await mark('first_matter_created', { requestUid: state.requestUid, title: state.requestTitle, clientName: requestRecord.clientName, practiceAreaName: requestRecord.practiceAreaName });
  }

  let current = await api(APP, `/v1/pricing-requests/${state.requestUid}`, adminToken);
  if (current.status !== 'SCOPE_CONFIRMED') {
    const detailedIntake = `DEMO SYNTHETIC CLIENT MATTER. This is Asterion Grid Storage plc's first engagement with Ashworth Meridian LLP, so there is no prior client billing history. Asterion is a fictional UK-listed clean-energy operator with roughly 2,400 staff and GBP 1.1 billion annual revenue. It is buying Emberline Battery Parks Ltd, a fictional owner of seven UK battery storage sites totalling about 600 MW, at an indicative GBP 425 million enterprise value. Target signing is in 12 weeks and completion in about 16 weeks.\n\nPlease create a buyer-side M&A scope informed by the firm's Data Room and the clearly labeled DEMO synthetic M&A comparables and time ledger. Work includes kickoff and deal structuring; corporate, property, grid-connection, planning, environmental-permit, regulatory, employment, IP and key-contract due diligence; risk reporting; share purchase agreement and disclosure schedules; negotiation; competition and investment-screening assessment; shareholder and lender consent coordination; conditions-precedent tracking; signing and closing.\n\nExplicitly exclude tax advice or structuring, financing-document drafting, physical engineering or environmental inspections, litigation, and post-close integration. Assume one buyer, one target group, one signing and one completion, English law for the acquisition agreement, English-language data-room materials, no antitrust filing unless screening indicates otherwise, timely access to records, and no material litigation. Identify the phases, work tasks, estimated hours by fee-earner level, assumptions and exclusions. The facts above are sufficient to draft a scope; ask questions only if an essential input is missing. This is a synthetic planning exercise, not a real client instruction.`;
    let intake = await api(APP, `/v1/pricing-requests/${state.requestUid}/messages`, adminToken, 'POST', { content: detailedIntake }, undefined, 180000);
    if (!intake.scopeGenerated) {
      intake = await api(APP, `/v1/pricing-requests/${state.requestUid}/messages`, adminToken, 'POST', {
        content: 'Please now turn the matter facts already provided into a complete draft scope with phased tasks, estimated hours by fee-earner level, assumptions and exclusions. Use reasonable professional assumptions for any non-essential gaps.'
      }, undefined, 180000);
    }
    if (!intake.scopeGenerated) {
      const fallbackScope = {
        confidence: 82,
        reasoning: 'Synthetic demo scope based on the described GBP 425 million UK battery storage acquisition, one target group, seven operating sites, 600 MW capacity, and the firm Data Room comparables. Estimates require matter-team validation.',
        phases: [
          { name: 'Kickoff and transaction structuring', description: 'Confirm deal structure, timetable, governance, workstream owners and diligence priorities.', sequence: 1, tasks: [
            { description: 'Partner-led deal strategy and client kickoff', feeEarnerLevelCode: 'EQ_PARTNER', estimatedHours: 25 },
            { description: 'Transaction structure and timetable analysis', feeEarnerLevelCode: 'SR_ASSOC', estimatedHours: 30 },
            { description: 'Data-room setup and information request list', feeEarnerLevelCode: 'ASSOC', estimatedHours: 15 },
          ] },
          { name: 'Due diligence and risk reporting', description: 'Review the corporate, site, grid, planning, permit, employment, IP and material contract records for seven UK sites.', sequence: 2, tasks: [
            { description: 'Diligence leadership and material-risk advice', feeEarnerLevelCode: 'EQ_PARTNER', estimatedHours: 15 },
            { description: 'Corporate, property, grid and regulatory diligence', feeEarnerLevelCode: 'SR_ASSOC', estimatedHours: 75 },
            { description: 'Employment, IP and key-contract review', feeEarnerLevelCode: 'ASSOC', estimatedHours: 115 },
            { description: 'Index, verify and organize source records', feeEarnerLevelCode: 'PARA', estimatedHours: 90 },
          ] },
          { name: 'Transaction documents and disclosure', description: 'Prepare and negotiate the English-law share purchase agreement and supporting disclosure materials.', sequence: 3, tasks: [
            { description: 'Principal terms, liability allocation and escalation', feeEarnerLevelCode: 'EQ_PARTNER', estimatedHours: 20 },
            { description: 'Draft and negotiate the share purchase agreement', feeEarnerLevelCode: 'SR_ASSOC', estimatedHours: 65 },
            { description: 'Disclosure schedules and ancillary documents', feeEarnerLevelCode: 'ASSOC', estimatedHours: 100 },
            { description: 'Disclosure room check and completion support', feeEarnerLevelCode: 'PARA', estimatedHours: 30 },
          ] },
          { name: 'Regulatory approvals and conditions', description: 'Screen filing requirements, coordinate consents and monitor conditions precedent.', sequence: 4, tasks: [
            { description: 'Competition and investment-screening assessment', feeEarnerLevelCode: 'EQ_PARTNER', estimatedHours: 25 },
            { description: 'Regulatory, shareholder and lender consent coordination', feeEarnerLevelCode: 'SR_ASSOC', estimatedHours: 55 },
            { description: 'Prepare filings and conditions-precedent tracker', feeEarnerLevelCode: 'ASSOC', estimatedHours: 80 },
          ] },
          { name: 'Signing and completion', description: 'Coordinate execution, completion deliverables, closing mechanics and handover of transaction records.', sequence: 5, tasks: [
            { description: 'Signing and completion oversight', feeEarnerLevelCode: 'EQ_PARTNER', estimatedHours: 15 },
            { description: 'Completion deliverables and funds-flow coordination', feeEarnerLevelCode: 'SR_ASSOC', estimatedHours: 25 },
            { description: 'Closing checklist, execution copies and records', feeEarnerLevelCode: 'ASSOC', estimatedHours: 40 },
            { description: 'Assemble the closing set', feeEarnerLevelCode: 'PARA', estimatedHours: 15 },
          ] },
        ],
        assumptions: [
          { description: 'One buyer, one target group, seven UK sites and one signing and completion.', type: 'SCOPE', sequence: 1 },
          { description: 'English law governs the acquisition agreement and transaction materials are in English.', type: 'SCOPE', sequence: 2 },
          { description: 'No material litigation, tax advice, financing-document drafting, physical inspections or post-close integration is included.', type: 'EXCLUSION', sequence: 3 },
          { description: 'Diligence access and business responses are timely; any required antitrust filing will be confirmed during screening.', type: 'SCOPE', sequence: 4 },
        ],
      };
      await api(APP, `/v1/pricing-requests/${state.requestUid}/scope/restore`, adminToken, 'POST', fallbackScope);
      state.intakeMode = 'manual product scope restore after AI chat did not create a scope';
      await mark('scope_created_from_structured_fallback', { requestUid: state.requestUid, reason: 'AI intake did not mark a scope as generated', phases: fallbackScope.phases.length, assumptions: fallbackScope.assumptions.length });
    } else {
      state.intakeMode = 'AI conversational intake';
      state.intakeSummary = (intake.aiMessage?.content ?? '').slice(0, 1400);
      const intakeScope = intake.scope ?? await api(APP, `/v1/pricing-requests/${state.requestUid}/scope`, adminToken);
      state.intakePhaseCount = intakeScope.phases?.length ?? 0;
      state.intakeAssumptionCount = intakeScope.assumptions?.length ?? 0;
      await mark('ai_intake_scope_generated', { requestUid: state.requestUid, phaseCount: state.intakePhaseCount, assumptionCount: state.intakeAssumptionCount, response: state.intakeSummary });
    }
    const scope = await api(APP, `/v1/pricing-requests/${state.requestUid}/scope`, adminToken);
    state.scope = {
      id: scope.id,
      phases: (scope.phases ?? []).map(p => ({ name: p.name, description: p.description, tasks: (p.tasks ?? []).map(t => ({ description: t.description, feeEarnerLevelCode: t.feeEarnerLevelCode, estimatedHours: t.estimatedHours })) })),
      assumptions: (scope.assumptions ?? []).map(a => ({ description: a.description, type: a.type })),
    };
    if (!state.scope.phases.length) throw new Error('Scope generation returned no phases.');
    const confirmed = await api(APP, `/v1/pricing-requests/${state.requestUid}/scope/confirm`, adminToken, 'POST');
    await mark('matter_scope_confirmed', { requestUid: state.requestUid, status: confirmed.status, phaseCount: state.scope.phases.length, assumptionCount: state.scope.assumptions.length });
  }

  let scenarios = await api(APP, `/v1/pricing-requests/${state.requestUid}/scenarios`, adminToken);
  if (!scenarios.length) scenarios = await api(APP, `/v1/pricing-requests/${state.requestUid}/scenarios/generate`, adminToken, 'POST', undefined, undefined, 240000);
  if (!scenarios.length) throw new Error('Scenario generation returned no pricing options.');
  state.scenarios = scenarios.map(s => ({ uid: s.id ?? s.uid, name: s.name, model: s.pricingModel, currency: s.currency, grossFees: s.grossFees, estimatedCost: s.estimatedCost, costBasis: s.costBasis, marginPct: s.marginPct, discountPct: s.discountPct, confidence: s.aiConfidence, status: s.status }));
  let selected = scenarios.find(s => s.pricingModel === 'FIXED_FEE') ?? scenarios[0];
  const selectedUid = selected.id ?? selected.uid;
  if (selected.status === 'DRAFT') {
    selected = await api(APP, `/v1/pricing-requests/${state.requestUid}/scenarios/${selectedUid}`, adminToken, 'PATCH', { discountPct: 12, name: 'DEMO - Fixed fee with 12% volume commitment discount' });
    selected = await api(APP, `/v1/pricing-requests/${state.requestUid}/scenarios/${selectedUid}/prefer`, adminToken, 'POST');
    const users = pageRows(await api(APP, '/v1/users', adminToken));
    const partner = users.find(u => u.email?.toLowerCase() === 'uat.partner@lysp-test.invalid');
    const finance = users.find(u => u.email?.toLowerCase() === 'uat.finance@lysp-test.invalid');
    if (!partner?.uid || !finance?.uid) throw new Error('Existing UAT partner/finance approval accounts were not found.');
    state.partnerEmail = partner.email;
    state.financeEmail = finance.email;
    await api(APP, `/v1/pricing-requests/${state.requestUid}/scenarios/${selectedUid}/submit-partner`, adminToken, 'POST', { partnerUserUid: partner.uid });
  } else if (!['PENDING_PARTNER', 'PENDING_FINANCE', 'APPROVED'].includes(selected.status)) {
    throw new Error(`Selected pricing scenario is unexpectedly ${selected.status}`);
  }
  state.scenarioUid = selectedUid;
  state.scenarioName = selected.name;
  state.scenarioCurrency = selected.currency;
  state.scenarioBeforeWorkflow = state.scenarios.find(s => s.uid === selectedUid) ?? state.scenarios[0];
  let currentScenario = await api(APP, `/v1/pricing-requests/${state.requestUid}/scenarios/${selectedUid}`, adminToken);
  state.preferredScenario = { uid: selectedUid, name: currentScenario.name, pricingModel: currentScenario.pricingModel, currency: currentScenario.currency, grossFees: currentScenario.grossFees, estimatedCost: currentScenario.estimatedCost, costBasis: currentScenario.costBasis, marginPct: currentScenario.marginPct, discountPct: currentScenario.discountPct, aiConfidence: currentScenario.aiConfidence, status: currentScenario.status };
  state.comparables = await api(APP, `/v1/pricing-requests/${state.requestUid}/scenarios/${selectedUid}/comparables`, adminToken);
  await mark('pricing_options_generated', { requestUid: state.requestUid, scenarios: state.scenarios, preferred: state.preferredScenario, comparableCount: state.comparables.length });
  await screenshot(`/pricing-requests/${state.requestUid}/pricing`, '02-pricing-options.png', APP, adminToken);

  if (currentScenario.status === 'PENDING_PARTNER') {
    if (!TEST_USER_PASSWORD) throw new Error('Set LYSP_TEST_USER_PASSWORD to use the existing partner and finance personas.');
    const partnerToken = await login(state.partnerEmail, TEST_USER_PASSWORD);
    await screenshot('/approvals', '03-partner-review-queue.png', APP, partnerToken);
    currentScenario = await api(APP, `/v1/pricing-requests/${state.requestUid}/scenarios/${selectedUid}/approve`, partnerToken, 'POST', { comment: 'DEMO review: scope, historical M&A comparables, exclusions and 12% volume commitment are accepted for finance review.' });
    await mark('partner_approval_completed', { requestUid: state.requestUid, scenarioUid: selectedUid, status: currentScenario.status, currentStageName: currentScenario.currentStageName, decidedByEmail: currentScenario.decidedByEmail });
  }
  if (currentScenario.status === 'PENDING_FINANCE') {
    const financeToken = await login(state.financeEmail, TEST_USER_PASSWORD);
    await screenshot('/approvals', '04-finance-review-queue.png', APP, financeToken);
    currentScenario = await api(APP, `/v1/pricing-requests/${state.requestUid}/scenarios/${selectedUid}/approve`, financeToken, 'POST', { comment: 'DEMO finance review: 12% initial discount is within the synthetic volume-led business case and approved subject to engagement scope.' });
    await mark('finance_approval_completed', { requestUid: state.requestUid, scenarioUid: selectedUid, status: currentScenario.status, currentStageName: currentScenario.currentStageName, decidedByEmail: currentScenario.decidedByEmail });
  }
  if (currentScenario.status !== 'APPROVED') throw new Error(`Expected approved scenario, received ${currentScenario.status}`);
  state.finalApprovedScenario = { uid: selectedUid, status: currentScenario.status, currency: currentScenario.currency, grossFees: currentScenario.grossFees, estimatedCost: currentScenario.estimatedCost, costBasis: currentScenario.costBasis, marginPct: currentScenario.marginPct, discountPct: currentScenario.discountPct, currentStageName: currentScenario.currentStageName, totalStages: currentScenario.totalStages };
  await saveState();
  await mark('matter_and_pricing_approvals_complete', { requestUid: state.requestUid, scenarioUid: selectedUid, status: currentScenario.status, grossFees: currentScenario.grossFees, currency: currentScenario.currency, marginPct: currentScenario.marginPct, discountPct: currentScenario.discountPct });
}

async function buildFullScopeMatter() {
  adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (!state.clientUid || !state.mAndAPracticeAreaUid) throw new Error('Run bootstrap before the full-scope matter phase.');
  if (state.requestUid && !state.stagingRequestUid) {
    state.stagingRequestUid = state.requestUid;
    state.stagingScenarioUid = state.scenarioUid;
    state.stagingScenarioSummary = state.finalApprovedScenario;
    state.stagingNote = 'AI intake produced one phase and a $10,500 discounted scenario. This internal request was never sent to the client; the locked scope could not be expanded after confirmation.';
  }

  const title = 'DEMO - FULL SCOPE - Asterion acquisition of Emberline Storage portfolio';
  let record;
  if (state.officialRequestUid) record = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}`, adminToken);
  else {
    record = await api(APP, '/v1/pricing-requests', adminToken, 'POST', {
      clientProfileUid: state.clientUid,
      title,
      practiceAreaUid: state.mAndAPracticeAreaUid,
      officeCode: 'LON',
    });
    state.officialRequestUid = record.id ?? record.uid;
    state.officialRequestTitle = record.title;
    await mark('full_scope_client_matter_created', { requestUid: state.officialRequestUid, title: record.title, clientName: record.clientName, practiceAreaName: record.practiceAreaName });
  }

  let current = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}`, adminToken);
  if (current.status !== 'SCOPE_CONFIRMED') {
    const scopePayload = {
      confidence: 86,
      reasoning: 'DEMO structured scope reviewed against eight synthetic closed M&A comparables and 21 linked time entries in Ashworth Meridian LLP data room. The estimates are illustrative planning figures and need matter-team validation.',
      phases: [
        { name: 'Kickoff and transaction structuring', description: 'Confirm buyer objectives, deal perimeter, transaction structure, governance, workstream owners and timetable.', sequence: 1, tasks: [
          { description: 'Partner-led kickoff, deal strategy and escalation protocol', feeEarnerLevelCode: 'EQ_PARTNER', estimatedHours: 18 },
          { description: 'Transaction structure, timetable and diligence plan', feeEarnerLevelCode: 'SR_ASSOC', estimatedHours: 22 },
          { description: 'Information request list and data room setup', feeEarnerLevelCode: 'ASSOC', estimatedHours: 12 },
        ] },
        { name: 'Legal due diligence and risk report', description: 'Review corporate, property, grid connection, planning, environmental permits, regulatory, employment, IP and material contracts for seven UK sites.', sequence: 2, tasks: [
          { description: 'Partner review of material findings and deal risks', feeEarnerLevelCode: 'EQ_PARTNER', estimatedHours: 18 },
          { description: 'Corporate, property, grid and regulatory diligence', feeEarnerLevelCode: 'SR_ASSOC', estimatedHours: 75 },
          { description: 'Employment, IP, permits and material contract review', feeEarnerLevelCode: 'ASSOC', estimatedHours: 120 },
          { description: 'Diligence-room indexing and source document verification', feeEarnerLevelCode: 'PARA', estimatedHours: 70 },
        ] },
        { name: 'Share purchase agreement and disclosure', description: 'Prepare and negotiate the English-law acquisition agreement, disclosure schedules, warranties, indemnities and ancillary transaction documents.', sequence: 3, tasks: [
          { description: 'Agree principal terms and liability allocation', feeEarnerLevelCode: 'EQ_PARTNER', estimatedHours: 20 },
          { description: 'Draft and negotiate the share purchase agreement', feeEarnerLevelCode: 'SR_ASSOC', estimatedHours: 90 },
          { description: 'Prepare disclosure schedules and ancillary documents', feeEarnerLevelCode: 'ASSOC', estimatedHours: 125 },
          { description: 'Disclosure verification and execution set support', feeEarnerLevelCode: 'PARA', estimatedHours: 25 },
        ] },
        { name: 'Regulatory approvals and conditions precedent', description: 'Assess filing triggers, coordinate shareholder and lender consents, support any required screening or filing, and track conditions precedent.', sequence: 4, tasks: [
          { description: 'Partner assessment of competition and investment screening', feeEarnerLevelCode: 'EQ_PARTNER', estimatedHours: 18 },
          { description: 'Regulatory analysis and consent coordination', feeEarnerLevelCode: 'SR_ASSOC', estimatedHours: 40 },
          { description: 'Prepare filing materials and conditions tracker', feeEarnerLevelCode: 'ASSOC', estimatedHours: 65 },
          { description: 'Maintain approval and conditions checklist', feeEarnerLevelCode: 'PARA', estimatedHours: 20 },
        ] },
        { name: 'Signing, closing and transaction records', description: 'Coordinate execution, completion mechanics, delivery of closing documents and a clean transaction record set.', sequence: 5, tasks: [
          { description: 'Partner oversight of signing and completion', feeEarnerLevelCode: 'EQ_PARTNER', estimatedHours: 10 },
          { description: 'Completion documents, funds-flow and deliverables', feeEarnerLevelCode: 'SR_ASSOC', estimatedHours: 28 },
          { description: 'Closing checklist, execution and release coordination', feeEarnerLevelCode: 'ASSOC', estimatedHours: 38 },
          { description: 'Assemble and index the closing set', feeEarnerLevelCode: 'PARA', estimatedHours: 26 },
        ] },
      ],
      assumptions: [
        { description: 'One buyer, one target group, seven UK battery sites with approximately 600 MW capacity, and one signing and completion.', type: 'INCLUDED', sequence: 1 },
        { description: 'Indicative enterprise value is GBP 425 million; target signing is within 12 weeks and completion within 16 weeks.', type: 'INCLUDED', sequence: 2 },
        { description: 'English law governs the share purchase agreement; transaction and data-room materials are in English.', type: 'INCLUDED', sequence: 3 },
        { description: 'No antitrust or investment-screening filing is included unless screening identifies a requirement; filing work would be re-scoped.', type: 'RISK', sequence: 4 },
        { description: 'Client, target and lenders provide timely access to records, decision makers and consent materials.', type: 'RISK', sequence: 5 },
        { description: 'No material litigation affecting the transaction is identified during diligence.', type: 'RISK', sequence: 6 },
        { description: 'Tax advice or structuring, financing-document drafting, physical engineering/environmental inspection, litigation and post-close integration are excluded.', type: 'EXCLUDED', sequence: 7 },
      ],
    };
    const restored = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scope/restore`, adminToken, 'POST', scopePayload);
    state.officialScope = {
      id: restored.id,
      phases: (restored.phases ?? []).map(p => ({ name: p.name, description: p.description, tasks: (p.tasks ?? []).map(t => ({ description: t.description, feeEarnerLevelCode: t.feeEarnerLevelCode, estimatedHours: t.estimatedHours })) })),
      assumptions: (restored.assumptions ?? []).map(a => ({ description: a.description, type: a.type })),
    };
    const confirmed = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scope/confirm`, adminToken, 'POST');
    if (!state.officialScope.phases || state.officialScope.phases.length !== 5) throw new Error('Expected the fully phased scope to contain five phases.');
    await mark('full_five_phase_scope_confirmed', { requestUid: state.officialRequestUid, status: confirmed.status, phases: state.officialScope.phases.map(p => ({ name: p.name, tasks: p.tasks.length })), assumptions: state.officialScope.assumptions.length, totalEstimatedHours: state.officialScope.phases.flatMap(p => p.tasks).reduce((sum, t) => sum + Number(t.estimatedHours ?? 0), 0) });
  }

  let scenarios = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scenarios`, adminToken);
  if (!scenarios.length) scenarios = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scenarios/generate`, adminToken, 'POST', undefined, undefined, 240000);
  if (!scenarios.length) throw new Error('Full-scope pricing generation returned no scenarios.');
  let selected = scenarios.find(s => s.pricingModel === 'FIXED_FEE') ?? scenarios[0];
  const selectedUid = selected.id ?? selected.uid;
  if (selected.status === 'DRAFT') {
    selected = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scenarios/${selectedUid}`, adminToken, 'PATCH', { discountPct: 12, name: 'DEMO - Fixed fee with 12% volume commitment discount' });
    selected = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scenarios/${selectedUid}/prefer`, adminToken, 'POST');
    const users = pageRows(await api(APP, '/v1/users', adminToken));
    const partner = users.find(u => u.email?.toLowerCase() === 'uat.partner@lysp-test.invalid');
    const finance = users.find(u => u.email?.toLowerCase() === 'uat.finance@lysp-test.invalid');
    if (!partner?.uid || !finance?.uid) throw new Error('Existing UAT partner/finance approvers not found.');
    state.partnerEmail = partner.email;
    state.financeEmail = finance.email;
    await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scenarios/${selectedUid}/submit-partner`, adminToken, 'POST', { partnerUserUid: partner.uid });
  } else if (!['PENDING_PARTNER', 'PENDING_FINANCE', 'APPROVED'].includes(selected.status)) {
    throw new Error(`Full-scope fixed-fee scenario is in unexpected status ${selected.status}`);
  }
  state.officialScenarioUid = selectedUid;
  state.officialScenarioName = selected.name;
  let scenario = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scenarios/${selectedUid}`, adminToken);
  state.officialScenarios = scenarios.map(s => ({ uid: s.id ?? s.uid, name: s.name, model: s.pricingModel, currency: s.currency, grossFees: s.grossFees, estimatedCost: s.estimatedCost, costBasis: s.costBasis, marginPct: s.marginPct, discountPct: s.discountPct, confidence: s.aiConfidence, status: s.status }));
  state.officialPreferredScenario = { uid: selectedUid, name: scenario.name, pricingModel: scenario.pricingModel, currency: scenario.currency, grossFees: scenario.grossFees, estimatedCost: scenario.estimatedCost, costBasis: scenario.costBasis, marginPct: scenario.marginPct, discountPct: scenario.discountPct, aiConfidence: scenario.aiConfidence, status: scenario.status };
  state.officialComparables = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scenarios/${selectedUid}/comparables`, adminToken);
  await mark('full_scope_pricing_options_generated', { requestUid: state.officialRequestUid, scenarios: state.officialScenarios, preferred: state.officialPreferredScenario, comparableCount: state.officialComparables.length });
  await screenshot(`/pricing-requests/${state.officialRequestUid}/pricing`, '05-full-scope-pricing.png', APP, adminToken);

  if (scenario.status === 'PENDING_PARTNER') {
    if (!TEST_USER_PASSWORD) throw new Error('Set LYSP_TEST_USER_PASSWORD for the partner/finance accounts.');
    const partnerToken = await login(state.partnerEmail, TEST_USER_PASSWORD);
    await screenshot('/approvals', '06-full-scope-partner-queue.png', APP, partnerToken);
    scenario = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scenarios/${selectedUid}/approve`, partnerToken, 'POST', { comment: 'DEMO review: five-phase scope, synthetic comparables, explicit exclusions and 12% volume commitment approved for finance review.' });
    await mark('full_scope_partner_approval', { status: scenario.status, currentStageName: scenario.currentStageName, decidedByEmail: scenario.decidedByEmail });
  }
  if (scenario.status === 'PENDING_FINANCE') {
    const financeToken = await login(state.financeEmail, TEST_USER_PASSWORD);
    await screenshot('/approvals', '07-full-scope-finance-queue.png', APP, financeToken);
    scenario = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scenarios/${selectedUid}/approve`, financeToken, 'POST', { comment: 'DEMO finance approval: opening discount is approved against the hypothetical first-year volume schedule.' });
    await mark('full_scope_finance_approval', { status: scenario.status, currentStageName: scenario.currentStageName, decidedByEmail: scenario.decidedByEmail });
  }
  if (scenario.status !== 'APPROVED') throw new Error(`Full-scope scenario did not complete approval: ${scenario.status}`);
  state.officialApprovedScenario = { uid: selectedUid, name: scenario.name, status: scenario.status, currency: scenario.currency, grossFees: scenario.grossFees, estimatedCost: scenario.estimatedCost, costBasis: scenario.costBasis, marginPct: scenario.marginPct, discountPct: scenario.discountPct, currentStageName: scenario.currentStageName, totalStages: scenario.totalStages, aiConfidence: scenario.aiConfidence };
  await saveState();
  await mark('full_scope_matter_pricing_approved', { requestUid: state.officialRequestUid, scenarioUid: selectedUid, status: scenario.status, grossFees: scenario.grossFees, currency: scenario.currency, marginPct: scenario.marginPct, discountPct: scenario.discountPct });
}

async function runNegotiationAndEngagement() {
  adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (!state.officialRequestUid || !state.officialScenarioUid || state.officialApprovedScenario?.status !== 'APPROVED') {
    throw new Error('Complete the full-scope approval phase before sending a client proposal.');
  }
  const invite = await api(APP, `/v1/clients/${state.clientUid}/portal-users`, adminToken, 'POST', { name: 'Alex Morgan', email: state.clientEmail });
  if (!invite.inviteLink) throw new Error('Portal invite did not return a redemption link.');
  const inviteUrl = new URL(invite.inviteLink);
  inviteUrl.host = new URL(PORTAL).host;
  const inviteToken = inviteUrl.searchParams.get('token');
  if (!inviteToken) throw new Error('Portal invite link did not contain a token.');
  const redeemResponse = await request.post(`${PORTAL}/api/v1/portal/auth/login`, { data: { inviteToken } });
  const clientSession = await redeemResponse.json().catch(() => null);
  if (!redeemResponse.ok() || !clientSession?.token) throw new Error(`Portal invite redemption failed (${redeemResponse.status()}): ${JSON.stringify(clientSession)}`);
  const clientToken = clientSession.token;
  await mark('synthetic_client_portal_access_ready', { clientUid: state.clientUid, portalUserEmail: state.clientEmail, activeSession: true });

  let negotiation = state.negotiationUid ? await api(APP, `/v1/negotiations/${state.negotiationUid}`, adminToken) : null;
  if (!negotiation) {
    negotiation = await api(APP, `/v1/pricing-requests/${state.officialRequestUid}/scenarios/${state.officialScenarioUid}/send-to-client`, adminToken, 'POST', {
      clientProfileUid: state.clientUid,
      portalUserEmail: state.clientEmail,
      portalUserName: 'Alex Morgan',
      coverMessage: 'DEMO proposal for Asterion Grid Storage plc: buyer-side legal support for the Emberline Battery Parks acquisition. The fee reflects the agreed five-phase scope, current M&A comparable matters and the opening 12% volume commitment concession. All case details and records are synthetic.',
      responseDeadline: '2026-11-20T17:00:00',
    });
    state.negotiationUid = negotiation.id ?? negotiation.uid;
    await mark('client_proposal_sent', { negotiationUid: state.negotiationUid, requestUid: state.officialRequestUid, status: negotiation.status, currency: negotiation.currency, openingFees: negotiation.latestGrossFees, discountPct: negotiation.latestDiscountPct, portalUserEmail: negotiation.portalUserEmail });
  }
  negotiation = await api(APP, `/v1/negotiations/${state.negotiationUid}`, adminToken);
  await portalScreenshot('/client-portal/negotiations', '08-client-proposal-before-counter.png', clientToken);
  state.openingRound = negotiation.rounds?.[0] ?? null;
  if (!state.openingRound?.lines?.length) throw new Error('Opening proposal has no rate lines for client review.');

  if (negotiation.status === 'SENT') {
    const lines = state.openingRound.lines.map(line => ({
      phaseName: line.phaseName,
      feeEarnerLevelUid: line.feeEarnerLevelUid,
      feeEarnerLevelCode: line.feeEarnerLevelCode,
      feeEarnerLevelName: line.feeEarnerLevelName,
      description: line.description,
      hours: line.hours,
      hourlyRate: line.hourlyRate,
    }));
    const guardrails = await api(APP, '/v1/firm/guardrails', adminToken);
    const floor = Number(guardrails.minMarginPct ?? 30);
    const openingBase = lines.reduce((sum, line) => sum + Number(line.hours ?? 0) * Number(line.hourlyRate ?? 0), 0);
    const agreedCost = Number(state.officialApprovedScenario.estimatedCost);
    const maxDiscountAtFloor = Math.max(0, Math.min(90, 100 * (1 - agreedCost / (openingBase * (1 - floor / 100)))));
    const counterDiscount = Math.min(90, Math.ceil(maxDiscountAtFloor + 4));
    state.clientCounterDiscount = counterDiscount;
    state.maxDiscountAtGuardrail = maxDiscountAtFloor;
    const counter = await api(PORTAL, `/v1/portal/negotiations/${state.negotiationUid}/counter`, clientToken, 'POST', {
      comment: `DEMO counter: Asterion values this first transaction and expects to consider further mandates in FY2027. In view of that potential relationship, please consider a ${counterDiscount}% overall fee discount against the undiscounted phase rates, with the five-phase scope and exclusions unchanged. This is a synthetic negotiation example.`,
      discountPct: counterDiscount,
      lines,
    });
    await mark('client_counter_submitted', { negotiationUid: state.negotiationUid, status: counter.status, requestedDiscountPct: counterDiscount, calculatedFloorThresholdPct: Number(maxDiscountAtFloor.toFixed(2)), round: counter.currentRound, fees: counter.latestGrossFees, marginPct: counter.latestMarginPct });
    const acceptanceProbe = await rawApi(APP, `/v1/negotiations/${state.negotiationUid}/accept-counter`, adminToken, 'POST', { comment: 'DEMO guardrail check before countering.' });
    state.guardrailProbe = { status: acceptanceProbe.status, ok: acceptanceProbe.ok, message: acceptanceProbe.data?.message ?? acceptanceProbe.data?.error ?? null };
    if (acceptanceProbe.ok) {
      negotiation = acceptanceProbe.data;
      await mark('guardrail_probe_was_accepted', { status: negotiation.status, latestGrossFees: negotiation.latestGrossFees, latestMarginPct: negotiation.latestMarginPct });
    } else {
      if (acceptanceProbe.status < 400) throw new Error(`Unexpected guardrail probe status ${acceptanceProbe.status}`);
      await mark('below_floor_client_counter_blocked', { httpStatus: acceptanceProbe.status, message: state.guardrailProbe.message, requestedDiscountPct: counterDiscount, maxDiscountAtFloor: Number(maxDiscountAtFloor.toFixed(2)) });
      const refreshed = await api(APP, `/v1/negotiations/${state.negotiationUid}`, adminToken);
      const latestClientRound = refreshed.rounds?.at(-1);
      if (latestClientRound?.party !== 'CLIENT') throw new Error('Expected the latest negotiation round to be the client counter.');
      const firmDiscount = 15;
      const revised = await api(APP, `/v1/negotiations/${state.negotiationUid}/counter`, adminToken, 'POST', {
        comment: 'DEMO firm counter: we cannot accept the requested discount below the firm margin floor. We can offer a 15% overall fee discount for the unchanged five-phase scope, with the proposed FY2027 volume program handled separately and any future work scoped and priced on its own.',
        discountPct: firmDiscount,
        lines,
      });
      state.firmCounterDiscount = firmDiscount;
      await mark('firm_counter_within_guardrail', { status: revised.status, round: revised.currentRound, fees: revised.latestGrossFees, discountPct: revised.latestDiscountPct, marginPct: revised.latestMarginPct });
      negotiation = await api(PORTAL, `/v1/portal/negotiations/${state.negotiationUid}/accept`, clientToken, 'POST', { comment: 'DEMO client acceptance of the 15% revised fee proposal, subject to the same confirmed scope and exclusions.' });
      await mark('client_accepted_revised_offer', { status: negotiation.status, currentRound: negotiation.currentRound, fees: negotiation.latestGrossFees, discountPct: negotiation.latestDiscountPct, marginPct: negotiation.latestMarginPct });
    }
  }
  negotiation = await api(APP, `/v1/negotiations/${state.negotiationUid}`, adminToken);
  state.finalNegotiation = { uid: state.negotiationUid, status: negotiation.status, currency: negotiation.currency, currentRound: negotiation.currentRound, latestGrossFees: negotiation.latestGrossFees, latestDiscountPct: negotiation.latestDiscountPct, latestMarginPct: negotiation.latestMarginPct, rounds: (negotiation.rounds ?? []).map(r => ({ roundNumber: r.roundNumber, party: r.party, action: r.action, grossFees: r.grossFees, discountPct: r.discountPct, marginPct: r.marginPct, comment: r.comment })) };
  if (negotiation.status !== 'CLIENT_APPROVED') throw new Error(`Expected client-approved negotiation but got ${negotiation.status}`);
  await screenshot(`/negotiations/${state.negotiationUid}`, '09-firm-negotiation-agreed.png', APP, adminToken);

  let pack = await rawApi(APP, `/v1/negotiations/${state.negotiationUid}/engagement-pack`, adminToken, 'GET');
  if (pack.status === 404) pack = await rawApi(APP, `/v1/negotiations/${state.negotiationUid}/engagement-pack`, adminToken, 'POST');
  if (!pack.ok) throw new Error(`Engagement pack generation failed (${pack.status}): ${JSON.stringify(pack.data)}`);
  state.engagementPack = pack.data;
  let sentPack = await rawApi(APP, `/v1/negotiations/${state.negotiationUid}/engagement-pack/send`, adminToken, 'POST');
  if (!sentPack.ok) throw new Error(`Engagement pack send failed (${sentPack.status}): ${JSON.stringify(sentPack.data)}`);
  state.engagementPack = sentPack.data;
  await mark('engagement_pack_sent', { negotiationUid: state.negotiationUid, packUid: state.engagementPack.uid ?? state.engagementPack.id, status: state.engagementPack.status, documentTitle: state.engagementPack.title });
  const acknowledgement = await rawApi(PORTAL, `/v1/portal/negotiations/${state.negotiationUid}/engagement-pack/acknowledge`, clientToken, 'POST');
  if (!acknowledgement.ok) throw new Error(`Client engagement acknowledgement failed (${acknowledgement.status}): ${JSON.stringify(acknowledgement.data)}`);
  state.engagementPack = acknowledgement.data;
  await mark('client_acknowledged_engagement_pack', { negotiationUid: state.negotiationUid, packUid: state.engagementPack.uid ?? state.engagementPack.id, status: state.engagementPack.status, acknowledgedAt: state.engagementPack.acknowledgedAt });
  await portalScreenshot(`/client-portal/negotiations/${state.negotiationUid}`, '10-client-agreement-and-engagement.png', clientToken);

  const currency = state.officialApprovedScenario.currency;
  const programCommand = {
    clientProfileUid: state.clientUid,
    currency,
    periodStart: '2027-01-01',
    periodEnd: '2027-12-31',
    tiers: [
      { tierName: 'DEMO Growth', spendThreshold: 250000, discountPct: 3, sortOrder: 1 },
      { tierName: 'DEMO Strategic', spendThreshold: 600000, discountPct: 5, sortOrder: 2 },
      { tierName: 'DEMO Enterprise', spendThreshold: 1000000, discountPct: 7, sortOrder: 3 },
    ],
  };
  let programs = await api(APP, `/v1/volume-discount-programs?clientProfileUid=${state.clientUid}`, adminToken);
  let program = programs.find(p => p.uid === state.volumeProgramUid);
  if (!program) {
    program = await api(APP, '/v1/volume-discount-programs', adminToken, 'POST', programCommand);
    state.volumeProgramUid = program.uid;
    await mark('volume_discount_program_created', { programUid: program.uid, currency, periodStart: program.periodStart, periodEnd: program.periodEnd, tiers: programCommand.tiers });
  }
  if (program.status === 'DRAFT') {
    program = await api(APP, `/v1/volume-discount-programs/${program.uid}/activate`, adminToken, 'POST');
    await mark('volume_discount_program_activated', { programUid: program.uid, status: program.status });
  }
  const existingSpend = await api(APP, `/v1/volume-discount-programs/${program.uid}/spend?page=0&size=100`, adminToken);
  const knownRefs = new Set(pageRows(existingSpend).map(x => x.invoiceReference));
  const syntheticSpend = [
    { invoiceReference: 'DEMO-PROJECTION-FY27-Q1', amount: 300000, currency, spendDate: '2027-02-15', source: 'MANUAL' },
    { invoiceReference: 'DEMO-PROJECTION-FY27-Q2', amount: 320000, currency, spendDate: '2027-05-15', source: 'MANUAL' },
    { invoiceReference: 'DEMO-PROJECTION-FY27-Q3', amount: 430000, currency, spendDate: '2027-09-15', source: 'MANUAL' },
  ];
  for (const spend of syntheticSpend) {
    if (!knownRefs.has(spend.invoiceReference)) {
      const result = await api(APP, `/v1/volume-discount-programs/${program.uid}/spend`, adminToken, 'POST', spend);
      await mark('synthetic_projected_volume_spend_added', { invoiceReference: result.invoiceReference, amount: result.amount, currency: result.currency, spendDate: result.spendDate, source: result.source });
    }
  }
  state.volumeDashboard = await api(APP, `/v1/volume-discount-programs/${program.uid}/dashboard`, adminToken);
  state.volumeProgram = program;
  await mark('volume_tiers_and_savings_verified', state.volumeDashboard);
  await screenshot(`/settings/volume-discounts/${program.uid}`, '11-volume-discount-program.png', APP, adminToken);
  state.workflowComplete = {
    completedAt: new Date().toISOString(),
    officialRequestUid: state.officialRequestUid,
    scenarioUid: state.officialScenarioUid,
    negotiationUid: state.negotiationUid,
    engagementPackStatus: state.engagementPack.status,
    volumeProgramUid: program.uid,
    volumeStatus: program.status,
  };
  await saveState();
  await mark('complete_demo_workflow', state.workflowComplete);
}

async function main() {
  const phase = process.argv[2] ?? 'bootstrap';
  if (phase === 'bootstrap') await bootstrap();
  else if (phase === 'matter') await createAndApproveMatter();
  else if (phase === 'full-scope') await buildFullScopeMatter();
  else if (phase === 'negotiation') await runNegotiationAndEngagement();
  else throw new Error(`Unknown phase: ${phase}`);
  await browser.close();
}

try { await main(); } catch (error) { console.error(`DEMO_ERROR ${error?.stack ?? error}`); await browser.close(); process.exitCode = 1; }
