import { useEffect, useRef } from 'react';

// Eye openings traced in the portrait's 800 × 800 coordinate system.
const EYES = [
  {
    key: 'left', cx: 333,
    opening: 'M297 338 C297 320 310 309 330 309 C351 309 367 324 367 344 Q364 358 338 358 Q299 359 297 338Z',
    light: '#f2eaf0', shade: '#92879e', skin: '#b86f60',
  },
  {
    key: 'right', cx: 468,
    opening: 'M434 344 C434 324 450 309 471 309 C491 309 505 321 505 338 Q503 359 464 358 Q437 358 434 344Z',
    light: '#fff9f6', shade: '#c9b7b7', skin: '#efaa88',
  },
];
const SIZE = 800;
const EYE_Y = 334;
const MAX_H = 11;
const MAX_V = 8;
const LERP = 0.14;
const MAX_TILT = 6;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export default function Avatar() {
  const frameRef = useRef(null);
  const containerRef = useRef(null);
  const pupilRefs = useRef({});

  useEffect(() => {
    const frame = frameRef.current;
    const container = containerRef.current;
    if (!frame || !container) return undefined;

    let gazeX = 0;
    let gazeY = 0;
    let tiltX = 0;
    let tiltY = 0;
    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let rafId = 0;
    let blinkTimer = 0;
    let blinkEnd = 0;

    const onMouseMove = (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };
    const onTouchMove = (e) => {
      if (e.touches.length) {
        mouseX = e.touches[0].clientX;
        mouseY = e.touches[0].clientY;
      }
    };
    const onTouchEnd = () => {
      mouseX = window.innerWidth / 2;
      mouseY = window.innerHeight / 2;
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const rect = frame.getBoundingClientRect();
      if (rect.width === 0) return;

      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      // Track from the midpoint so a nearby cursor never pulls the eyes together.
      const dx = mouseX - cx;
      const dy = mouseY - (rect.top + rect.height * EYE_Y / SIZE);
      const range = Math.max(rect.width * 1.2, Math.hypot(dx, dy));
      gazeX += (MAX_H * dx / range - gazeX) * LERP;
      gazeY += (MAX_V * dy / range - gazeY) * LERP;
      const offset = `translate(${gazeX} ${gazeY})`;
      EYES.forEach(({ key }) => pupilRefs.current[key]?.setAttribute('transform', offset));

      const nx = clamp((mouseX - cx) / (window.innerWidth / 2), -1, 1);
      const ny = clamp((mouseY - cy) / (window.innerHeight / 2), -1, 1);
      tiltX += (-ny * MAX_TILT - tiltX) * LERP;
      tiltY += (nx * MAX_TILT - tiltY) * LERP;
      container.style.transform = `perspective(900px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
    };

    const scheduleBlink = () => {
      blinkTimer = window.setTimeout(() => {
        frame.classList.add('is-blinking');
        blinkEnd = window.setTimeout(() => {
          frame.classList.remove('is-blinking');
          scheduleBlink();
        }, 160);
      }, 3500 + Math.random() * 3000);
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    animate();
    scheduleBlink();

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(blinkTimer);
      clearTimeout(blinkEnd);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, []);

  return (
    <div className="interactive-avatar-container" id="interactiveAvatar" ref={containerRef}>
      <div
        className="avatar-circle-frame"
        ref={frameRef}
      >
        <img
          src="/assets/kuldeep-soni-avatar.png"
          alt="Kuldeep Soni Avatar"
          className="avatar-img-layer avatar-base-layer"
          fetchPriority="high"
          draggable="false"
        />
        <svg className="avatar-eyes" viewBox="0 0 800 800" aria-hidden="true">
          {EYES.map(({ key, cx, opening, light, shade, skin }) => (
            <g key={key}>
              <defs>
                <clipPath id={`eye-${key}`}><path d={opening} /></clipPath>
                <radialGradient id={`white-${key}`} cx="54%" cy="60%" r="64%">
                  <stop stopColor={light} />
                  <stop offset="0.4" stopColor={light} />
                  <stop offset="1" stopColor={shade} />
                </radialGradient>
                <linearGradient id={`shadow-${key}`} x2="0" y2="1">
                  <stop stopColor="#391725" stopOpacity="0.62" />
                  <stop offset="0.4" stopColor="#391725" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path className="avatar-lid" d={opening} fill={skin} />
              <g className="avatar-eye" clipPath={`url(#eye-${key})`}>
                <path d={opening} fill={`url(#white-${key})`} />
                <g ref={(el) => { pupilRefs.current[key] = el; }}>
                  <image
                    href="/assets/avatar-pupil.png"
                    x={cx - 33} y={EYE_Y - 35} width="64" height="64"
                    style={{ clipPath: 'circle(31.5% at 51% 55%)', transformBox: 'fill-box' }}
                  />
                </g>
                <path d={opening} fill={`url(#shadow-${key})`} />
              </g>
            </g>
          ))}
        </svg>
      </div>

    </div>
  );
}
