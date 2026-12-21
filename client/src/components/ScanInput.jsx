import React, { useState } from 'react';
import { copyText } from '../lib/format';

// Shows exactly what was sent for scanning: the job description and the resume text.
export default function ScanInput({ input }) {
  const [copied, setCopied] = useState('');
  if (!input) return null;

  const copy = async (key, text) => {
    if (await copyText(text)) {
      setCopied(key);
      setTimeout(() => setCopied(''), 1500);
    }
  };

  return (
    <section className="panel" aria-labelledby="scanned-heading">
      <h2 id="scanned-heading">What was scanned</h2>
      <p className="muted-line">{input.filename || 'resume'}</p>

      <details className="scan-input" open>
        <summary>Job description{input.jobDescription ? '' : ' (none added)'}</summary>
        {input.jobDescription ? (
          <>
            <pre className="scan-text">{input.jobDescription}</pre>
            <button className="link-btn small" onClick={() => copy('jd', input.jobDescription)}>
              {copied === 'jd' ? 'Copied' : 'Copy job description'}
            </button>
          </>
        ) : (
          <p className="help">This scan had no job description, so there is no job match score.</p>
        )}
      </details>

      <details className="scan-input" open>
        <summary>Resume text</summary>
        <pre className="scan-text">{input.resumeText || 'The resume text is not available for this scan.'}</pre>
        {input.resumeText && (
          <button className="link-btn small" onClick={() => copy('resume', input.resumeText)}>
            {copied === 'resume' ? 'Copied' : 'Copy resume text'}
          </button>
        )}
      </details>
    </section>
  );
}
