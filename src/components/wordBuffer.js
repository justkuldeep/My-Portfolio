import { gsap } from 'gsap';

// readAnswer supplies cumulative text. Only reveal a word once its boundary
// is known, even when the server splits it across multiple events.
export function createWordBuffer(render) {
  let text = '';
  let cursor = 0;
  let timer;
  let completed;
  let cancelled = false;

  function reveal() {
    timer = null;
    if (cancelled) return;
    const rest = text.slice(cursor);
    const word = rest.match(/^\s*\S+/u)?.[0];
    if (!word || (!completed && word.length === rest.length)) {
      if (completed) completed();
      return;
    }

    cursor += word.length;
    render(text.slice(0, cursor));
    // Speed up slightly for long backlogs, with a short pause at sentence ends.
    const delay = rest.length > 500 ? 0.035 : 0.055;
    timer = gsap.delayedCall(delay + (/[.!?]$/.test(word) ? 0.08 : 0), reveal);
  }

  function push(value) {
    text = value.trimStart();
    if (!timer) reveal();
  }

  return {
    push,
    finish(answer) {
      if (cancelled) return Promise.resolve();
      return new Promise((resolve) => {
        completed = resolve;
        push(answer);
      });
    },
    cancel() {
      cancelled = true;
      timer?.kill();
      completed?.();
    },
  };
}
