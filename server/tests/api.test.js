const request = require('supertest');
const mongoose = require('mongoose');
const http = require('http');
const { EventEmitter } = require('events');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { importJobPage, parseJobPage } = require('../src/services/jobPageImporter');

jest.mock('../src/services/passwordResetMailer', () => ({
  isConfigured: jest.fn(() => true),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));

process.env.JWT_SECRET = 'test-secret';
const app = require('../src/app');
const User = require('../src/models/User');
const passwordResetMailer = require('../src/services/passwordResetMailer');

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

afterEach(async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
});

async function signUp(email = 'asha@example.com') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Asha', email, password: 'password123' });
  return res.body.token;
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe('auth', () => {
  test('sends a generic reset response and accepts a one-time reset token', async () => {
    passwordResetMailer.sendPasswordResetEmail.mockClear();
    const missing = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    await signUp();
    const requested = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'asha@example.com' });

    expect(missing.status).toBe(200);
    expect(requested.status).toBe(200);
    expect(missing.body.message).toBe(requested.body.message);
    expect(passwordResetMailer.sendPasswordResetEmail).toHaveBeenCalledTimes(1);

    const [email, token] = passwordResetMailer.sendPasswordResetEmail.mock.calls[0];
    expect(email).toBe('asha@example.com');
    expect(token).toHaveLength(64);
    const user = await User.findOne({ email }).select('+passwordResetTokenHash +passwordResetExpires');
    expect(user.passwordResetTokenHash).not.toBe(token);
    expect(user.passwordResetExpires.getTime()).toBeGreaterThan(Date.now());

    const attempts = await Promise.all([
      request(app).post('/api/auth/reset-password').send({ token, password: 'new-password-123' }),
      request(app).post('/api/auth/reset-password').send({ token, password: 'new-password-123' }),
    ]);
    expect(attempts.map((res) => res.status).sort()).toEqual([200, 400]);
    expect((await request(app).post('/api/auth/reset-password').send({ token, password: 'another-pass-123' })).status).toBe(400);
    expect((await request(app).post('/api/auth/login').send({ email, password: 'password123' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email, password: 'new-password-123' })).status).toBe(200);
  });

  test('rejects expired reset tokens and reports missing SMTP configuration', async () => {
    const email = 'expired@example.com';
    await signUp(email);
    await request(app).post('/api/auth/forgot-password').send({ email });
    const [, token] = passwordResetMailer.sendPasswordResetEmail.mock.calls.at(-1);
    await User.updateOne({ email }, { $set: { passwordResetExpires: new Date(Date.now() - 1000) } });

    const expired = await request(app).post('/api/auth/reset-password').send({ token, password: 'new-password-123' });
    expect(expired.status).toBe(400);

    passwordResetMailer.isConfigured.mockReturnValueOnce(false);
    const unavailable = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'someone@example.com' });
    expect(unavailable.status).toBe(503);
  });

  test('registers, then logs in with the same credentials', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'Asha@Example.com', password: 'password123' });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeDefined();
    expect(reg.body.user.password).toBeUndefined();

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'password123' });
    expect(login.status).toBe(200);
  });

  test('rejects weak passwords and duplicate emails', async () => {
    const weak = await request(app).post('/api/auth/register').send({ name: 'A', email: 'a@b.co', password: '123' });
    expect(weak.status).toBe(400);

    await signUp();
    const dup = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'asha@example.com', password: 'password123' });
    expect(dup.status).toBe(409);
  });

  test('rejects a wrong password with a generic message', async () => {
    await signUp();
    const res = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'wrongpass1' });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Incorrect email or password');
  });

  test('protected routes need a token', async () => {
    expect((await request(app).get('/api/applications')).status).toBe(401);
    expect((await request(app).get('/api/applications').set(auth('garbage'))).status).toBe(401);
  });
});

