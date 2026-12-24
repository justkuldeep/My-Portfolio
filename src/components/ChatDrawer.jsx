import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { offlineAnswer } from './offlineAnswer.js';
import { readAnswer } from './readAnswer.js';
import { createWordBuffer } from './wordBuffer.js';
import { createReplyIntro } from './replyIntro.js';

gsap.registerPlugin(useGSAP);

const API_URL = (import.meta.env.VITE_RAG_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:8000' : 'https://portfolio-rag-api-xcd9.onrender.com')).replace(/\/+$/, '');
const STAGES = {
  thinking: 'Thinking…',
  searching: 'Searching the portfolio…',
  preparing: 'Preparing your answer…',
  saved: 'Searching saved details…',
};
const SUBTITLE = "Kuldeep's portfolio assistant";
const WELCOME =
  "Hi! I'm Nova, Kuldeep's personal portfolio assistant. Ask me anything about his projects, skills, education, certifications or availability.";

// Nova's logo: a four-point nova star on the portfolio's orange accent.
// It always fills its parent box, so it can never be cropped.
function NovaLogo() {
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 64 64"
      style={{ display: 'block' }}
      role="img"
      aria-label="Nova logo"
    >
      <defs>
        <linearGradient id="nova-bg" x1="10" y1="4" x2="54" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f59a5c" />
          <stop offset="0.55" stopColor="#e06835" />
          <stop offset="1" stopColor="#b8441b" />
        </linearGradient>
        <radialGradient id="nova-glow" cx="32" cy="32" r="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill="url(#nova-bg)" />
      <circle cx="32" cy="32" r="29.5" fill="none" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
      <circle cx="32" cy="32" r="22" fill="url(#nova-glow)" />
      <path
        d="M32 9 C33.6 23 41 30.4 55 32 C41 33.6 33.6 41 32 55 C30.4 41 23 33.6 9 32 C23 30.4 30.4 23 32 9 Z"
        fill="#ffffff"
      />
      <path
        d="M48.5 11 C49.1 15.3 51 17.2 55.3 17.8 C51 18.4 49.1 20.3 48.5 24.6 C47.9 20.3 46 18.4 41.7 17.8 C46 17.2 47.9 15.3 48.5 11 Z"
        fill="#ffffff"
        fillOpacity="0.9"
      />
      <circle cx="16" cy="47.5" r="1.6" fill="#ffffff" fillOpacity="0.75" />
    </svg>
  );
}

// Keep related links together, but separate projects even in compact replies.
function spaceReply(text) {
  return text
    .replace(/\r?\n(?:[ \t]*\r?\n)*/g, '\n\n')
    .replace(/(https?:\/\/\S+)[ \t]+(?=[A-Z]|\*\*[A-Z]|\d+[.)] |[-•] )/g, (match, link) =>
      /[,;:]$/.test(link) ? match : link + '\n\n'
    );
}

// Escape everything (including quotes) first, then add a tiny bit of markdown.
function formatResponse(text) {
  if (!text) return '';
  let s = String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  s = s.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/`([^`]+)`/g, '<code class="chat-code">$1</code>');
    s = s.replace(/(https?:\/\/[^\s<]+)/g, (match) => {
    let url = match;
    let trail = '';
    const trailRe = /(&quot;|&#39;|&gt;|&amp;|[.,;:!?)\]}'"*])$/;
    while (trailRe.test(url)) {
      // keep a closing ")" if the URL has a matching "("
      if (url.endsWith(')') && (url.match(/\(/g) || []).length >= (url.match(/\)/g) || []).length) break;
      const m = url.match(trailRe)[0];
      url = url.slice(0, -m.length);
      trail = m + trail;
    }
    return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="chat-link">${url} ↗</a>${trail}`;
  });
  s = s.replace(/^- (.*$)/gim, '<li style="margin-left:16px;">$1</li>');
   s = s.replace(/\n/g, '<br>');
  return s;
}

