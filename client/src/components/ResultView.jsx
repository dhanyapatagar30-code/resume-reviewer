import React, { useState } from 'react';
import ScoreDial from './ScoreDial';
import { scoreColor, copyText } from '../lib/format';

export const BREAKDOWN_LABELS = {
  keywords: 'Keywords',
  impact: 'Impact',
  structure: 'Structure',
  formatting: 'Formatting',
  grammar: 'Grammar',
};

function Section({ title, items }) {
  if (!items || items.length === 0) return null;
  return (
    <section className="panel">
      <h2>{title}</h2>
      <ul className="clean-list">
        {items.map((item, i) => <li key={i}>{item}</li>)}
      </ul>
    </section>
  );
}

function Breakdown({ breakdown }) {
  const rows = Object.entries(breakdown || {}).filter(([, v]) => typeof v === 'number');
  if (rows.length === 0) return null;
  return (
    <section className="panel">
      <h2>Score breakdown</h2>
      <div className="bars">
        {rows.map(([key, value]) => (
          <div className="bar-row" key={key}>
            <span className="bar-label">{BREAKDOWN_LABELS[key] || key}</span>
            <div
              className="bar-track"
              role="meter"
              aria-label={BREAKDOWN_LABELS[key] || key}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={value}
            >
              <div className="bar-fill" style={{ width: `${value}%`, background: scoreColor(value) }} />
            </div>
            <span className="bar-value">{value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function BulletRow({ bullet }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (await copyText(bullet.improved)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };
  return (
    <div className="before-after">
      {bullet.original && (
        <>
          <div className="label before">before</div>
          <div className="text muted">{bullet.original}</div>
        </>
      )}
      <div className="label after">after</div>
      <div className="text">{bullet.improved}</div>
      <button className="link-btn small" onClick={copy}>{copied ? 'Copied' : 'Copy rewrite'}</button>
    </div>
  );
}

export default function ResultView({ result, onGenerateLetter, onGenerateQuestions, onDownloadReport, downloading }) {
  const hasMatch = typeof result.match_score === 'number';

  return (
    <div>
      <section className="panel" style={{ display: 'flex', gap: 32, flexWrap: 'wrap' }} aria-label="Scores">
        <ScoreDial score={result.ats_score} label="ATS score" />
        {hasMatch && <ScoreDial score={result.match_score} label="Job match" />}
        <p className="disclaimer">
          These scores are an AI estimate of how an ATS and a recruiter may read your resume. They are guidance, not the output of any employer's real system.
        </p>
      </section>

      <Breakdown breakdown={result.score_breakdown} />

      {(result.matched_keywords?.length > 0 || result.gap_keywords?.length > 0) && (
        <section className="panel">
          <h2>Keyword scan</h2>
          <div className="blip-row">
            {(result.matched_keywords || []).map((k, i) => (
              <span key={`m${i}`} className="blip found"><span className="sr-only">Found: </span>{k}</span>
            ))}
            {(result.gap_keywords || []).map((k, i) => (
              <span key={`g${i}`} className="blip missing"><span className="sr-only">Missing: </span>{k}</span>
            ))}
          </div>
          <p className="legend"><span className="swatch found" /> found in your resume <span className="swatch missing" /> missing from your resume</p>
        </section>
      )}

      <Section title="Strengths" items={result.strengths} />
      <Section title="Weaknesses" items={result.weaknesses} />
      <Section title="Missing skills" items={result.missing_skills} />

      {result.improved_bullet_points?.length > 0 && (
        <section className="panel">
          <h2>Improved bullet points</h2>
          {result.improved_bullet_points.map((b, i) => (
            <BulletRow key={i} bullet={typeof b === 'string' ? { original: '', improved: b } : b} />
          ))}
        </section>
      )}

      <Section title="Grammar fixes" items={result.grammar_fixes} />
      <Section title="Recommended projects" items={result.recommended_projects} />

      {result.final_recommendation && (
        <section className="panel">
          <h2>Final recommendation</h2>
          <p style={{ fontSize: '0.9rem', lineHeight: 1.6, margin: 0 }}>{result.final_recommendation}</p>
        </section>
      )}

      <div className="action-row">
        <button className="secondary" onClick={onGenerateLetter}>Generate cover letter</button>
        <button className="secondary" onClick={onGenerateQuestions}>Generate interview questions</button>
        <button className="secondary" onClick={onDownloadReport} disabled={downloading}>
          {downloading ? 'Preparing PDF…' : 'Download PDF report'}
        </button>
      </div>
    </div>
  );
}
