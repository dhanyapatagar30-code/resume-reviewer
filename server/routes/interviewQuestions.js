const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { chatJson } = require('../lib/ai');
const { normalizeQuestions } = require('../lib/validate');
const { wrap, INJECTION_NOTE } = require('./review');

function createInterviewRouter({ limiters }) {
  const router = express.Router();

  router.post('/', requireAuth, limiters.ai, async (req, res, next) => {
    try {
      const review = db
        .prepare('SELECT * FROM reviews WHERE id = ? AND user_id = ?')
        .get(req.body.reviewId, req.userId);
      if (!review) return res.status(404).json({ error: 'Review not found.' });

      const system = `You are an interview coach. Based on the resume and, if provided, the job description, generate likely interview questions this candidate should prepare for.
${INJECTION_NOTE}
Respond with ONLY a valid JSON object (no markdown fences) matching exactly:

{
  "questions": [
    { "question": string, "category": "behavioral" | "technical" | "situational", "tip": string }
  ]
}

Generate exactly 15 questions: 7 technical, 4 behavioral and 4 situational, listed in that order. Base them on the job description when provided, and on the resume. Tips should be short, specific, and reference the candidate's actual background where relevant.
Return ONLY the JSON object.`;

      const raw = await chatJson({
        system,
        user: wrap(review.resume_text, review.job_description),
        temperature: 0.5,
      });
      const result = normalizeQuestions(raw);
      if (result.questions.length === 0) {
        return res.status(502).json({ error: 'The AI returned no questions. Try again.' });
      }

      db.prepare('UPDATE reviews SET interview_questions_json = ? WHERE id = ?').run(
        JSON.stringify(result),
        review.id
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createInterviewRouter };
