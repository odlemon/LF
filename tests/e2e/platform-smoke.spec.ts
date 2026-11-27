import { test, expect } from '@playwright/test';

test('firm workspace login is reachable', async ({ page }) => {
  const email = process.env.LYSP_ADMIN_EMAIL;
  const password = process.env.LYSP_ADMIN_PASSWORD;

  test.skip(!email || !password, 'Set LYSP_ADMIN_EMAIL and LYSP_ADMIN_PASSWORD for authenticated checks');

  await page.goto('/login');
  await page.getByLabel(/email/i).fill(email!);
  await page.locator('input[type="password"]').fill(password!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();

  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByText(/good morning/i)).toBeVisible();
});

test('client portal login page is reachable', async ({ page }) => {
  const portal = process.env.LYSP_PORTAL_BASE_URL ?? 'https://client.lysp.ai';
  await page.goto(`${portal}/client-login`);
  await expect(page).toHaveURL(/client-login/);
  await expect(page.getByLabel(/email/i)).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();
});

test('partner sees the firm review workspace without admin settings', async ({ page }) => {
  const email = process.env.LYSP_PARTNER_EMAIL;
  const password = process.env.LYSP_PARTNER_PASSWORD;
  test.skip(!email || !password, 'Set LYSP_PARTNER_EMAIL and LYSP_PARTNER_PASSWORD');

  await page.goto('/login');
  await page.getByLabel(/email/i).fill(email!);
  await page.locator('input[type="password"]').fill(password!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/approvals');
  await expect(page.getByRole('heading', { name: 'Approvals', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: /firm profile|users|roles/i })).toHaveCount(0);
});

test('client can sign in to the separate portal', async ({ page }) => {
  const email = process.env.LYSP_CLIENT_EMAIL;
  const password = process.env.LYSP_CLIENT_PASSWORD;
  test.skip(!email || !password, 'Set LYSP_CLIENT_EMAIL and LYSP_CLIENT_PASSWORD');

  await page.goto('https://client.lysp.ai/client-login');
  await page.getByLabel(/email/i).fill(email!);
  await page.locator('input[type="password"]').fill(password!);
  await page.getByRole('button', { name: /sign in/i, exact: true }).click();
  await expect(page).toHaveURL(/client-portal\/dashboard/);
  await expect(page.getByText(/helix therapeutics/i)).toBeVisible();
});

test('admin can open approvals and negotiations', async ({ page }) => {
  const email = process.env.LYSP_ADMIN_EMAIL;
  const password = process.env.LYSP_ADMIN_PASSWORD;
  test.skip(!email || !password, 'Set LYSP_ADMIN_EMAIL and LYSP_ADMIN_PASSWORD');

  await page.goto('/login');
  await page.getByLabel(/email/i).fill(email!);
  await page.locator('input[type="password"]').fill(password!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/approvals');
  await expect(page.getByRole('heading', { name: 'Approvals', level: 1 })).toBeVisible();
  await page.goto('/negotiations');
  await expect(page.getByRole('heading', { name: 'Negotiations', level: 1 })).toBeVisible();
});

test('limited UAT user can reach only permitted workspace routes', async ({ page }) => {
  const email = process.env.LYSP_UAT_LIMITED_EMAIL;
  const password = process.env.LYSP_UAT_LIMITED_PASSWORD;
  test.skip(!email || !password, 'Set LYSP_UAT_LIMITED_EMAIL and LYSP_UAT_LIMITED_PASSWORD');

  await page.goto('/login');
  await page.getByLabel(/email/i).fill(email!);
  await page.locator('input[type="password"]').fill(password!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/clients');
  await expect(page.getByRole('heading', { name: 'Clients', level: 1 })).toBeVisible();
  await page.goto('/settings/users');
  await expect(page).toHaveURL(/settings\/users/);
  await expect(page.getByText(/access denied|not authorized|forbidden/i)).toBeVisible();
});

test('provision isolated partner, finance and client portal UAT personas', async ({ page }) => {
  const email = process.env.LYSP_ADMIN_EMAIL;
  const password = process.env.LYSP_ADMIN_PASSWORD;
  const testPassword = process.env.LYSP_TEST_USER_PASSWORD;
  test.skip(!email || !password || !testPassword, 'Set admin and UAT test credentials in environment');
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(email!);
  await page.locator('input[type="password"]').fill(password!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  const provisioned = await page.evaluate(async (newPassword) => {
    const token = localStorage.getItem('token')!;
    const call = async (path: string, method = 'GET', body?: unknown) => {
      const response = await fetch(path, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(`${method} ${path} failed (${response.status}): ${JSON.stringify(data)}`);
      return data;
    };
    const users: any[] = await call('/api/v1/users');
    const roles: any[] = await call('/api/v1/roles');
    const clientResponse: any = await call('/api/v1/clients');
    const clients: any[] = Array.isArray(clientResponse)
      ? clientResponse
      : (clientResponse?.content ?? clientResponse?.data ?? clientResponse?.items ?? []);
    const roleUid = (name: string) => roles.find(r => r.name === name)?.uid;
    const createOrGet = async (role: string, email: string, firstName: string, lastName: string) => {
      let user = users.find(u => u.email?.toLowerCase() === email.toLowerCase());
      if (!user) user = await call('/api/v1/users', 'POST', { email, firstName, lastName, password: newPassword });
      const currentRoles = (user.roles ?? []).map((r: any) => r.name);
      if (!currentRoles.includes(role)) await call(`/api/v1/users/${user.uid}/roles/${roleUid(role)}`, 'POST');
      return { uid: user.uid, email, role };
    };
    const partner = await createOrGet('PARTNER', 'uat.partner@lysp-test.invalid', 'UAT Partner', 'Reviewer');
    const finance = await createOrGet('FINANCE', 'uat.finance@lysp-test.invalid', 'UAT Finance', 'Reviewer');
    const client = clients.find(c => /Vantage Technologies/i.test(c.name ?? c.clientName ?? ''));
    if (!client) throw new Error('Vantage test client was not found');
    const clientUid = client.id ?? client.uid;
    const portalUser = await call(`/api/v1/clients/${clientUid}/portal-users`, 'POST', {
      name: 'UAT Client Reviewer', email: 'uat.client@lysp-test.invalid',
    });
    return { partner, finance, portal: { uid: portalUser.uid, email: portalUser.email, inviteLink: portalUser.inviteLink } };
  }, testPassword!);
  expect(provisioned.portal.inviteLink).toBeTruthy();
  await page.goto(provisioned.portal.inviteLink);
  await expect(page).toHaveURL(/client-portal\/dashboard/);
  console.log('UAT_PERSONAS_PROVISIONED', JSON.stringify({ ...provisioned, portal: { ...provisioned.portal, inviteLink: '[redacted bearer link]' } }));
});

test('newly provisioned partner and finance accounts can enter their approval workspace', async ({ page }) => {
  test.setTimeout(120_000);
  const testPassword = process.env.LYSP_TEST_USER_PASSWORD;
  test.skip(!testPassword, 'Set LYSP_TEST_USER_PASSWORD');
  for (const [email, route] of [
    ['uat.partner@lysp-test.invalid', '/approvals'],
    ['uat.finance@lysp-test.invalid', '/approvals'],
  ]) {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(email);
    await page.locator('input[type="password"]').fill(testPassword!);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/dashboard/);
    await page.goto(route);
    await expect(page.getByRole('heading', { name: 'Approvals', level: 1 })).toBeVisible();
    await page.evaluate(() => localStorage.clear());
  }
});

test('UAT journey: partner approves and client accepts proposal', async ({ page, request }) => {
  test.setTimeout(180_000);
  const adminEmail = process.env.LYSP_ADMIN_EMAIL!;
  const adminPassword = process.env.LYSP_ADMIN_PASSWORD!;
  const testPassword = process.env.LYSP_TEST_USER_PASSWORD!;
  test.skip(!adminEmail || !adminPassword || !testPassword);
  const api = async (base: string, path: string, token: string, method = 'GET', data?: unknown) => {
    const response = await request.fetch(`${base}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      ...(data ? { data } : {}),
    });
    const body = await response.json().catch(() => null);
    expect(response.status(), `${method} ${path}: ${JSON.stringify(body)}`).toBeLessThan(300);
    return body;
  };
  const app = 'https://app.lysp.ai';
  const loginToken = async (email: string, password: string) => {
    const response = await request.post(`${app}/api/v1/auth/login`, { data: { email, password } });
    const data: any = await response.json();
    expect(response.status(), `Login for ${email}: ${JSON.stringify({ status: response.status(), message: data.message })}`).toBe(200);
    return data.token as string;
  };
  const adminToken = await loginToken(adminEmail, adminPassword);
  const requestRecord = await api(app, '/api/v1/pricing-requests/0S53K65CZ3X7V', adminToken);
  expect(requestRecord, 'Previously confirmed Vantage UAT request').toBeTruthy();
  const requestUid = requestRecord.uid ?? requestRecord.id;
  const scenarios: any[] = await api(app, `/api/v1/pricing-requests/${requestUid}/scenarios`, adminToken);
  const scenario = scenarios.find(s => s.status === 'DRAFT') ?? scenarios[0];
  expect(scenario).toBeTruthy();
  const scenarioUid = scenario.uid ?? scenario.id;
  const users: any[] = await api(app, '/api/v1/users', adminToken);
  const partner = users.find(u => u.email === 'uat.partner@lysp-test.invalid');
  const finance = users.find(u => u.email === 'uat.finance@lysp-test.invalid');
  const clients: any = await api(app, '/api/v1/clients', adminToken);
  const client = (Array.isArray(clients) ? clients : clients.content ?? []).find((c: any) => /Vantage Technologies/i.test(c.name));
  expect(partner?.uid).toBeTruthy();
  expect(finance?.uid).toBeTruthy();
  expect(client?.id ?? client?.uid).toBeTruthy();
  if (scenario.status === 'DRAFT') {
    if (!scenario.preferred && !scenario.isPreferred) {
      await api(app, `/api/v1/pricing-requests/${requestUid}/scenarios/${scenarioUid}/prefer`, adminToken, 'POST');
    }
    await api(app, `/api/v1/pricing-requests/${requestUid}/scenarios/${scenarioUid}/submit-partner`, adminToken, 'POST', { partnerUserUid: partner.uid });
  } else {
    expect(['PENDING_PARTNER', 'PENDING_FINANCE', 'APPROVED']).toContain(scenario.status);
  }
  let partnerToken: string | undefined;
  let currentStatus = scenario.status;
  if (currentStatus === 'DRAFT' || currentStatus === 'PENDING_PARTNER') {
    partnerToken = await loginToken(partner.email, testPassword);
    await page.goto(app);
    await page.evaluate(token => localStorage.setItem('token', token), partnerToken);
    await page.goto(`${app}/dashboard`);
    await page.goto(`${app}/approvals`);
    await expect(page.getByRole('heading', { name: 'Approvals', level: 1 })).toBeVisible();
    const decision: any = await api(app, `/api/v1/pricing-requests/${requestUid}/scenarios/${scenarioUid}/approve`, partnerToken, 'POST', { comment: 'UAT partner approval' });
    currentStatus = decision.status;
  }
  let financeToken: string | undefined;
  if (currentStatus === 'PENDING_FINANCE') {
    financeToken = await loginToken(finance.email, testPassword);
    await page.goto(app);
    await page.evaluate(token => localStorage.setItem('token', token), financeToken);
    await page.goto(`${app}/dashboard`);
    await page.goto(`${app}/approvals`);
    await expect(page.getByRole('heading', { name: 'Approvals', level: 1 })).toBeVisible();
    const decision: any = await api(app, `/api/v1/pricing-requests/${requestUid}/scenarios/${scenarioUid}/approve`, financeToken, 'POST', { comment: 'UAT finance approval' });
    currentStatus = decision.status;
  }
  expect(currentStatus).toBe('APPROVED');

  const existingNegotiations: any[] = await api(app, '/api/v1/negotiations', adminToken);
  let negotiation = existingNegotiations.find(n => (n.scenarioUid ?? n.referenceId) === scenarioUid);
  if (!negotiation) {
    negotiation = await api(app, `/api/v1/pricing-requests/${requestUid}/scenarios/${scenarioUid}/send-to-client`, partnerToken ?? financeToken ?? adminToken, 'POST', {
      clientProfileUid: client.id ?? client.uid,
      portalUserEmail: 'uat.client@lysp-test.invalid',
      portalUserName: 'UAT Client Reviewer',
      coverMessage: 'UAT proposal for the Vantage pricing workflow.',
    });
  }
  const negotiationUid = negotiation.uid ?? negotiation.id;
  expect(negotiationUid).toBeTruthy();
  await page.goto(`${app}/clients/${client.id ?? client.uid}`);
  const invite = await api(app, `/api/v1/clients/${client.id ?? client.uid}/portal-users`, adminToken, 'POST', { name: 'UAT Client Reviewer', email: 'uat.client@lysp-test.invalid' });
  expect(invite.inviteLink).toBeTruthy();
  const portalInviteUrl = new URL(invite.inviteLink);
  portalInviteUrl.host = 'client.lysp.ai';
  const inviteToken = portalInviteUrl.searchParams.get('token');
  expect(inviteToken).toBeTruthy();
  const portalLogin = await request.post('https://client.lysp.ai/api/v1/portal/auth/login', { data: { inviteToken } });
  const portalSession: any = await portalLogin.json();
  expect(portalLogin.status(), JSON.stringify({ status: portalLogin.status(), message: portalSession.message })).toBe(200);
  const clientToken = portalSession.token as string;
  await page.goto('https://client.lysp.ai/client-login');
  await page.evaluate(token => localStorage.setItem('token', token), clientToken);
  await page.goto('https://client.lysp.ai/client-portal/dashboard');
  await expect(page).toHaveURL(/client-portal\/dashboard/);
  const portalItems: any[] = await api('https://client.lysp.ai', '/api/v1/portal/negotiations', clientToken);
  console.log('PORTAL_UAT_NEGOTIATIONS', JSON.stringify(portalItems.map(n => ({ id: n.id, scenarioUid: n.scenarioUid, title: n.matterTitle, status: n.status }))));
  await page.goto('https://client.lysp.ai/client-portal/negotiations');
  await expect(page.getByRole('heading', { name: 'Fee proposals', level: 1 })).toBeVisible();
  await expect(page.getByText(/TEST - Platform exploration - Vantage pricing review/i).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/uat-client-proposals.png' });
  const portalItem = portalItems.find(n => n.scenarioUid === scenarioUid) ?? portalItems.find(n => (n.uid ?? n.id) === negotiationUid);
  expect(portalItem).toBeTruthy();
  const accepted = portalItem.status === 'CLIENT_APPROVED'
    ? portalItem
    : await api('https://client.lysp.ai', `/api/v1/portal/negotiations/${negotiationUid}/accept`, clientToken, 'POST', { comment: 'UAT client acceptance' });
  expect(accepted.status).toMatch(/CLIENT_APPROVED|AGREED/);
  await page.goto('https://client.lysp.ai/client-portal/negotiations');
  await expect(page.getByText(/TEST - Platform exploration - Vantage pricing review/i).first()).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: 'test-results/uat-client-final.png' });
  console.log('UAT_JOURNEY_COMPLETE', JSON.stringify({ requestUid, scenarioUid, partner: partner.email, finance: finance.email, negotiationUid, finalStatus: accepted.status }));
});

test('capture final approval matrix and decision trail', async ({ page, request }) => {
  const email = process.env.LYSP_ADMIN_EMAIL!;
  const password = process.env.LYSP_ADMIN_PASSWORD!;
  test.skip(!email || !password);
  const login = await request.post('https://app.lysp.ai/api/v1/auth/login', { data: { email, password } });
  const auth: any = await login.json();
  expect(login.status()).toBe(200);
  await page.goto('https://app.lysp.ai/login');
  await page.evaluate(token => localStorage.setItem('token', token), auth.token);
  await page.goto('https://app.lysp.ai/approvals');
  await expect(page.getByRole('heading', { name: 'Approvals', level: 1 })).toBeVisible();
  await expect(page.getByText(/TEST - Platform exploration - Vantage pricing review/i).first()).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: 'test-results/uat-approvals-final.png' });
  const headers = { Authorization: `Bearer ${auth.token}` };
  const matrixResponse = await request.get('https://app.lysp.ai/api/v1/firm/approval-matrix', { headers });
  const decisionsResponse = await request.get('https://app.lysp.ai/api/v1/pricing-requests/0S53K65CZ3X7V/scenarios/0S53KGNT33XG8/decisions', { headers });
  const matrix: any = await matrixResponse.json();
  const decisions: any = await decisionsResponse.json();
  console.log('APPROVAL_CONFIG_AND_TRAIL', JSON.stringify({
    matrixStatus: matrixResponse.status(), matrix,
    decisionStatus: decisionsResponse.status(), decisions,
  }));
});
