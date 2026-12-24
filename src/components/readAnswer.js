// Nova sends one JSON data line per SSE event. Network reads can split
// an event (or a UTF-8 character), or contain several events at once.
export async function readAnswer(response, onProgress, onStage) {
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    return response.json();
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let answer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error('Incomplete answer');
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop();
      for (const frame of frames) {
        const event = /^event: *(.*)$/m.exec(frame)?.[1];
        if (!event) continue;
        const data = JSON.parse(/^data: *(.*)$/m.exec(frame)?.[1]);
        if (event === 'error') throw new Error(data.detail);
        if (event === 'status' && ['searching', 'preparing'].includes(data.stage)) {
          onStage?.(data.stage);
        }
        if (event === 'done') return { answer: answer.trim(), sources: data.sources };
        if (event === 'delta') {
          answer += data.text;
          onProgress(answer);
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
