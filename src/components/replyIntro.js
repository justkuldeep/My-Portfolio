// Start the request immediately. Hold only the latest cumulative text until
// all three labels have had a chance to paint, even for cached responses.
export function createReplyIntro(setStage, showText) {
  let offline = false;
  let phase = 0;
  let pending = '';
  let release;
  const ready = new Promise(resolve => { release = resolve; });
  setStage('thinking');
  const search = setTimeout(() => {
    phase = 1;
    setStage(offline ? 'saved' : 'searching');
  }, 300);
  const prepare = setTimeout(() => {
    phase = 2;
    setStage('preparing');
  }, 600);
  const start = setTimeout(() => {
    phase = 3;
    if (pending) showText(pending);
    pending = '';
    release();
  }, 900);

  return {
    ready,
    push(text) {
      if (phase === 3) showText(text);
      else pending = text;
    },
    useSaved() {
      offline = true;
      pending = '';
      if (phase === 1) setStage('saved');
    },
    cancel() {
      clearTimeout(search);
      clearTimeout(prepare);
      clearTimeout(start);
      pending = '';
      release();
    },
  };
}
