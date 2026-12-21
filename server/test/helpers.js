// Shared test setup: in-memory DB, fake AI (no network, no cost), real HTTP server.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-1234567890';
process.env.DB_PATH = ':memory:';
process.env.CLIENT_URL = 'http://localhost:5173';
delete process.env.OPENAI_API_KEY;

const aiPath = require.resolve('../lib/ai');
const calls = { json: [], text: [] };
const fakeAi = {
  requireApiKey() {},
  async chatJson({ system, user }) {
    calls.json.push({ system, user });
    if (fakeAi.failNext) {
      fakeAi.failNext = false;
      throw Object.assign(new Error('The AI service failed. Try again in a moment.'), { status: 502, expose: true });
    }
    if (system.includes('interview coach')) {
      return {
        questions: [
          { question: 'Explain REST.', category: 'technical', tip: 'Be concise.' },
          { question: 'Tell me about a conflict.', category: 'behavioral', tip: 'Use STAR.' },
          { question: 'Bad category', category: 'nonsense', tip: 5 },
        ],
      };
    }
    const hasJd = system.includes('<job_description>') || system.includes('match_score');
    return {
      ats_score: 12, // should be ignored: the server computes the score from the breakdown
      score_breakdown: { keywords: 80, impact: 60, structure: 70, formatting: 90, grammar: 100 },
      strengths: ['Clear projects', 42, ''],
      weaknesses: ['No metrics'],
      missing_skills: ['Docker'],
      improved_bullet_points: [
        { original: 'Worked on website', improved: 'Built a website that cut load time by [X]%' },
        'Legacy string bullet',
      ],
      grammar_fixes: [],
      recommended_projects: ['CI pipeline'],
      final_recommendation: 'Add metrics.',
      ...(hasJd ? { match_score: 140, matched_keywords: ['React'], gap_keywords: ['Kubernetes'] } : {}),
    };
  },
  async chatText({ system, user }) {
    calls.text.push({ system, user });
    return 'Dear Hiring Manager, I am excited to apply.';
  },
};
require.cache[aiPath] = { id: aiPath, filename: aiPath, loaded: true, exports: fakeAi };

const { createApp } = require('../app');
const { outbox } = require('../lib/mailer');
const PDFDocument = require('pdfkit');

async function startServer(options) {
  const app = createApp({ rateLimits: { authMax: 1000, aiMax: 1000, apiMax: 10000 }, ...options });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function request(method, path, { token, json, form } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    let body;
    if (json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(json);
    } else if (form) {
      body = form;
    }
    const res = await fetch(base + path, { method, headers, body });
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, data, headers: res.headers };
  }

  return { server, request, close: () => new Promise((r) => server.close(r)) };
}

let counter = 0;
async function registerUser(ctx, password = 'Passw0rdOK') {
  counter += 1;
  const email = `user${counter}@example.com`;
  const res = await ctx.request('POST', '/api/auth/register', { json: { email, password } });
  return { email, password, token: res.data.token, res };
}

const RESUME_TEXT =
  'Jane Doe. Software developer with three years of experience building web applications using React, Node.js and SQL. ' +
  'Worked on website redesign, wrote REST APIs, and mentored two interns. Education: BCA, 2024. Skills: JavaScript, Python, Git.';

function makePdf(text = RESUME_TEXT) {
  return new Promise((resolve) => {
    const doc = new PDFDocument();
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.text(text);
    doc.end();
  });
}

function fileForm(buffer, name = 'resume.pdf', type = 'application/pdf', fields = {}) {
  const form = new FormData();
  form.append('resume', new Blob([buffer], { type }), name);
  Object.entries(fields).forEach(([k, v]) => form.append(k, v));
  return form;
}

module.exports = { startServer, registerUser, makePdf, fileForm, outbox, calls, fakeAi, RESUME_TEXT };