describe('applications', () => {
  test('job page import is authenticated and rejects private network URLs', async () => {
    expect((await request(app).post('/api/applications/import').send({ url: 'http://127.0.0.1/job' })).status).toBe(401);
    const token = await signUp();

    for (const url of [
      'http://127.0.0.1/job',
      'http://10.0.0.1/job',
      'http://localhost/job',
      'http://[::1]/job',
      'http://[::ffff:127.0.0.1]/job',
    ]) {
      const res = await request(app).post('/api/applications/import').set(auth(token)).send({ url });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/public/i);
    }

    const invalidScheme = await request(app)
      .post('/api/applications/import')
      .set(auth(token))
      .send({ url: 'file:///etc/passwd' });
    expect(invalidScheme.status).toBe(400);
  });

  test('job page import extracts JobPosting data and Open Graph metadata', () => {
    const html = `
      <html><head>
        <title>Engineer Intern</title>
        <meta property="og:site_name" content="Northstar &amp; Co">
        <script type="application/ld+json">
          {"@type":"JobPosting","title":"Platform Intern","hiringOrganization":{"name":"Northstar Labs"},
           "jobLocation":{"address":{"addressLocality":"Pune","addressRegion":"MH"}}}
        </script>
      </head></html>`;
    expect(parseJobPage(html, new URL('https://jobs.example.com/role'))).toEqual({
      company: 'Northstar Labs',
      role: 'Platform Intern',
      location: 'Pune, MH',
    });

    expect(parseJobPage(
      '<meta property="og:title" content="Design Intern"><meta property="og:site_name" content="Aster Studio">',
      new URL('https://jobs.example.com/role')
    )).toEqual({ company: 'Aster Studio', role: 'Design Intern', location: '' });
  });

  test('job page import does not follow a redirect to a private address', async () => {
    const response = new EventEmitter();
    response.statusCode = 302;
    response.headers = { location: 'http://127.0.0.1/private' };
    response.destroy = jest.fn();
    const outgoing = new EventEmitter();
    outgoing.end = () => httpRequest.mock.calls[0][2](response);
    outgoing.destroy = jest.fn();
    const httpRequest = jest.spyOn(http, 'request').mockReturnValue(outgoing);

    try {
      await expect(importJobPage('http://8.8.8.8/jobs/role')).rejects.toMatchObject({ statusCode: 400 });
      expect(httpRequest).toHaveBeenCalledTimes(1);
    } finally {
      httpRequest.mockRestore();
    }
  });

  test('full create / read / update / delete flow', async () => {
    const token = await signUp();

    const created = await request(app)
      .post('/api/applications')
      .set(auth(token))
      .send({ company: 'Frigga Cloud', role: 'Software Developer Intern', status: 'Assessment' });
    expect(created.status).toBe(201);
    const id = created.body.application._id;

    const list = await request(app).get('/api/applications').set(auth(token));
    expect(list.body.applications).toHaveLength(1);

    const updated = await request(app)
      .put(`/api/applications/${id}`)
      .set(auth(token))
      .send({ status: 'Interview' });
    expect(updated.body.application.status).toBe('Interview');

    const del = await request(app).delete(`/api/applications/${id}`).set(auth(token));
    expect(del.status).toBe(200);
    expect((await request(app).get(`/api/applications/${id}`).set(auth(token))).status).toBe(404);
  });

  test('validates input', async () => {
    const token = await signUp();
    const missing = await request(app).post('/api/applications').set(auth(token)).send({ role: 'Dev' });
    expect(missing.status).toBe(400);

    const badStatus = await request(app)
      .post('/api/applications')
      .set(auth(token))
      .send({ company: 'X', role: 'Y', status: 'Hired!!' });
    expect(badStatus.status).toBe(400);

    const badUrl = await request(app)
      .post('/api/applications')
      .set(auth(token))
      .send({ company: 'X', role: 'Y', jobUrl: 'javascript:alert(1)' });
    expect(badUrl.status).toBe(400);

    expect((await request(app).get('/api/applications/not-an-id').set(auth(token))).status).toBe(400);
  });

  test("users cannot see or change each other's applications", async () => {
    const alice = await signUp('alice@example.com');
    const bob = await signUp('bob@example.com');

    const created = await request(app)
      .post('/api/applications')
      .set(auth(alice))
      .send({ company: 'Acme', role: 'Intern' });
    const id = created.body.application._id;

    expect((await request(app).get('/api/applications').set(auth(bob))).body.applications).toHaveLength(0);
    expect((await request(app).get(`/api/applications/${id}`).set(auth(bob))).status).toBe(404);
    expect((await request(app).put(`/api/applications/${id}`).set(auth(bob)).send({ status: 'Offer' })).status).toBe(404);
    expect((await request(app).delete(`/api/applications/${id}`).set(auth(bob))).status).toBe(404);
  });

  test('ignores attempts to set the owner field', async () => {
    const token = await signUp();
    const fake = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .post('/api/applications')
      .set(auth(token))
      .send({ company: 'X', role: 'Y', user: fake });
    expect(res.status).toBe(201);
    expect(res.body.application.user).not.toBe(fake);
  });

  test('filters by status and searches by text', async () => {
    const token = await signUp();
    const make = (company, status) =>
      request(app).post('/api/applications').set(auth(token)).send({ company, role: 'Intern', status });
    await make('Alpha', 'Applied');
    await make('Beta', 'Interview');

    const byStatus = await request(app).get('/api/applications?status=Interview').set(auth(token));
    expect(byStatus.body.applications.map((a) => a.company)).toEqual(['Beta']);

    const bySearch = await request(app).get('/api/applications?q=alp').set(auth(token));
    expect(bySearch.body.applications.map((a) => a.company)).toEqual(['Alpha']);

    // regex characters in the search box must not crash the server
    expect((await request(app).get('/api/applications?q=(((').set(auth(token))).status).toBe(200);
  });

  test('stats counts applications per status and upcoming deadlines', async () => {
    const token = await signUp();
    const soon = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    await request(app).post('/api/applications').set(auth(token)).send({ company: 'A', role: 'R', status: 'Applied', deadline: soon });
    await request(app).post('/api/applications').set(auth(token)).send({ company: 'B', role: 'R', status: 'Offer' });

    const res = await request(app).get('/api/applications/stats').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.counts.Applied).toBe(1);
    expect(res.body.counts.Offer).toBe(1);
    expect(res.body.counts.Interview).toBe(0);
    expect(res.body.dueSoon).toBe(1);
  });
});
