// The AI can return anything. Everything is normalised here before it is
// stored or shown, so the UI and PDF never see missing or out-of-range data.

// Weights for the overall ATS score. The AI scores each category; the overall
// number is computed here so the same inputs always combine the same way.
const ATS_WEIGHTS = {
  keywords: 0.3,
  impact: 0.25,
  structure: 0.2,
  formatting: 0.15,
  grammar: 0.1,
};

const clamp = (n) => Math.max(0, Math.min(100, Math.round(Number(n))));
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

function stringList(value, max = 20) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v) => typeof v === 'string' && v.trim())
    .map((v) => v.trim().slice(0, 600))
    .slice(0, max);
}

// Accepts the old shape (plain strings) and the new {original, improved} shape.
function normalizeBullets(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((b) => {
      if (typeof b === 'string') return { original: '', improved: b.trim() };
      if (b && typeof b === 'object') {
        return {
          original: typeof b.original === 'string' ? b.original.trim().slice(0, 600) : '',
          improved: typeof b.improved === 'string' ? b.improved.trim().slice(0, 600) : '',
        };
      }
      return null;
    })
    .filter((b) => b && b.improved)
    .slice(0, 8);
}

function normalizeBreakdown(value) {
  const out = {};
  for (const key of Object.keys(ATS_WEIGHTS)) {
    const n = value && Number(value[key]);
    out[key] = Number.isFinite(n) ? clamp(n) : null;
  }
  return out;
}

function computeAtsScore(breakdown, fallback) {
  let total = 0;
  let weight = 0;
  for (const [key, w] of Object.entries(ATS_WEIGHTS)) {
    if (breakdown[key] !== null) {
      total += breakdown[key] * w;
      weight += w;
    }
  }
  if (weight > 0) return clamp(total / weight);
  return isNum(fallback) ? clamp(fallback) : 0;
}

function normalizeReview(raw, hasJobDescription) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const breakdown = normalizeBreakdown(r.score_breakdown);
  const result = {
    ats_score: computeAtsScore(breakdown, r.ats_score),
    score_breakdown: breakdown,
    strengths: stringList(r.strengths),
    weaknesses: stringList(r.weaknesses),
    missing_skills: stringList(r.missing_skills),
    improved_bullet_points: normalizeBullets(r.improved_bullet_points),
    grammar_fixes: stringList(r.grammar_fixes),
    recommended_projects: stringList(r.recommended_projects),
    final_recommendation:
      typeof r.final_recommendation === 'string' ? r.final_recommendation.trim().slice(0, 1500) : '',
  };
  if (hasJobDescription) {
    const m = Number(r.match_score);
    result.match_score = r.match_score != null && Number.isFinite(m) ? clamp(m) : 0;
    result.matched_keywords = stringList(r.matched_keywords, 30);
    result.gap_keywords = stringList(r.gap_keywords, 30);
  }
  return result;
}

const CATEGORIES = ['behavioral', 'technical', 'situational'];

function normalizeQuestions(raw) {
  const list = raw && Array.isArray(raw.questions) ? raw.questions : [];
  const questions = list
    .filter((q) => q && typeof q.question === 'string' && q.question.trim())
    .map((q) => ({
      question: q.question.trim().slice(0, 500),
      category: CATEGORIES.includes(q.category) ? q.category : 'technical',
      tip: typeof q.tip === 'string' ? q.tip.trim().slice(0, 500) : '',
    }))
    .slice(0, 20);
  return { questions };
}

module.exports = {
  ATS_WEIGHTS,
  clamp,
  normalizeReview,
  normalizeBullets,
  normalizeQuestions,
};
