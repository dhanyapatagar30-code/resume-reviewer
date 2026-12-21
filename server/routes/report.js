const express = require('express');
const PDFDocument = require('pdfkit');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { parseDbDate } = require('../lib/dates');
const { normalizeReview, normalizeQuestions } = require('../lib/validate');

const router = express.Router();

// PDFKit's built-in fonts only cover Latin-1. Swap common typography for safe
// equivalents and replace anything else so the report never shows garbage glyphs.
function safe(value) {
  return String(value ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2022\u25CF\u25AA]/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\n\x20-\x7E\u00A1-\u00FF]/g, '?');
}

const LABELS = {
  keywords: 'Keywords',
  impact: 'Impact',
  structure: 'Structure',
  formatting: 'Formatting',
  grammar: 'Grammar',
};

function heading(doc, title) {
  doc.moveDown(0.8).font('Helvetica-Bold').fontSize(13).fillColor('#111').text(safe(title));
  doc.moveDown(0.2).font('Helvetica');
}

function addList(doc, title, items) {
  if (!items || items.length === 0) return;
  heading(doc, title);
  items.forEach((item) => {
    doc.fontSize(10).fillColor('#333').text(`-  ${safe(item)}`, { indent: 10 });
  });
}

router.get('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid scan id.' });

  const row = db.prepare('SELECT * FROM reviews WHERE id = ? AND user_id = ?').get(id, req.userId);
  if (!row) return res.status(404).json({ error: 'Review not found.' });

  const stored = JSON.parse(row.result_json);
  const result = { ...normalizeReview(stored, Boolean(row.job_description)), ats_score: stored.ats_score };
  const interview = row.interview_questions_json
    ? normalizeQuestions(JSON.parse(row.interview_questions_json))
    : null;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="resume-review-${row.id}.pdf"`);

  const doc = new PDFDocument({ margin: 50, bufferPages: true, info: { Title: 'Resume review report' } });
  doc.on('error', (e) => {
    console.error('[report] pdf error:', e.message);
    res.destroy(e);
  });
  doc.pipe(res);

  doc.font('Helvetica-Bold').fontSize(20).fillColor('#111').text('Resume review report');
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor('#666')
    .moveDown(0.2)
    .text(
      safe(`File: ${row.filename || 'resume'}  |  Scanned: ${parseDbDate(row.created_at).toLocaleString('en-GB', { timeZone: 'UTC' })} UTC`)
    );

  doc.moveDown(1).font('Helvetica-Bold').fontSize(16).fillColor('#111').text(`ATS score: ${result.ats_score}/100`);
  if (typeof result.match_score === 'number') {
    doc.font('Helvetica').fontSize(13).fillColor('#333').text(`Job match score: ${result.match_score}/100`);
  }

  const breakdown = Object.entries(result.score_breakdown || {}).filter(([, v]) => v !== null);
  if (breakdown.length) {
    heading(doc, 'Score breakdown');
    breakdown.forEach(([k, v]) => doc.fontSize(10).fillColor('#333').text(`${LABELS[k] || k}: ${v}/100`));
  }

  doc
    .moveDown(0.6)
    .fontSize(8.5)
    .fillColor('#888')
    .text('Scores are an AI estimate of how a typical ATS and recruiter may read your resume. They are guidance, not the result of any specific employer system.');

  addList(doc, 'Strengths', result.strengths);
  addList(doc, 'Weaknesses', result.weaknesses);
  addList(doc, 'Missing skills', result.missing_skills);
  addList(doc, 'Matched keywords', result.matched_keywords);
  addList(doc, 'Gap keywords', result.gap_keywords);

  if (result.improved_bullet_points.length) {
    heading(doc, 'Improved bullet points');
    result.improved_bullet_points.forEach((b) => {
      if (b.original) doc.fontSize(9).fillColor('#888').text(`Before: ${safe(b.original)}`, { indent: 10 });
      doc.fontSize(10).fillColor('#0a6b57').text(`After: ${safe(b.improved)}`, { indent: 10 });
      doc.moveDown(0.4);
    });
  }

  addList(doc, 'Grammar fixes', result.grammar_fixes);
  addList(doc, 'Recommended projects', result.recommended_projects);

  if (result.final_recommendation) {
    heading(doc, 'Final recommendation');
    doc.fontSize(10).fillColor('#333').text(safe(result.final_recommendation));
  }

  if (row.cover_letter) {
    doc.addPage();
    doc.font('Helvetica-Bold').fontSize(16).fillColor('#111').text('Cover letter');
    doc.moveDown(0.5).font('Helvetica').fontSize(10).fillColor('#333').text(safe(row.cover_letter));
  }

  if (interview && interview.questions.length) {
    doc.addPage();
    doc.font('Helvetica-Bold').fontSize(16).fillColor('#111').text('Interview prep');
    interview.questions.forEach((q, i) => {
      doc.moveDown(0.6);
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#111').text(safe(`${i + 1}. ${q.question}  [${q.category}]`));
      if (q.tip) doc.font('Helvetica').fontSize(9).fillColor('#666').text(safe(`Tip: ${q.tip}`), { indent: 10 });
    });
  }

  // Page numbers
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#999')
      .text(`Page ${i + 1} of ${range.count}`, 50, doc.page.height - 35, { align: 'center', width: doc.page.width - 100, lineBreak: false });
  }

  doc.end();
});

module.exports = router;
