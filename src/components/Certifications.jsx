import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import SectionHead from './SectionHead.jsx';
import { CERTIFICATIONS, CERTIFICATIONS_INTRO } from '../data/portfolio.js';

// Match the thumbnail's cover crop without stretching the full certificate.
function certificateFrames(panel, thumb) {
  const target = thumb.getBoundingClientRect();
  const box = panel.getBoundingClientRect();
  const image = panel.querySelector('img');
  const rect = image.getBoundingClientRect();
  const fit = Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
  const scale = Math.max(target.width / image.naturalWidth, target.height / image.naturalHeight) / fit;
  const cx = rect.left + rect.width / 2 - box.left;
  const cy = rect.top + rect.height / 2 - box.top;
  const x = target.left + target.width / 2 - box.left - cx * scale;
  const y = target.top + target.height / 2 - box.top - cy * scale;
  const halfW = target.width / (2 * scale);
  const halfH = target.height / (2 * scale);

  return [
    {
      transform: `translate(${x}px, ${y}px) scale(${scale})`,
      clipPath: `inset(${cy - halfH}px ${box.width - cx - halfW}px ${box.height - cy - halfH}px ${cx - halfW}px)`,
    },
    { transform: 'translate(0, 0) scale(1)', clipPath: 'inset(0)' },
  ];
}

/** Full-size certificate viewer: Esc / backdrop click / ✕ to close. */
function Viewer({ cert: initial, trigger, onClose }) {
  const [cert, setCert] = useState(initial);
  const [slide, setSlide] = useState(null);
  const closeRef = useRef(null);
  const panelRef = useRef(null);
  const backdropRef = useRef(null);
  const motion = useRef(null);
  const index = CERTIFICATIONS.indexOf(cert);

  const navigate = useCallback((direction) => {
    if (motion.current?.panel.playState !== 'finished' || motion.current.panel.playbackRate < 0) return;
    const count = CERTIFICATIONS.length;
    const next = CERTIFICATIONS[(index + direction + count) % count];
    setSlide((current) => current ?? { next, direction, ready: false });
  }, [index]);

  const finishSlide = () => {
    setCert(slide.next);
    setSlide(null);
  };

  const close = useCallback(() => {
    const animations = motion.current;
    if (!animations) {
      onClose();
      return;
    }
    const { panel, backdrop } = animations;
    if (panel.playbackRate < 0) return;
    panel.onfinish = onClose;
    panel.reverse();
    backdrop.reverse();
  }, [onClose]);

  useLayoutEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') navigate(-1);
      if (e.key === 'ArrowRight') navigate(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, navigate]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const card = trigger.closest('.cert-card');
    const thumb = card.querySelector('.cert-thumb');
    // Keep the return target fixed when the overlay takes hover and focus.
    const previousTransform = card.style.transform;
    card.style.transform = getComputedStyle(card).transform;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timing = { duration: 700, easing: 'ease-in-out', fill: 'both' };
    const image = panel.querySelector('img');
    const open = () => {
      panel.style.visibility = '';
      if (!image.naturalWidth) return;
      motion.current = {
        panel: panel.animate(certificateFrames(panel, thumb), timing),
        backdrop: backdropRef.current.animate([{ opacity: 0 }, { opacity: 1 }], timing),
      };
      thumb.classList.add('is-viewing');
    };
    if (image.complete) open();
    else {
      panel.style.visibility = 'hidden';
      image.addEventListener('load', open);
      image.addEventListener('error', open);
    }

    closeRef.current?.focus({ preventScroll: true });
    return () => {
      image.removeEventListener('load', open);
      image.removeEventListener('error', open);
      motion.current?.panel.cancel();
      motion.current?.backdrop.cancel();
      motion.current = null;
      thumb.classList.remove('is-viewing');
      document.body.style.overflow = prev;
      card.style.transform = previousTransform;
      trigger.focus({ preventScroll: true });
    };
  }, [trigger]);

  return (
    <div className="cert-viewer" role="dialog" aria-modal="true" aria-label={cert.title}>
      <div className="cert-backdrop" ref={backdropRef} onClick={close} />
      <div className="cert-viewer-panel" ref={panelRef}>
        <button className="cert-viewer-close" ref={closeRef} onClick={close} aria-label="Close certificate">
          ✕
        </button>
        <div
          className={`cert-stage${slide?.ready ? ' is-sliding' : ''}`}
          style={{ '--slide-from': slide?.direction === -1 ? '-100%' : '100%' }}
        >
          <img key={cert.id} src={cert.image} alt={`${cert.title} — ${cert.issuer} certificate`} />
          {slide && (
            <img
              key={slide.next.id}
              src={slide.next.image}
              alt=""
              onLoad={() => setSlide({ ...slide, ready: true })}
              onError={() => setSlide(null)}
              onAnimationEnd={finishSlide}
            />
          )}
        </div>
        <div className="cert-viewer-bar" aria-live="polite">
          <div>
            <strong>{cert.title}</strong>
            <span>
              {cert.issuer} · {cert.date}
            </span>
          </div>
          <div className="cert-viewer-links">
            {cert.verify && (
              <a href={cert.verify} target="_blank" rel="noopener noreferrer">
                Verify on Credly ↗
              </a>
            )}
            <a href={cert.file} target="_blank" rel="noopener noreferrer">
              Open original ↗
            </a>
          </div>
        </div>
      </div>
      {CERTIFICATIONS.length > 1 && (
        <div className="cert-navigation">
          <button type="button" aria-label="Previous certificate" onClick={() => navigate(-1)}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m15 5-7 7 7 7" />
            </svg>
          </button>
          <button type="button" aria-label="Next certificate" onClick={() => navigate(1)}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m9 5 7 7-7 7" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

export default function Certifications() {
  const [open, setOpen] = useState(null);
  const closeViewer = useCallback(() => setOpen(null), []);

  return (
    <section className="section-shell certifications-section" id="certifications">
      <div className="container">
        <SectionHead navId="certifications" title={CERTIFICATIONS_INTRO.title} lead={CERTIFICATIONS_INTRO.lead} />

        {CERTIFICATIONS.length > 0 ? (
          <div className="cert-grid">
            {CERTIFICATIONS.map((c) => (
              <article className="cert-card" key={c.id}>
                <button className="cert-thumb" onClick={(e) => setOpen({ cert: c, trigger: e.currentTarget })} aria-label={`View ${c.title} certificate`}>
                  <img src={c.image} alt="" loading="lazy" draggable="false" />
                  <span className="cert-thumb-hint">View certificate</span>
                </button>

                <div className="cert-body">
                  <div className="cert-meta-row">
                    <span className="cert-issuer">{c.issuer}</span>
                    <span className="cert-date">{c.date}</span>
                  </div>
                  <h3 className="cert-title">{c.title}</h3>
                  <p className="cert-type">{c.type}</p>

                  <div className="cert-facts">
                    {c.facts.map((f) => (
                      <span key={f}>{f}</span>
                    ))}
                  </div>

                  <div className="cert-links">
                    <button className="cert-link-btn" onClick={(e) => setOpen({ cert: c, trigger: e.currentTarget })}>
                      View
                    </button>
                    {c.verify && (
                      <a className="cert-link-btn" href={c.verify} target="_blank" rel="noopener noreferrer">
                        Verify <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="cert-empty">Certifications are being added — check back soon.</div>
        )}
      </div>

      {open && <Viewer cert={open.cert} trigger={open.trigger} onClose={closeViewer} />}
    </section>
  );
}
