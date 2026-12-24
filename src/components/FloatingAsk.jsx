import { navItem } from '../data/portfolio.js';

/** The one and only Ask AI button — fixed bottom-right, toggles the chat drawer. */
export default function FloatingAsk({ open, onToggle }) {
  const label = navItem('ask-ai').label;
  return (
    <button
      className="floating-chat-trigger"
      onClick={onToggle}
      aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
      aria-expanded={open}
    >
      <span className="chat-trigger-icon" aria-hidden="true">
        <span>💬</span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round">
          <path d="M5 5l14 14M19 5 5 19" />
        </svg>
      </span>
      <span className="chat-trigger-label">{label}</span>
    </button>
  );
}
