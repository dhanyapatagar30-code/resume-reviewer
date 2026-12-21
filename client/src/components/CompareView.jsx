import React, { useEffect, useState } from 'react';
import api, { errorMessage } from '../lib/api';
import { formatDate } from '../lib/format';
import { BREAKDOWN_LABELS } from './ResultView';

function Delta({ from, to }) {
  if (typeof from !== 'number' || typeof to !== 'number') return <span className="muted">–</span>;
  const d = to - from;
  if (d === 0) return <span className="muted">no change</span>;
  return <span className={`delta ${d > 0 ? 'up' : 'down'}`}>{d > 0 ? '▲' : '▼'} {Math.abs(d)}</span>;
}

function diffList(before = [], after = []) {
  const b = new Set(before.map((x) => x.toLowerCase()));
  const a = new Set(after.map((x) => x.toLowerCase()));
  return {
    gained: after.filter((x) => !b.has(x.toLowerCase())),
    lost: before.filter((x) => !a.has(x.toLowerCase())),
  };
}

export default function CompareView({ ids, onClose }) {
  const [pair, setPair] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    // Always show the older scan on the left, the newer on the right.
    const [older, newer] = [...ids].sort((x, y) => x - y);
    Promise.all([api.get(`/history/${older}`), api.get(`/history/${newer}`)])
      .then(([a, b]) => !cancelled && setPair([a.data, b.data]))
      .catch((err) => !cancelled && setError(errorMessage(err, 'Could not load those scans.')));
    return () => { cancelled = true; };
  }, [ids]);

  if (error) return <div className="error-banner" role="alert">{error}</div>;
  if (!pair) return <div className="panel" role="status"><p style={{ margin: 0, color: 'var(--text-secondary)' }}>Loading comparison…</p></div>;

  const [a, b] = pair;
  const rows = [
    ['ATS score', a.result.ats_score, b.result.ats_score],
    ...(typeof a.result.match_score === 'number' && typeof b.result.match_score === 'number'
      ? [['Job match', a.result.match_score, b.result.match_score]]
      : []),
    ...Object.keys(BREAKDOWN_LABELS).map((k) => [BREAKDOWN_LABELS[k], a.result.score_breakdown?.[k], b.result.score_breakdown?.[k]]),
  ];
  const skills = diffList(a.result.missing_skills, b.result.missing_skills);

  return (
    <section className="panel" aria-labelledby="compare-heading">
      <div className="panel-head">
        <h2 id="compare-heading">Scan comparison</h2>
        <button className="secondary" onClick={onClose}>Close</button>
      </div>

      <div className="table-wrap">
        <table className="compare-table">
          <thead>
            <tr>
              <th scope="col">Measure</th>
              <th scope="col">Earlier scan<br /><small>{a.filename} · {formatDate(a.createdAt)}</small></th>
              <th scope="col">Later scan<br /><small>{b.filename} · {formatDate(b.createdAt)}</small></th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, from, to]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{typeof from === 'number' ? from : '–'}</td>
                <td>{typeof to === 'number' ? to : '–'}</td>
                <td><Delta from={from} to={to} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(skills.lost.length > 0 || skills.gained.length > 0) && (
        <div className="compare-skills">
          {skills.lost.length > 0 && (
            <p><strong>No longer flagged as missing:</strong> {skills.lost.join(', ')}</p>
          )}
          {skills.gained.length > 0 && (
            <p><strong>Newly flagged as missing:</strong> {skills.gained.join(', ')}</p>
          )}
        </div>
      )}
    </section>
  );
}