const ChatBubble = memo(function ChatBubble({ message, animate }) {
  const ref = useRef(null);

  useGSAP(() => {
    if (!animate) return;
    gsap.from(ref.current, {
      y: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 4 : 16,
      autoAlpha: 0,
      duration: 0.5,
      ease: 'power2.out',
      clearProps: 'transform,opacity,visibility',
    });
  }, { scope: ref });

  return (
    <div ref={ref} className={`chat-bubble ${message.role}${message.alert ? ' system-alert' : ''}`}>
      <span dangerouslySetInnerHTML={{ __html: formatResponse(message.role === 'assistant' ? spaceReply(message.text) : message.text) }} />
      {message.preview && <small className="nova-preview-label">Offline preview</small>}
      {message.sources?.length > 0 && (
        <details className="sources-accordion">
          <summary>{message.sources.length} {message.sources.length === 1 ? 'source' : 'sources'}</summary>
          {message.sources.map(s => <div key={s.id}>{s.title || s.id}</div>)}
        </details>
      )}
    </div>
  );
});

export default function ChatDrawer({ open, onClose }) {
  const [messages, setMessages] = useState([{ role: 'assistant', text: WELCOME }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState('thinking');
  const [online, setOnline] = useState(false);
  const retryAt = useRef(0);
  const statusLabel = online ? SUBTITLE : 'Offline preview';

  const historyRef = useRef([]);
  const bufferRef = useRef(null);
  const bodyRef = useRef(null);
  const scrollTo = useRef(null);
  const lastBottom = useRef(null);
  const inputRef = useRef(null);
  const onlineRef = useRef(false);

  useEffect(() => () => bufferRef.current?.cancel(), []);

  const checkHealth = useCallback(async () => {
    if (Date.now() < retryAt.current) return;
    try {
      const res = await fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(3000) });
      if (res.ok && Date.now() >= retryAt.current) {
        onlineRef.current = true;
        setOnline(true);
        return true;
      }
    } catch (_) {
      /* backend asleep or offline */
    }
    onlineRef.current = false;
    setOnline(false);
    return false;
  }, []);

  // First check on load (this request also wakes a sleeping free-tier server).
  useEffect(() => {
    checkHealth();
    const offline = () => { onlineRef.current = false; setOnline(false); };
    const reconnect = () => { retryAt.current = 0; checkHealth(); };
    window.addEventListener('offline', offline);
    window.addEventListener('online', reconnect);
    return () => {
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', reconnect);
    };
  }, [checkHealth]);

  // Re-check often while asleep so the chat switches to live answers as soon as it is ready.
  useEffect(() => {
    const id = setInterval(checkHealth, online ? 30000 : 10000);
    return () => clearInterval(id);
  }, [checkHealth, online]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useGSAP(() => {
    scrollTo.current = gsap.quickTo(bodyRef.current, 'scrollTop', {
      duration: 0.5,
      ease: 'power2.out',
    });
  }, { scope: bodyRef });

  useLayoutEffect(() => {
    if (!open) {
      lastBottom.current = null;
      return;
    }
    const el = bodyRef.current;
    const bottom = el.scrollHeight - el.clientHeight;
    // Streaming text can update many times before it wraps onto a new line.
    if (lastBottom.current === bottom) return;
    lastBottom.current = bottom;
    // Follow each new line promptly while keeping the longer glide for messages.
    const streaming = busy && messages.at(-1)?.role === 'assistant';
    scrollTo.current.tween.duration(streaming ? 0.16 : busy ? 0.2 : 0.5);
    const start = el.scrollTop + el.lastElementChild.getBoundingClientRect().top - el.getBoundingClientRect().top - 14;
    scrollTo.current(messages.at(-1)?.preview ? Math.min(bottom, start) : bottom, el.scrollTop);
  }, [messages, open, busy]);

  const send = useCallback(
    async (question) => {
      const q = (question || '').trim();
      if (!q || busy) return;
      setMessages((m) => [...m, { role: 'user', text: q }]);
      setInput('');
      setBusy(true);

      const showAnswer = (text, sources, preview = false) =>
        setMessages((m) => [
          ...(m.at(-1)?.role === 'assistant' ? m.slice(0, -1) : m),
          { role: 'assistant', text, sources, preview },
        ]);
      let buffer = createWordBuffer(showAnswer);
      const intro = createReplyIntro(setStage, buffer.push);
      const controller = new AbortController();
      bufferRef.current = {
        cancel() {
          controller.abort();
          intro.cancel();
          buffer.cancel();
        },
      };
      const remember = ({ answer, sources }) => {
        historyRef.current = [
          ...historyRef.current.slice(-4),
          { role: 'user', content: q },
          { role: 'assistant', content: answer.slice(0, 1500), sources },
        ];
      };
      const showPreview = async () => {
        buffer.cancel();
        intro.useSaved();
        buffer = createWordBuffer(showAnswer);
        const data = offlineAnswer(q, historyRef.current);
        await intro.ready;
        await buffer.finish(data.answer);
        if (controller.signal.aborted) return;
        remember(data);
        showAnswer(data.answer, data.sources, true);
      };

      try {
        if (!onlineRef.current || navigator.onLine === false) {
          await showPreview();
          return;
        }
        const res = await fetch(`${API_URL}/ask`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
          body: JSON.stringify({
            question: q,
            history: historyRef.current.map(({ role, content }) => ({ role, content })),
          }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
        });
        if (res.status === 429) retryAt.current = Date.now() + 60000;
        if (!res.ok) throw new Error('ask failed');
        const data = await readAnswer(res, intro.push);
        if (!data.answer?.trim()) throw new Error('empty answer');
        await intro.ready;
        await buffer.finish(data.answer);
        if (controller.signal.aborted) return;
        remember(data);
        showAnswer(data.answer, data.sources);
      } catch (_) {
        if (controller.signal.aborted) return;
        retryAt.current = Math.max(retryAt.current, Date.now() + 10000);
        onlineRef.current = false;
        setOnline(false);
        await showPreview();
      } finally {
        intro.cancel();
        bufferRef.current = null;
        setBusy(false);
      }
    },
    [busy]
  );

  return (
    <div className={`chat-drawer-container${open ? ' is-open' : ''}`} role="dialog" aria-label="Nova, Kuldeep Soni's personal portfolio assistant">
      <div className="chat-drawer-header">
        <div className="drawer-header-left">
          <div
            className="drawer-avatar"
            style={{
              width: 42,
              height: 42,
              minWidth: 42,
              flexShrink: 0,
              padding: 0,
              background: 'transparent',
              boxShadow: 'none',
              border: 'none',
              borderRadius: '50%',
              overflow: 'visible',
              display: 'block',
            }}
          >
            <NovaLogo />
          </div>
          <div className="drawer-header-meta">
            <h4>Nova</h4>
            <span>
              <span className="status-dot" style={{ background: online ? 'var(--badge-live)' : '#f59e0b' }} /> {statusLabel}
            </span>
          </div>
        </div>
        <button className="drawer-close-btn" onClick={onClose} aria-label="Close chat">×</button>
      </div>

      {!online && (
        <p className="chat-service-note" role="status">
          In offline preview, Nova uses Kuldeep’s saved profile, so answers may be less detailed.
          {Date.now() < Date.parse('2027-01-01T00:00:00+05:30') && (
            <> Live chat is expected to resume on <strong>1 January</strong> when the monthly free credits reset.</>
          )}
        </p>
      )}

      <div className="chat-drawer-messages" ref={bodyRef}>
        {messages.map((m, i) => (
          <ChatBubble key={i} message={m} animate={m.role === 'user'} />
        ))}
        {busy && messages.at(-1)?.role === 'user' && (
          <div className="nova-stage" data-stage={stage} role="status" aria-atomic="true">
            {STAGES[stage]}
          </div>
        )}
      </div>

      <form
        className="terminal-input-bar"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input
          ref={inputRef}
          type="text"
          className="terminal-input"
          placeholder="Ask Nova a question…"
          maxLength={500}
          autoComplete="off"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" className="btn-send" disabled={busy} aria-label="Send query">↗</button>
      </form>
    </div>
  );
}
