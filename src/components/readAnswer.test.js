import test from 'node:test';
import assert from 'node:assert/strict';
import { readAnswer } from './readAnswer.js';

function stream(body) {
  const bytes = new TextEncoder().encode(body);
  const chunks = new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
  return new Response(chunks, { headers: { 'Content-Type': 'text/event-stream' } });
}

test('status events are separate from the streamed text and sources', async () => {
  const events = [
    ['status', { stage: 'searching' }], ['status', { stage: 'preparing' }],
    ['delta', { text: 'Hi 👋' }], ['done', { sources: [{ id: 'hello' }] }],
  ];
  const body = events.map(([name, data]) => 'event: ' + name + '\r\ndata: ' + JSON.stringify(data) + '\r\n\r\n').join('');
  const updates = [];
  const answer = await readAnswer(stream(body), t => updates.push(t), s => updates.push(s));
  assert.deepEqual(updates, ['searching', 'preparing', 'Hi 👋']);
  assert.deepEqual(answer, { answer: 'Hi 👋', sources: [{ id: 'hello' }] });
});

test('older JSON responses and interrupted searches', async () => {
  const data = { answer: 'Hello', sources: [] };
  assert.deepEqual(await readAnswer(Response.json(data)), data);
  await assert.rejects(readAnswer(stream('event: status\ndata: {"stage":"searching"}\n\n')), /Incomplete/);
  await assert.rejects(readAnswer(stream('event: error\ndata: {"detail":"Unavailable"}\n\n')), /Unavailable/);
});
