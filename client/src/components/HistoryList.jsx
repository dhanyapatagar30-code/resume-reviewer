import React, { useState } from 'react';
import { formatDate, scoreColor } from '../lib/format';

function Sparkline({ scores }) {
  if (scores.length < 2) return null;
  const w = 220;
  const h = 48;
  const pad = 6;
  const step = (w - pad * 2) / (scores.length - 1);
  const pts = scores.map((s, i) => [pad + i * step, h - pad - (Math.max(0, Math.min(100, s)) / 100) * (h - pad * 2)]);
  const line = pts.map((p) => p.join(',')).join(' ');
  const first = scores[0];
  const last = scores[scores.length - 1];
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`ATS score trend across ${scores.length} scans: from ${first} to ${last}`}
    >
      <polyline points={line} fill="none" stroke="var(--amber)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r={i === pts.length - 1 ? 3.5 : 2} fill={i === pts.length - 1 ? 'var(--teal)' : 'var(--amber)'} />
      ))}
    </svg>
  );
}

export default function HistoryList({ reviews, onSelect, onDelete, onCompare, loading }) {
  const [selected, setSelected] = useState([]);
  const [confirmId, setConfirmId] = useState(null);

  if (loading) {
    return <div className="panel" role="status"><p style={{ color: 'var(--text-secondary)', margin: 0 }}>Loading history…</p></div>;
  }

  if (!reviews || reviews.length === 0) {
    return (
      <div className="panel empty-state">
        <p>No scans yet. Run your first one from the New scan tab.</p>
      </div>
    );
  }

  // reviews arrive newest first; the one after a row in the list is its predecessor
  const chronological = [...reviews].reverse().map((r) => r.ats_score ?? 0);

  const toggle = (id) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= 2 ? [cur[1], id] : [...cur, id]));

  return (
    <section className="panel" aria-labelledby="history-heading">
      <h2 id="history-heading">Past scans</h2>

      {chronological.length > 1 && (
        <div className="trend">
          <Sparkline scores={chronological} />
          <span className="trend-text">ATS score over time</span>
        </div>
      )}

      <div className="compare-bar">
        <span>{selected.length === 2 ? 'Two scans selected.' : 'Tick two scans to compare them.'}</span>
        <button className="secondary" disabled={selected.length !== 2} onClick={() => onCompare(selected[0], selected[1])}>
          Compare
        </button>
      </div>

      <ul className="history-list">
        {reviews.map((r, i) => {
          const previous = reviews[i + 1];
          const delta = previous && r.ats_score != null && previous.ats_score != null ? r.ats_score - previous.ats_score : null;
          return (
            <li className="history-item" key={r.id}>
              <input
                type="checkbox"
                aria-label={`Select ${r.filename || 'scan'} from ${formatDate(r.created_at)} for comparison`}
                checked={selected.includes(r.id)}
                onChange={() => toggle(r.id)}
              />
              <button className="history-open" onClick={() => onSelect(r.id)}>
                <span className="history-file">{r.filename || 'resume'}</span>
                <span className="history-date">
                  {formatDate(r.created_at)}
                  {r.match_score != null && ` · match ${r.match_score}`}
                  {Boolean(r.has_cover_letter) && ' · letter'}
                  {Boolean(r.has_questions) && ' · interview prep'}
                </span>
              </button>
              {delta !== null && delta !== 0 && (
                <span className={`delta ${delta > 0 ? 'up' : 'down'}`} aria-label={`${delta > 0 ? 'Up' : 'Down'} ${Math.abs(delta)} points since the previous scan`}>
                  {delta > 0 ? '▲' : '▼'} {Math.abs(delta)}
                </span>
              )}
              <span className="history-score" style={{ color: scoreColor(r.ats_score) }}>{r.ats_score}</span>
              {confirmId === r.id ? (
                <span className="confirm-row">
                  <button className="danger-btn" onClick={() => { setConfirmId(null); setSelected((s) => s.filter((x) => x !== r.id)); onDelete(r.id); }}>Delete</button>
                  <button className="link-btn small" onClick={() => setConfirmId(null)}>Cancel</button>
                </span>
              ) : (
                <button className="link-btn small" onClick={() => setConfirmId(r.id)} aria-label={`Delete scan ${r.filename || ''} from ${formatDate(r.created_at)}`}>
                  Delete
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
