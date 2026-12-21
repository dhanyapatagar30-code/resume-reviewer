import React, { useState, useRef } from 'react';

const MAX_FILE = 5 * 1024 * 1024;
const MAX_TEXT = 30000;
const MAX_JD = 10000;

function validFile(file) {
  const name = file.name.toLowerCase();
  if (!name.endsWith('.pdf') && !name.endsWith('.docx')) return 'Choose a PDF or Word (.docx) file.';
  if (file.size > MAX_FILE) return 'That file is over the 5 MB limit.';
  return '';
}

export default function UploadForm({ onSubmit, loading }) {
  const [source, setSource] = useState('file'); // file | text
  const [file, setFile] = useState(null);
  const [text, setText] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState('');
  const inputRef = useRef(null);

  const handleFiles = (files) => {
    const selected = files[0];
    if (!selected) return;
    const message = validFile(selected);
    setProblem(message);
    setFile(message ? null : selected);
  };

  const canSubmit = !loading && (source === 'file' ? Boolean(file) : text.trim().length >= 100);

  const submit = () => {
    setProblem('');
    if (jobDescription.length > MAX_JD) {
      return setProblem(`The job description is over ${MAX_JD.toLocaleString()} characters.`);
    }
    if (source === 'text' && text.length > MAX_TEXT) {
      return setProblem(`The resume text is over ${MAX_TEXT.toLocaleString()} characters.`);
    }
    onSubmit({
      file: source === 'file' ? file : null,
      resumeText: source === 'text' ? text : '',
      jobDescription: jobDescription.trim(),
    });
  };

  return (
    <section className="panel" aria-labelledby="scan-heading">
      <h2 id="scan-heading">New scan</h2>

      <div className="segmented" role="group" aria-label="Resume source">
        <button type="button" className={source === 'file' ? 'on' : ''} aria-pressed={source === 'file'} onClick={() => setSource('file')}>
          Upload file
        </button>
        <button type="button" className={source === 'text' ? 'on' : ''} aria-pressed={source === 'text'} onClick={() => setSource('text')}>
          Paste text
        </button>
      </div>

      {source === 'file' ? (
        <div
          className={`dropzone ${dragging ? 'dragging' : ''}`}
          role="button"
          tabIndex={0}
          aria-label="Choose a resume file. PDF or Word, up to 5 megabytes."
          onClick={() => inputRef.current.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current.click();
            }
          }}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
        >
          <div className="icon" aria-hidden="true">↥</div>
          <div>Click to choose a PDF or Word file, or drag one here</div>
          <div className="hint">Up to 5 MB. Scanned photos need the paste option.</div>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => handleFiles(e.target.files)}
            hidden
          />
          {file && <div className="filename">{file.name}</div>}
        </div>
      ) : (
        <div className="field">
          <label htmlFor="resume-text">Resume text</label>
          <textarea
            id="resume-text"
            className="tall"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste the full text of your resume here."
          />
          <div className="counter">{text.length.toLocaleString()} / {MAX_TEXT.toLocaleString()}</div>
        </div>
      )}

      <div className="field" style={{ marginTop: 16 }}>
        <label htmlFor="jd">Job description (optional, adds match score and keyword gaps)</label>
        <textarea
          id="jd"
          value={jobDescription}
          onChange={(e) => setJobDescription(e.target.value)}
          placeholder="Paste the job posting here."
        />
        <div className="counter">{jobDescription.length.toLocaleString()} / {MAX_JD.toLocaleString()}</div>
      </div>

      {problem && <div className="error-banner" role="alert">{problem}</div>}

      <button className="primary" disabled={!canSubmit} onClick={submit}>
        {loading ? 'Scanning…' : 'Run scan'}
      </button>
    </section>
  );
}
