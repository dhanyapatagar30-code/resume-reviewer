const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { chatText } = require('../lib/ai');
const { wrap, INJECTION_NOTE } = require('./review');

const TONES = {
  formal: 'Use a formal, traditional tone.',
  friendly: 'Use a warm, conversational but professional tone.',
  confident: 'Use a direct, confident, achievement-forward tone.',
};

function createCoverLetterRouter({ limiters }) {
  const router = express.Router();

  router.post('/', requireAuth, limiters.ai, async (req, res, next) => {
    try {
      const { reviewId, tone } = req.body;
      if (tone !== undefined && !TONES[tone]) {
        return res.status(400).json({ error: 'Choose a valid tone: confident, formal or friendly.' });
      }
      const review = db
        .prepare('SELECT * FROM reviews WHERE id = ? AND user_id = ?')
        .get(reviewId, req.userId);
      if (!review) return res.status(404).json({ error: 'Review not found.' });

      const system = `You are an expert career coach writing cover letters.
${INJECTION_NOTE}
Write a complete, ready-to-send cover letter (3-4 short paragraphs) based on the resume and, if provided, the target job description.
${TONES[tone] || 'Use a warm, professional tone.'}
Reference specific, real details from the resume (roles, achievements, skills) rather than generic filler.
Do not invent employers, dates, or credentials not present in the resume.
Return ONLY the letter text, no subject line, no markdown, no commentary.`;

      const user = review.job_description
        ? wrap(review.resume_text, review.job_description)
        : `${wrap(review.resume_text)}\n\n(No specific job description was provided. Write a strong general cover letter.)`;

      const letter = await chatText({ system, user, temperature: 0.7 });
      db.prepare('UPDATE reviews SET cover_letter = ? WHERE id = ?').run(letter, review.id);
      res.json({ coverLetter: letter });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createCoverLetterRouter };
