import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const app = process.env.PLAYWRIGHT_BASE_URL ?? 'https://app.lysp.ai';
const portal = process.env.LYSP_PORTAL_BASE_URL ?? 'https://client.lysp.ai';
const email = process.env.LYSP_ADMIN_EMAIL;
const password = process.env.LYSP_ADMIN_PASSWORD;
if (!email || !password) throw new Error('Set LYSP_ADMIN_EMAIL and LYSP_ADMIN_PASSWORD');

const outDir = path.resolve('test-results/demo-journey');
await fs.mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const req = context.request;
const loginRes = await req.post(`${app}/api/v1/auth/login`, { data: { email, password } });
const loginData = await loginRes.json().catch(() => null);
if (!loginRes.ok() || !loginData?.token) throw new Error(`Admin login failed (${loginRes.status()})`);
const token = loginData.token;
const api = async (url, method = 'GET', body, extraHeaders = {}) => {
  const response = await req.fetch(url.startsWith('http') ? url : `${app}/api${url}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...extraHeaders },
    ...(body !== undefined ? { data: body } : {}),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok()) throw new Error(`${method} ${url} failed (${response.status()}): ${JSON.stringify(data)}`);
  return data;
};

await page.goto(`${app}/login`, { waitUntil: 'networkidle' });
await page.evaluate(t => localStorage.setItem('token', t), token);
await page.goto(`${app}/dashboard`, { waitUntil: 'networkidle' });
await page.waitForTimeout(3500);
console.log('UI_DASHBOARD', JSON.stringify({ url: page.url(), title: await page.title(), body: (await page.locator('body').innerText()).slice(0, 700) }));
await page.goto(`${app}/settings/data-room`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(8000);
await page.screenshot({ path: path.join(outDir, 'data-room-before.png'), fullPage: true });

const readSummary = await api('/v1/data-room/summary');
const datasetsResponse = await api('/v1/data-room/datasets?page=0&size=100');
const clientsResponse = await api('/v1/clients?page=0&size=100');
const requestsResponse = await api('/v1/pricing-requests?page=0&size=100');
const areasResponse = await api('/v1/practice-areas?page=0&size=100');
const matrix = await api('/v1/firm/approval-matrix');
const shape = x => Array.isArray(x) ? x : x?.content ?? x?.items ?? [];
const report = {
  baseUrl: app,
  summary: readSummary,
  datasets: shape(datasetsResponse).map(d => ({ uid: d.uid, name: d.name, category: d.category, totalRecords: d.totalRecords, status: d.status })),
  clients: shape(clientsResponse).map(c => ({ uid: c.id ?? c.uid, name: c.name, tier: c.tier, type: c.type })),
  requests: shape(requestsResponse).map(r => ({ uid: r.id ?? r.uid, title: r.title, clientName: r.clientName, status: r.status })),
  practiceAreas: shape(areasResponse).map(a => ({ uid: a.uid ?? a.id, code: a.code, name: a.name })),
  approvalMatrix: matrix,
  screenshot: path.resolve(outDir, 'data-room-before.png'),
  generatedAt: new Date().toISOString(),
};
await fs.writeFile(path.join(outDir, 'recon.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ summary: report.summary, datasets: report.datasets, clients: report.clients.length, requests: report.requests.slice(-6), practiceAreas: report.practiceAreas, approvalMatrix: report.approvalMatrix, screenshot: report.screenshot }, null, 2));
await browser.close();
