import { useLayoutEffect, useRef, useState } from 'react';
import ThemeSwitch from './ThemeSwitch.jsx';
import { NAV, PROFILE } from '../data/portfolio.js';

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.6 10.6 12 3.4l8.4 7.2V19a1.4 1.4 0 0 1-1.4 1.4h-4.2v-5.6H9.2v5.6H5A1.4 1.4 0 0 1 3.6 19Z" />
    </svg>
  );
}

export default function Navbar({ activeId, isLight, onToggleTheme }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const [focusedId, setFocusedId] = useState(null);
  const underlineId = hoveredId ?? focusedId ?? activeId;
  const linksRef = useRef(null);
  const close = () => {
    setMenuOpen(false);
    setFocusedId(null);
  };

  useLayoutEffect(() => {
    const links = linksRef.current;
    const label = underlineId && links.querySelector(`.nav-link[href="#${underlineId}"] > span`);
    if (!label) {
      links.removeAttribute('data-underline');
      return;
    }

    const alignUnderline = () => {
      const list = links.getBoundingClientRect();
      const text = label.getBoundingClientRect();
      if (!text.width) {
        links.removeAttribute('data-underline');
        return;
      }
      links.style.setProperty('--line-x', `${text.left - list.left - links.clientLeft}px`);
      links.style.setProperty('--line-y', `${text.bottom - list.top - links.clientTop}px`);
      links.style.setProperty('--line-width', `${text.width}px`);
      links.setAttribute('data-underline', '');
    };

    alignUnderline();
    const observer = new ResizeObserver(alignUnderline);
    observer.observe(links);
    links.querySelectorAll('.nav-link > span').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [underlineId, menuOpen]);

  return (
    <header className="site-header">
      <nav className="nav-pill" aria-label="Main navigation">
        <a className="brand-link" href="#hero" onClick={close} aria-label="Home">
          <div className="brand-avatar">
            <HomeIcon />
          </div>
          <div className="brand-meta">
            <span className="brand-name">{PROFILE.name}</span>
            <span className="brand-status">
              <span className="status-dot" /> Available for roles
            </span>
          </div>
        </a>

        <ul ref={linksRef} className={`nav-links${menuOpen ? ' is-open' : ''}`}>
          {NAV.filter((n) => !n.action).map((item) => (
            <li key={item.id}>
                <a
                  className={`nav-link${activeId === item.id ? ' is-active' : ''}`}
                  href={`#${item.id}`}
                  onPointerEnter={(event) => {
                    if (event.pointerType !== 'touch') setHoveredId(item.id);
                  }}
                  onPointerLeave={() => setHoveredId(null)}
                  onFocus={(event) => {
                    if (event.currentTarget.matches(':focus-visible')) setFocusedId(item.id);
                  }}
                  onBlur={() => setFocusedId(null)}
                  onClick={close}
                >
                  <span>{item.label}</span>
                </a>
            </li>
          ))}
          <li className="nav-resume-slot">
            <a
              className="btn-primary nav-resume"
              href={`${import.meta.env.BASE_URL}assets/resume/Kuldeep_Soni_Resume.pdf`}
              download
              onClick={close}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
              </svg>
              <span>Download Resume</span>
            </a>
          </li>
        </ul>

        <div className="nav-actions">
          <ThemeSwitch isLight={isLight} onToggle={onToggleTheme} />
          <button
            className="mobile-menu-btn"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
      </nav>
    </header>
  );
}
