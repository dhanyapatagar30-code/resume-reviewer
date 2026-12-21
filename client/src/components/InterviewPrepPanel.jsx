import React, { useState } from 'react';
import { copyText } from '../lib/format';

const FILTERS = ['all', 'technical', 'behavioral', 'situational'];

export default function InterviewPrepPanel({ questions, onGenerate, loading }) {
  const [filter, setFilter] = useState('all');
  const [copied, setCopied] = useState(false);
  const list = questions?.questions || [];
  const shown = filter === 'all' ? list : list.filter((q) => q.category === filter);

  const copyAll = async () => {
    const text = list.map((q, i) => `${i + 1}. ${q.question}\n   Tip: ${q.tip}`).join('\n\n');
    if (await copyText(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <section className="panel" aria-labelledby="interview-heading">
      <h2 id="interview-heading">Interview prep</h2>

      <div className="action-row" style={{ marginTop: 0 }}>
        <button className="secondary" onClick={onGenerate} disabled={loading}>
          {loading ? 'Preparing…' : list.length ? 'Regenerate questions' : 'Generate questions'}
        </button>
        {list.length > 0 && <button className="secondary" onClick={copyAll}>{copied ? 'Copied' : 'Copy all'}</button>}
      </div>

      {list.length > 0 && (
        <>
          <div className="segmented" role="group" aria-label="Filter by category" style={{ marginTop: 16 }}>
            {FILTERS.map((f) => (
              <button key={f} type="button" className={filter === f ? 'on' : ''} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f}
              </button>
            ))}
          </div>
          <div style={{ marginTop: 14 }}>
            {shown.map((q, i) => (
              <div className="question-card" key={i}>
                <div className="category">{q.category}</div>
                <div className="question">{q.question}</div>
                {q.tip && <div className="tip">{q.tip}</div>}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
