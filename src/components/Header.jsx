import React from 'react';

export default function Header() {
  return (
    <header className="header">
      <div className="header-left">
        <div className="logo">
          <span className="logo-icon">⚡</span>
          <span className="logo-text">SmartBook AI</span>
        </div>
        <span className="badge">AI Powered</span>
      </div>
      <div className="header-right">
        <div className="status-indicator">
          <span className="dot"></span>
          <span>Live Sync Active</span>
        </div>
        <div className="avatar">AK</div>
      </div>
    </header>
  );
}
