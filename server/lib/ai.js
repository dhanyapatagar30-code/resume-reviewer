const { OpenAI } = require('openai');

let client = null;

function requireApiKey() {
  if (!process.env.OPENAI_API_KEY) {
    throw Object.assign(
      new Error('The AI service is not configured on this server (missing OPENAI_API_KEY).'),
      { status: 503, expose: true }
    );
  }
}

// Created lazily so the server can boot (and show a friendly error)
// even when the key has not been set yet.
function getClient() {
  requireApiKey();
  if (!client) {
    client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 60 * 1000,
      maxRetries: 2,
    });
  }
  return client;
}

const model = () => process.env.OPENAI_MODEL || 'gpt-4o-mini';

// Never leak provider errors (or pass their status codes, e.g. a 401 for a bad
// server key) straight through to the browser.
function toClientError(err) {
  if (err && err.status && err.expose) return err;
  const status = err && err.status;
  if (status === 429) {
    return Object.assign(new Error('The AI service is busy right now. Try again in a minute.'), {
      status: 503,
      expose: true,
    });
  }
  if (err && (err.name === 'APIConnectionTimeoutError' || err.code === 'ETIMEDOUT')) {
    return Object.assign(new Error('The AI service took too long to respond. Try again.'), {
      status: 504,
      expose: true,
    });
  }
  console.error('[ai] provider error:', err && (err.message || err));
  return Object.assign(new Error('The AI service failed. Try again in a moment.'), {
    status: 502,
    expose: true,
  });
}

function parseJsonResponse(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    throw Object.assign(new Error('The AI response could not be read. Try again.'), {
      status: 502,
      expose: true,
    });
  }
}

async function complete({ system, user, temperature, json }) {
  const c = getClient();
  try {
    const completion = await c.chat.completions.create({
      model: model(),
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    });
    return completion.choices[0].message.content || '';
  } catch (err) {
    throw toClientError(err);
  }
}

async function chatJson({ system, user, temperature = 0.2 }) {
  return parseJsonResponse(await complete({ system, user, temperature, json: true }));
}

async function chatText({ system, user, temperature = 0.6 }) {
  return (await complete({ system, user, temperature, json: false })).trim();
}

module.exports = { chatJson, chatText, requireApiKey };
