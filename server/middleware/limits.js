const { rateLimit } = require('express-rate-limit');

function tooMany(message) {
  return (req, res) => res.status(429).json({ error: message });
}

// Limits are built per app instance so tests can use small numbers.
function createLimiters(overrides = {}) {
  return {
    // Brute-force protection on login/register/reset endpoints (per IP).
    auth: rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: overrides.authMax ?? 30,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      handler: tooMany('Too many attempts. Wait a few minutes and try again.'),
    }),
    // Protects the OpenAI bill: per signed-in user.
    ai: rateLimit({
      windowMs: 60 * 1000,
      limit: overrides.aiMax ?? 15,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      keyGenerator: (req) => `user:${req.userId}`,
      handler: tooMany('You are doing that too fast. Wait a minute and try again.'),
    }),
    // Generic safety net for the whole API (per IP).
    api: rateLimit({
      windowMs: 60 * 1000,
      limit: overrides.apiMax ?? 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      handler: tooMany('Too many requests. Slow down.'),
    }),
  };
}

module.exports = { createLimiters };
