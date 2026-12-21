import React from 'react';
import { scoreColor } from '../lib/format';

export default function ScoreDial({ score, label }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, score ?? 0)) / 100;
  const offset = circumference * (1 - pct);
  const color = scoreColor(score);

  return (
    <div className="radar-wrap" role="img" aria-label={`${label}: ${score ?? 'no score'} out of 100`}>
      <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r={radius} fill="none" stroke="var(--border)" strokeWidth="6" />
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 42 42)"
        />
      </svg>
      <div className="radar-label">
        <div className="big" style={{ color }}>{score ?? '—'}</div>
        <div className="small">{label}</div>
      </div>
    </div>
  );
}
