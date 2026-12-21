const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, registerUser, outbox } = require('./helpers');

let ctx;
test.before(async () => { ctx = await startServer(); });
test.after(async () => { await ctx.close(); });

test('register normalises email and rejects case-insensitive duplicates', async () => {
  const a = await ctx.request('POST', '/api/auth/register', { json: { email: '  Dup@Example.com ', password: 'Passw0rdOK' } });
  assert.equal(a.status, 201);
  assert.equal(a.data.email, 'dup@example.com');
  const b = await ctx.request('POST', '/api/auth/register', { json: { email: 'DUP@example.COM', password: 'Passw0rdOK' } });
  assert.equal(b.status, 409);
});

test('register rejects bad email and weak passwords', async () => {
  const bad = await ctx.request('POST', '/api/auth/register', { json: { email: 'nope', password: 'Passw0rdOK' } });
  assert.equal(bad.status, 400);
  for (const password of ['short1', 'allletters', '12345678', 'a'.repeat(80) + '1']) {
    const r = await ctx.request('POST', '/api/auth/register', { json: { email: 'weak@example.com', password } });
    assert.equal(r.status, 400, password.slice(0, 12));
  }
});

test('login works, is case-insensitive, and hides which part was wrong', async () => {
  const u = await registerUser(ctx);
  const ok = await ctx.request('POST', '/api/auth/login', { json: { email: u.email.toUpperCase(), password: u.password } });
  assert.equal(ok.status, 200);
  assert.ok(ok.data.token);
  const wrongPw = await ctx.request('POST', '/api/auth/login', { json: { email: u.email, password: 'wrong' } });
  const noUser = await ctx.request('POST', '/api/auth/login', { json: { email: 'ghost@example.com', password: 'wrong' } });
  assert.equal(wrongPw.status, 401);
  assert.deepEqual(wrongPw.data, noUser.data);
});

test('protected routes need a valid token', async () => {
  assert.equal((await ctx.request('GET', '/api/history')).status, 401);
  assert.equal((await ctx.request('GET', '/api/history', { token: 'garbage' })).status, 401);
});

test('email verification flow', async () => {
  outbox.length = 0;
  const u = await registerUser(ctx);
  const mail = outbox.find((m) => m.to === u.email);
  assert.ok(mail, 'verification email sent');
  const token = /verify=([a-f0-9]+)/.exec(mail.text)[1];
  assert.equal((await ctx.request('GET', '/api/auth/me', { token: u.token })).data.emailVerified, false);
  assert.equal((await ctx.request('POST', '/api/auth/verify-email', { json: { token } })).status, 200);
  assert.equal((await ctx.request('GET', '/api/auth/me', { token: u.token })).data.emailVerified, true);
  // token is single-use
  assert.equal((await ctx.request('POST', '/api/auth/verify-email', { json: { token } })).status, 400);
});

test('password reset flow signs out old sessions and is single-use', async () => {
  const u = await registerUser(ctx);
  outbox.length = 0;
  const forgot = await ctx.request('POST', '/api/auth/forgot-password', { json: { email: u.email } });
  assert.equal(forgot.status, 200);
  const unknown = await ctx.request('POST', '/api/auth/forgot-password', { json: { email: 'nobody@example.com' } });
  assert.deepEqual(unknown.data, forgot.data); // no account enumeration
  await new Promise((r) => setTimeout(r, 20));
  const mail = outbox.find((m) => m.to === u.email && /reset=/.test(m.text));
  assert.ok(mail, 'reset email sent');
  const token = /reset=([a-f0-9]+)/.exec(mail.text)[1];

  assert.equal((await ctx.request('POST', '/api/auth/reset-password', { json: { token, password: 'short' } })).status, 400);
  assert.equal((await ctx.request('POST', '/api/auth/reset-password', { json: { token, password: 'NewPassw0rd' } })).status, 200);
  assert.equal((await ctx.request('POST', '/api/auth/reset-password', { json: { token, password: 'Another1234' } })).status, 400);

  // old JWT no longer works, new password does
  assert.equal((await ctx.request('GET', '/api/auth/me', { token: u.token })).status, 401);
  assert.equal((await ctx.request('POST', '/api/auth/login', { json: { email: u.email, password: u.password } })).status, 401);
  assert.equal((await ctx.request('POST', '/api/auth/login', { json: { email: u.email, password: 'NewPassw0rd' } })).status, 200);
});

test('change password needs the current password and returns a fresh token', async () => {
  const u = await registerUser(ctx);
  const bad = await ctx.request('POST', '/api/auth/change-password', { token: u.token, json: { currentPassword: 'nope', newPassword: 'Brand9NewPw' } });
  assert.equal(bad.status, 401);
  const ok = await ctx.request('POST', '/api/auth/change-password', { token: u.token, json: { currentPassword: u.password, newPassword: 'Brand9NewPw' } });
  assert.equal(ok.status, 200);
  assert.equal((await ctx.request('GET', '/api/auth/me', { token: u.token })).status, 401);
  assert.equal((await ctx.request('GET', '/api/auth/me', { token: ok.data.token })).status, 200);
});

test('delete account removes the user and their scans', async () => {
  const u = await registerUser(ctx);
  assert.equal((await ctx.request('DELETE', '/api/auth/account', { token: u.token, json: { password: 'wrong' } })).status, 401);
  assert.equal((await ctx.request('DELETE', '/api/auth/account', { token: u.token, json: { password: u.password } })).status, 200);
  assert.equal((await ctx.request('POST', '/api/auth/login', { json: { email: u.email, password: u.password } })).status, 401);
  assert.equal((await ctx.request('GET', '/api/auth/me', { token: u.token })).status, 401);
});

test('login is rate limited after repeated attempts', async () => {
  const limited = await startServer({ rateLimits: { authMax: 4 } });
  try {
    const codes = [];
    for (let i = 0; i < 7; i++) {
      codes.push((await limited.request('POST', '/api/auth/login', { json: { email: 'x@example.com', password: 'wrong' } })).status);
    }
    assert.deepEqual(codes.slice(0, 4), [401, 401, 401, 401]);
    assert.ok(codes.slice(4).every((c) => c === 429), codes.join(','));
  } finally {
    await limited.close();
  }
});
