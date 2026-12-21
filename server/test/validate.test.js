const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeReview, normalizeBullets, normalizeQuestions, clamp } = require('../lib/validate');

test('clamp keeps scores inside 0-100', () => {
  assert.equal(clamp(150), 100);
  assert.equal(clamp(-5), 0);
  assert.equal(clamp(49.6), 50);
});

test('normalizeReview survives garbage input', () => {
  for (const bad of [null, undefined, 'text', 42, [], {}]) {
    const r = normalizeReview(bad, false);
    assert.equal(r.ats_score, 0);
    assert.deepEqual(r.strengths, []);
    assert.deepEqual(r.improved_bullet_points, []);
  }
});

test('normalizeReview falls back to the AI score when no breakdown is given', () => {
  assert.equal(normalizeReview({ ats_score: 64 }, false).ats_score, 64);
  assert.equal(normalizeReview({ ats_score: 999 }, false).ats_score, 100);
});

test('partial breakdown is re-weighted instead of treated as zero', () => {
  const r = normalizeReview({ score_breakdown: { keywords: 80, impact: 80 } }, false);
  assert.equal(r.ats_score, 80);
});

test('bullets accept both old and new shapes', () => {
  assert.deepEqual(normalizeBullets(['a', { original: 'x', improved: 'y' }, { improved: '' }, 5]), [
    { original: '', improved: 'a' },
    { original: 'x', improved: 'y' },
  ]);
});

test('questions are cleaned', () => {
  const q = normalizeQuestions({ questions: [{ question: ' Hi ', category: 'weird' }, { question: '' }, null] });
  assert.deepEqual(q.questions, [{ question: 'Hi', category: 'technical', tip: '' }]);
});
