const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { normalizeReview, normalizeQuestions } = require('../lib/validate');

const router = express.Router();

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: 'Invalid scan id.' });
    return null;
  }
  return id;
}

router.get('/', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT id, filename, ats_score, match_score, created_at,
              (cover_letter IS NOT NULL) AS has_cover_letter,
              (interview_questions_json IS NOT NULL) AS has_questions
       FROM reviews WHERE user_id = ? ORDER BY id DESC LIMIT 200`
    )
    .all(req.userId);
  res.json({ reviews: rows });
});

router.get('/:id', requireAuth, (req, res) => {
  const id = parseId(req, res);
  if (!id) return;

  const row = db.prepare('SELECT * FROM reviews WHERE id = ? AND user_id = ?').get(id, req.userId);
  if (!row) return res.status(404).json({ error: 'Review not found.' });

  const stored = JSON.parse(row.result_json);
  res.json({
    id: row.id,
    filename: row.filename,
    jobDescription: row.job_description,
    resumeText: row.resume_text,
    createdAt: row.created_at,
    // Re-normalised so scans saved by older versions (plain-string bullets) still display.
    result: { ...stored, ...normalizeReview(stored, Boolean(row.job_description)), ats_score: stored.ats_score },
    coverLetter: row.cover_letter,
    interviewQuestions: row.interview_questions_json
      ? normalizeQuestions(JSON.parse(row.interview_questions_json))
      : null,
  });
});

router.delete('/:id', requireAuth, (req, res) => {
  const id = parseId(req, res);
  if (!id) return;
  const info = db.prepare('DELETE FROM reviews WHERE id = ? AND user_id = ?').run(id, req.userId);
  if (info.changes === 0) return res.status(404).json({ error: 'Review not found.' });
  res.json({ ok: true });
});

module.exports = router;
