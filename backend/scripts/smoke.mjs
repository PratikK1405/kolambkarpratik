/* API smoke test. Run with the API on http://localhost:4000 and NODE_ENV=test. */
const BASE = process.env.SMOKE_BASE || 'http://localhost:4000';
const ORIGIN = 'http://localhost:5173';
const email = process.env.ADMIN_EMAIL || 'kolambkarpratik05@gmail.com';
const password = process.env.ADMIN_PASSWORD || 'Pratik123456';

let passed = 0;
let failed = 0;
function check(name, condition, extra = '') {
  if (condition) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL ${name} ${extra}`);
  }
}

const jar = new Map();
function saveCookies(res) {
  const raw = res.headers.getSetCookie?.() || [];
  for (const cookie of raw) {
    const [pair] = cookie.split(';');
    const idx = pair.indexOf('=');
    const name = pair.slice(0, idx).trim();
    const value = pair.slice(idx + 1).trim();
    if (value === '') jar.delete(name);
    else jar.set(name, value);
  }
}
const cookieHeader = () => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');

async function call(method, path, { body, token, csrf, headers = {}, withCookies = false } = {}) {
  const h = { ...headers };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (token) h.Authorization = `Bearer ${token}`;
  if (csrf) h['X-CSRF-Token'] = csrf;
  if (withCookies && jar.size) h.Cookie = cookieHeader();
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  saveCookies(res);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, headers: res.headers, text };
}

const run = async () => {
  // Public endpoints
  const health = await call('GET', '/api/v1/health');
  check('health ok', health.status === 200 && health.json?.data?.status === 'ok');

  const profile = await call('GET', '/api/v1/profile');
  check('profile has no phone', profile.status === 200 && profile.json?.data && !('phone' in profile.json.data));
  check('profile social links ordered', Array.isArray(profile.json?.data?.socialLinks) && profile.json.data.socialLinks.length >= 3);

  const projects = await call('GET', '/api/v1/projects');
  check('projects list', projects.status === 200 && Array.isArray(projects.json?.data) && projects.json.meta.total >= 3);
  const featured = projects.json?.data?.find((p) => p.slug === 'deskwise');
  check('deskwise published', !!featured);

  const detail = await call('GET', '/api/v1/projects/deskwise');
  check('project detail', detail.status === 200 && detail.json?.data?.problem && detail.json?.data?.outcome);
  const missing = await call('GET', '/api/v1/projects/does-not-exist');
  check('unknown project 404', missing.status === 404 && missing.json?.error?.code === 'NOT_FOUND');

  const view = await call('POST', '/api/v1/projects/deskwise/view');
  check('view increment', view.status === 200 && typeof view.json?.data?.viewCount === 'number');

  const skills = await call('GET', '/api/v1/skill-categories');
  check('skill categories', skills.status === 200 && skills.json?.data?.length >= 6 && skills.json.data[0].skills.length > 0);
  const experience = await call('GET', '/api/v1/experience');
  check('experience', experience.status === 200 && experience.json?.data?.length === 2);
  const education = await call('GET', '/api/v1/education');
  check('education', education.status === 200 && education.json?.data?.length === 3);
  const certs = await call('GET', '/api/v1/certifications');
  check('certifications', certs.status === 200 && certs.json?.data?.length === 2);
  const settings = await call('GET', '/api/v1/site-settings');
  check('site settings', settings.status === 200 && settings.json?.data?.siteTitle);
  const testimonials = await call('GET', '/api/v1/testimonials');
  check('testimonials hidden', testimonials.status === 200 && Array.isArray(testimonials.json?.data) && testimonials.json.data.length === 0);

  // Contact validation and honeypot
  const badContact = await call('POST', '/api/v1/contact', { body: { name: 'A', email: 'bad', message: 'short' } });
  check('contact validation', badContact.status === 400 && badContact.json?.error?.code === 'VALIDATION_ERROR');
  const contact = await call('POST', '/api/v1/contact', {
    body: { name: 'Smoke Test', email: 'smoke@example.com', message: 'This is an automated smoke test message.', website: '' },
  });
  check('contact accepted', contact.status === 200 && contact.json?.data?.received === true);
  const bot = await call('POST', '/api/v1/contact', {
    body: { name: 'Bot', email: 'bot@example.com', message: 'This is a bot message with honeypot.', website: 'spam' },
  });
  check('honeypot fake success', bot.status === 200 && bot.json?.data?.received === true);

  // Auth failures
  const badLogin = await call('POST', '/api/v1/auth/login', { body: { email, password: 'wrong-password-123' } });
  check('bad password generic 401', badLogin.status === 401 && badLogin.json?.error?.code === 'INVALID_CREDENTIALS');
  const unknownLogin = await call('POST', '/api/v1/auth/login', { body: { email: 'nobody@example.com', password: 'wrong-password-123' } });
  check('unknown email same body', unknownLogin.status === 401 && unknownLogin.json?.error?.message === badLogin.json?.error?.message);

  const login = await call('POST', '/api/v1/auth/login', {
    body: { email, password },
    headers: { Origin: ORIGIN },
  });
  check('login ok', login.status === 200 && !!login.json?.data?.accessToken && !!login.json?.data?.csrfToken);
  check('refresh cookie set', jar.has('refreshToken'));
  check('gate cookie set', jar.has('admin_gate'));
  check('no csrf cookie', !jar.has('csrfToken'));
  const accessToken = login.json?.data?.accessToken;
  const csrf = login.json?.data?.csrfToken;

  // Admin authz
  const noAuth = await call('GET', '/api/v1/admin/dashboard');
  check('admin requires auth', noAuth.status === 401 && noAuth.json?.error?.code === 'UNAUTHORIZED');
  const me = await call('GET', '/api/v1/auth/me', { token: accessToken });
  check('auth me', me.status === 200 && me.json?.data?.email === email);

  const dashboard = await call('GET', '/api/v1/admin/dashboard', { token: accessToken });
  check('admin dashboard', dashboard.status === 200 && typeof dashboard.json?.data?.counts?.projects === 'number');

  // CSRF bound check
  const noCsrf = await call('PUT', '/api/v1/admin/profile', {
    token: accessToken,
    body: { headline: 'Hacked' },
  });
  check('mutation without csrf fails', noCsrf.status === 403 && noCsrf.json?.error?.code === 'CSRF_FAILED');

  // Create a draft project (mass assignment rejected)
  const massAssign = await call('POST', '/api/v1/admin/projects', {
    token: accessToken,
    csrf,
    body: {
      title: 'Mass assign',
      slug: 'mass-assign',
      summary: 'Attempt to set server-owned fields directly.',
      viewCount: 99999,
    },
  });
  check('mass assignment rejected', massAssign.status === 400 && massAssign.json?.error?.code === 'VALIDATION_ERROR');

  const created = await call('POST', '/api/v1/admin/projects', {
    token: accessToken,
    csrf,
    body: {
      title: 'Smoke Draft',
      slug: 'smoke-draft',
      summary: 'A temporary draft project created by the smoke test.',
      problem: 'Test problem',
      approach: 'Test approach',
      tags: ['SmokeTag', 'FastAPI'],
      status: 'DRAFT',
    },
  });
  check('create project', created.status === 201 && created.json?.data?.slug === 'smoke-draft');
  const createdId = created.json?.data?.id;
  const createdUpdatedAt = created.json?.data?.updatedAt;

  const hiddenDraft = await call('GET', '/api/v1/projects/smoke-draft');
  check('draft hidden publicly', hiddenDraft.status === 404);

  const update = await call('PUT', `/api/v1/admin/projects/${createdId}`, {
    token: accessToken,
    csrf,
    body: { title: 'Smoke Draft Updated', updatedAt: createdUpdatedAt },
  });
  check('update project', update.status === 200 && update.json?.data?.title === 'Smoke Draft Updated');

  const stale = await call('PUT', `/api/v1/admin/projects/${createdId}`, {
    token: accessToken,
    csrf,
    body: { title: 'Stale Update', updatedAt: createdUpdatedAt },
  });
  check('stale update 409', stale.status === 409 && stale.json?.error?.code === 'CONFLICT');

  const revisions = await call('GET', `/api/v1/admin/projects/${createdId}/revisions`, { token: accessToken });
  check('revisions recorded', revisions.status === 200 && revisions.json?.data?.length >= 1);

  const del = await call('DELETE', `/api/v1/admin/projects/${createdId}`, { token: accessToken, csrf });
  check('soft delete project', del.status === 200);
  const afterDelete = await call('GET', `/api/v1/admin/projects/${createdId}`, { token: accessToken });
  check('deleted project hidden in admin', afterDelete.status === 404);

  // Refresh guard and rotation
  const refreshNoMarker = await call('POST', '/api/v1/auth/refresh', { withCookies: true, headers: { Origin: ORIGIN } });
  check('refresh needs marker', refreshNoMarker.status === 403);
  const refreshNoOrigin = await call('POST', '/api/v1/auth/refresh', {
    withCookies: true,
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  check('refresh needs origin', refreshNoOrigin.status === 403);
  const refresh = await call('POST', '/api/v1/auth/refresh', {
    withCookies: true,
    headers: { 'X-Requested-With': 'XMLHttpRequest', Origin: ORIGIN },
  });
  check('refresh rotates', refresh.status === 200 && !!refresh.json?.data?.accessToken);
  const oldRefresh = jar.get('refreshToken');

  // Logout
  const logout = await call('POST', '/api/v1/auth/logout', {
    withCookies: true,
    headers: { 'X-Requested-With': 'XMLHttpRequest', Origin: ORIGIN },
  });
  check('logout ok', logout.status === 200 && !jar.has('refreshToken') && !jar.has('admin_gate'));
  void oldRefresh;

  // Unknown origin rejected
  const evil = await call('GET', '/api/v1/profile', { headers: { Origin: 'https://evil.example' } });
  check('unknown origin rejected', evil.status === 403 && evil.json?.error?.code === 'FORBIDDEN');

  // Cleanup: delete smoke contact messages directly is not exposed; leave for admin.
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
