import assert from 'node:assert';
import test from 'node:test';
import { BatchQueue } from '../core/BatchQueue.js';
import { ParsedTrack } from '../core/types.js';

test('BatchQueue manages item state and queue order correctly', () => {
  const dummyTrack: ParsedTrack = {
    id: 'track-1',
    albumName: 'Test Album',
    trackNumber: 1,
    title: 'Test Song',
    subtitle: 'Overture',
    lyrics: '[Chorus]\nHello World',
    metadata: { genre: 'Pop' },
    rawContent: ''
  };

  const queue = new BatchQueue([dummyTrack]);

  assert.strictEqual(queue.getItems().length, 1);
  assert.strictEqual(queue.getItems()[0].status, 'IDLE');

  const pending = queue.getNextPending();
  assert.ok(pending);
  assert.strictEqual(pending.id, 'track-1');

  queue.updateStatus('track-1', 'GENERATING', { progress: 50 });
  assert.strictEqual(queue.getItem('track-1')?.status, 'GENERATING');

  queue.updateStatus('track-1', 'SUCCESS', { progress: 100, audioUrl: 'http://example.com/song.mp3' });
  assert.strictEqual(queue.getItem('track-1')?.status, 'SUCCESS');
  assert.strictEqual(queue.getItem('track-1')?.audioUrl, 'http://example.com/song.mp3');

  assert.strictEqual(queue.getNextPending(), undefined);
});
