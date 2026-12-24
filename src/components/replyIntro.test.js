import test from 'node:test';
import assert from 'node:assert/strict';
import { createReplyIntro } from './replyIntro.js';

for (const offline of [false, true]) {
  test(offline ? 'offline fallback clears early text' : 'fast stream waits for all three labels', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const seen = [];
    const intro = createReplyIntro(s => seen.push(s), text => seen.push(text));
    intro.push('Partial');
    intro.push('Partial answer');
    if (offline) intro.useSaved();
    t.mock.timers.tick(299);
    assert.deepEqual(seen, ['thinking']);
    t.mock.timers.tick(300);
    assert.deepEqual(seen, ['thinking', offline ? 'saved' : 'searching']);
    t.mock.timers.tick(300);
    assert.equal(seen.at(-1), 'preparing');
    t.mock.timers.tick(1);
    await intro.ready;
    assert.equal(seen.at(-1), offline ? 'preparing' : 'Partial answer');
    assert.equal(seen.length, offline ? 3 : 4);
  });
}

test('late text passes through immediately and cancellation suppresses pending updates', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const seen = [];
  const intro = createReplyIntro(() => {}, s => seen.push(s));
  t.mock.timers.tick(1500);
  await intro.ready;
  intro.push('First late word');
  assert.deepEqual(seen, ['First late word']);
  const cancelled = createReplyIntro(s => seen.push(s), s => seen.push(s));
  cancelled.push('Discard');
  cancelled.cancel();
  t.mock.timers.tick(1000);
  assert.deepEqual(seen, ['First late word', 'thinking']);
});
