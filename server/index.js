require('dotenv').config();
const { validateEnv } = require('./config');

const problems = validateEnv();
if (problems.length) {
  console.error('Cannot start the server:\n - ' + problems.join('\n - '));
  process.exit(1);
}
if (!process.env.OPENAI_API_KEY) {
  console.warn('Warning: OPENAI_API_KEY is not set. Scans will fail until you add it to server/.env.');
}

const { createApp } = require('./app');
const app = createApp();

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`Resume Reviewer server running on http://localhost:${PORT}`);
});

// Finish in-flight requests on deploys / Ctrl+C.
function shutdown(signal) {
  console.log(`${signal} received, shutting down.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
