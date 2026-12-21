const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');

const db = require('./db');
const { createLimiters } = require('./middleware/limits');
const { createAuthRouter } = require('./routes/auth');
const { createReviewRouter } = require('./routes/review');
const { createCoverLetterRouter } = require('./routes/coverLetter');
const { createInterviewRouter } = require('./routes/interviewQuestions');
const historyRoutes = require('./routes/history');
const reportRoutes = require('./routes/report');
const { isTest } = require('./config');

function createApp(options = {}) {
  const app = express();
  const limiters = createLimiters(options.rateLimits);

  // Behind a reverse proxy (Render, Railway, Fly, nginx) set TRUST_PROXY=1 so
  // rate limits see the real client IP.
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          // Only force https when you actually serve over https (otherwise http://localhost Docker runs break).
          upgradeInsecureRequests: process.env.FORCE_HTTPS === 'true' ? [] : null,
        },
      },
    })
  );

  // Same-origin by default. Only allow the origins you list in CORS_ORIGINS.
  const origins = (process.env.CORS_ORIGINS || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173'))
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.use(cors({ origin: origins.length ? origins : false }));

  app.use(express.json({ limit: '100kb' }));

  if (!isTest) {
    app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        if (req.path !== '/api/health') {
          console.log(`${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${Date.now() - start}ms`);
        }
      });
      next();
    });
  }

  app.get('/api/health', (req, res) => {
    try {
      db.prepare('SELECT 1').get();
      res.json({ status: 'ok' });
    } catch {
      res.status(500).json({ status: 'database unavailable' });
    }
  });

  app.use('/api', limiters.api);
  app.use('/api/auth', createAuthRouter({ limiters }));
  app.use('/api/review', createReviewRouter({ limiters }));
  app.use('/api/cover-letter', createCoverLetterRouter({ limiters }));
  app.use('/api/interview-questions', createInterviewRouter({ limiters }));
  app.use('/api/history', historyRoutes);
  app.use('/api/report', reportRoutes);

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  // In production one container serves both the API and the built React app.
  const dist = path.join(__dirname, '..', 'client', 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    // Body-parser / multer style errors carry a 4xx status; only show those and our own errors.
    const status = err.status || err.statusCode || 500;
    if (status >= 500 && !err.expose) {
      console.error(err);
      return res.status(status).json({ error: 'Something went wrong on the server.' });
    }
    res.status(status).json({ error: err.message || 'Request failed.' });
  });

  return app;
}

module.exports = { createApp };
