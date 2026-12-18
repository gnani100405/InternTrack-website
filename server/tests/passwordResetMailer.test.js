const mailer = require('../src/services/passwordResetMailer');

const keys = [
  'NODE_ENV',
  'DEV_RESET_LINKS',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_SECURE',
  'SMTP_USER',
  'SMTP_PASS',
  'MAIL_FROM',
  'CLIENT_ORIGIN',
];
const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

beforeEach(() => {
  keys.forEach((key) => delete process.env[key]);
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
});

afterEach(() => {
  keys.forEach((key) => {
    if (original[key] === undefined) delete process.env[key];
    else process.env[key] = original[key];
  });
  jest.restoreAllMocks();
});

test('prints a local reset link only when explicitly enabled outside production', async () => {
  process.env.NODE_ENV = 'development';
  process.env.DEV_RESET_LINKS = 'true';
  const log = jest.spyOn(console, 'info').mockImplementation(() => {});
  const token = 'a'.repeat(64);

  await mailer.sendPasswordResetEmail('local@example.test', token);

  expect(log).toHaveBeenCalledWith(
    'Development-only password reset link (do not share):',
    `http://localhost:5173/reset-password?token=${token}`
  );
  expect(mailer.isConfigured()).toBe(false);
});

test('does not allow local reset links in production', async () => {
  process.env.NODE_ENV = 'production';
  process.env.DEV_RESET_LINKS = 'true';

  await expect(mailer.sendPasswordResetEmail('local@example.test', 'a'.repeat(64)))
    .rejects.toMatchObject({ code: 'SMTP_NOT_CONFIGURED' });
});
