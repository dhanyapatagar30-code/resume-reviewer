import React, { useState } from 'react';
import { copyText, downloadBlob } from '../lib/format';

export default function CoverLetterPanel({ letter, tone, onToneChange, onGenerate, loading }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (await copyText(letter)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <section className="panel" aria-labelledby="letter-heading">
      <h2 id="letter-heading">Cover letter</h2>

      <div className="field">
        <label htmlFor="tone">Tone</label>
        <select id="tone" className="select" value={tone} onChange={(e) => onToneChange(e.target.value)}>
          <option value="confident">Confident</option>
          <option value="formal">Formal</option>
          <option value="friendly">Friendly</option>
        </select>
      </div>

      <div className="action-row" style={{ marginTop: 0 }}>
        <button className="secondary" onClick={() => onGenerate(tone)} disabled={loading}>
          {loading ? 'Writing…' : letter ? 'Regenerate' : 'Generate cover letter'}
        </button>
        {letter && (
          <>
            <button className="secondary" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
            <button className="secondary" onClick={() => downloadBlob(new Blob([letter], { type: 'text/plain' }), 'cover-letter.txt')}>
              Download .txt
            </button>
          </>
        )}
      </div>

      <div aria-live="polite">
        {letter && <div className="letter-box" style={{ marginTop: 18 }}>{letter}</div>}
      </div>
    </section>
  );
}
