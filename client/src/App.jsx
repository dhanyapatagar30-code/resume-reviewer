import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from './lib/AuthContext';
import api, { errorMessage } from './lib/api';
import { downloadBlob } from './lib/format';
import AuthScreen from './components/AuthScreen';
import UploadForm from './components/UploadForm';
import ScanLoading from './components/ScanLoading';
import ResultView from './components/ResultView';
import CoverLetterPanel from './components/CoverLetterPanel';
import InterviewPrepPanel from './components/InterviewPrepPanel';
import HistoryList from './components/HistoryList';
import CompareView from './components/CompareView';
import AccountPanel from './components/AccountPanel';
import ScanInput from './components/ScanInput';

const TABS = [
  { id: 'scan', label: 'New scan' },
  { id: 'letter', label: 'Cover letter', needsResult: true },
  { id: 'interview', label: 'Interview prep', needsResult: true },
  { id: 'history', label: 'History' },
  { id: 'account', label: 'Account' },
];

export default function App() {
  const { token, email, emailVerified, notice, dismissNotice, logout } = useAuth();

  const [tab, setTab] = useState('scan');
  const [scanning, setScanning] = useState(false);
  const [reviewId, setReviewId] = useState(null);
  const [result, setResult] = useState(null);
  const [scanInput, setScanInput] = useState(null);
  const [error, setError] = useState('');

  const [letter, setLetter] = useState(null);
  const [tone, setTone] = useState('confident');
  const [letterLoading, setLetterLoading] = useState(false);

  const [questions, setQuestions] = useState(null);
  const [questionsLoading, setQuestionsLoading] = useState(false);

  const [historyReviews, setHistoryReviews] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [compareIds, setCompareIds] = useState(null);

  const [downloading, setDownloading] = useState(false);
  const resultRef = useRef(null);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await api.get('/history');
      setHistoryReviews(res.data.reviews);
    } catch (err) {
      setError(errorMessage(err, 'Could not load your history.'));
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'history' && token) loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // Clear a stale error whenever the person moves to another tab.
  useEffect(() => setError(''), [tab]);

  if (!token) {
    return (
      <div className="shell">
        <AuthScreen />
      </div>
    );
  }

  const openReview = async (id) => {
    setError('');
    try {
      const res = await api.get(`/history/${id}`);
      setReviewId(res.data.id);
      setResult(res.data.result);
      setScanInput({ filename: res.data.filename, jobDescription: res.data.jobDescription, resumeText: res.data.resumeText });
      setLetter(res.data.coverLetter || null);
      setQuestions(res.data.interviewQuestions || null);
      setTab('scan');
    } catch (err) {
      setError(errorMessage(err, 'Could not load that scan.'));
    }
  };

  const deleteReview = async (id) => {
    try {
      await api.delete(`/history/${id}`);
      setHistoryReviews((list) => list.filter((r) => r.id !== id));
      if (id === reviewId) {
        setReviewId(null);
        setResult(null);
        setScanInput(null);
        setLetter(null);
        setQuestions(null);
      }
    } catch (err) {
      setError(errorMessage(err, 'Could not delete that scan.'));
    }
  };

  const handleScan = async ({ file, resumeText, jobDescription }) => {
    setError('');
    setScanning(true);
    setResult(null);
    setScanInput(null);
    setLetter(null);
    setQuestions(null);

    const form = new FormData();
    if (file) form.append('resume', file);
    else form.append('resumeText', resumeText);
    if (jobDescription) form.append('jobDescription', jobDescription);

    try {
      const res = await api.post('/review', form);
      setReviewId(res.data.reviewId);
      setResult(res.data.result);
      setScanInput(res.data.input);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (err) {
      setError(errorMessage(err, 'Something went wrong while scanning your resume.'));
    } finally {
      setScanning(false);
    }
  };

  const handleGenerateLetter = async (chosenTone) => {
    setError('');
    setLetterLoading(true);
    try {
      const res = await api.post('/cover-letter', { reviewId, tone: chosenTone });
      setLetter(res.data.coverLetter);
    } catch (err) {
      setError(errorMessage(err, 'Could not generate the cover letter.'));
    } finally {
      setLetterLoading(false);
    }
  };

  const handleGenerateQuestions = async () => {
    setError('');
    setQuestionsLoading(true);
    try {
      const res = await api.post('/interview-questions', { reviewId });
      setQuestions(res.data);
    } catch (err) {
      setError(errorMessage(err, 'Could not generate interview questions.'));
    } finally {
      setQuestionsLoading(false);
    }
  };

  const handleDownloadReport = async () => {
    setError('');
    setDownloading(true);
    try {
      const res = await api.get(`/report/${reviewId}`, { responseType: 'blob' });
      downloadBlob(res.data, `resume-review-${reviewId}.pdf`);
    } catch (err) {
      setError(errorMessage(err, 'Could not download the report.'));
    } finally {
      setDownloading(false);
    }
  };

  const enabledTabs = TABS.filter((t) => !t.needsResult || result);
  const onTabKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = enabledTabs.findIndex((t) => t.id === tab);
    const nextTab = enabledTabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + enabledTabs.length) % enabledTabs.length];
    setTab(nextTab.id);
    document.getElementById(`tab-${nextTab.id}`)?.focus();
  };

  return (
    <div className="shell">
      <header className="header">
        <div className="brand">
          <span className="dot" aria-hidden="true" />
          <span>Resume Reviewer</span>
        </div>
        <div className="user-chip">
          <span>{email}</span>
          <button className="logout-btn" onClick={() => logout()}>Sign out</button>
        </div>
      </header>

      {!emailVerified && (
        <div className="ok-banner" role="status">
          Verify your email to keep your account recoverable.{' '}
          <button className="link-btn" onClick={() => setTab('account')}>Resend the email</button>
        </div>
      )}
      {notice && (
        <div className="ok-banner" role="status">
          {notice}
          <button className="link-btn" onClick={dismissNotice}>Dismiss</button>
        </div>
      )}

      <div className="tabs" role="tablist" aria-label="Sections" onKeyDown={onTabKeyDown}>
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            aria-selected={tab === t.id}
            aria-controls="tab-panel"
            tabIndex={tab === t.id ? 0 : -1}
            className={`tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
            disabled={t.needsResult && !result}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="error-banner" role="alert">{error}</div>}

      <main id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'scan' && (
          <>
            <UploadForm onSubmit={handleScan} loading={scanning} />
            {scanning && <ScanLoading />}
            {result && (
              <div ref={resultRef}>
                <ScanInput input={scanInput} />
                <ResultView
                  result={result}
                  onGenerateLetter={() => setTab('letter')}
                  onGenerateQuestions={() => setTab('interview')}
                  onDownloadReport={handleDownloadReport}
                  downloading={downloading}
                />
              </div>
            )}
          </>
        )}

        {tab === 'letter' && (
          <CoverLetterPanel letter={letter} tone={tone} onToneChange={setTone} onGenerate={handleGenerateLetter} loading={letterLoading} />
        )}

        {tab === 'interview' && (
          <InterviewPrepPanel questions={questions} onGenerate={handleGenerateQuestions} loading={questionsLoading} />
        )}

        {tab === 'history' && (
          <>
            {compareIds && <CompareView ids={compareIds} onClose={() => setCompareIds(null)} />}
            <HistoryList
              reviews={historyReviews}
              onSelect={openReview}
              onDelete={deleteReview}
              onCompare={(a, b) => setCompareIds([a, b])}
              loading={historyLoading}
            />
          </>
        )}

        {tab === 'account' && <AccountPanel />}
      </main>
    </div>
  );
}
