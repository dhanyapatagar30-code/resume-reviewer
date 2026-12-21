// Central place for environment configuration + fail-fast checks.
const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

function int(name, fallback) {
  const v = parseInt(process.env[name], 10);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

function validateEnv() {
  const problems = [];
  const secret = process.env.JWT_SECRET || '';
  if (!secret) problems.push('JWT_SECRET is missing.');
  else if (isProd && secret.length < 32) {
    problems.push('JWT_SECRET must be at least 32 characters in production.');
  }
  if (isProd && !process.env.OPENAI_API_KEY) {
    problems.push('OPENAI_API_KEY is required in production.');
  }
  if (isProd && !process.env.CLIENT_URL) {
    problems.push('CLIENT_URL is required in production (used in email links).');
  }
  return problems;
}

module.exports = {
  isProd,
  isTest,
  validateEnv,
  limits: {
    maxFileBytes: 5 * 1024 * 1024,
    minResumeChars: 100,
    maxResumeChars: 30000,
    maxJobDescriptionChars: 10000,
    scansPerDay: int('SCANS_PER_DAY', 30),
  },
  get clientUrl() {
    return (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  },
};
