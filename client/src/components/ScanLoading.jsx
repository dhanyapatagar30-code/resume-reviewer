import React from 'react';

export default function ScanLoading() {
  return (
    <div className="panel scan-loading" role="status" aria-live="polite">
      <div className="scan-bar" />
      <div className="msg">reading resume // scoring against ats</div>
    </div>
  );
}
