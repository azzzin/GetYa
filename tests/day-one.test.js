import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { test } from 'node:test';
import { START, SUMMARY, TOPICS, endingStart, endingTier, scenes, summarize, topics } from '../src/dayOne/story.js';

test('all final design frames are reachable, and all referenced design assets are local', () => {
  const pending = [START, ...topics.map(topic => topic.next)];
  for (const { route } of topics) {
    for (const tier of ['low', 'middle', 'high']) pending.push(endingStart(route, tier));
  }
  const seen = new Set();
  while (pending.length) {
    const id = pending.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    const scene = scenes[id];
    assert.ok(scene, `missing frame 70:${id}`);
    if (scene.next) pending.push(scene.next);
    for (const choice of scene.choices ?? []) {
      assert.ok(choice.text.trim(), `empty choice at 70:${id}`);
      assert.equal(choice.box[2], 929, `choice width at 70:${id}`);
      pending.push(choice.next ?? scene.next);
    }
    for (const { file } of [scene.background, scene.picture, scene.bubble, scene.arrow, scene.mascot,
      ...(scene.decorations ?? []), ...(scene.doors ?? []), ...(scene.choices ?? [])].filter(Boolean)) {
      const path = file.startsWith('/') ? `public${file}` : `public/assets/day-one/${file}`;
      assert.ok(statSync(path).size > 0, path);
    }
  }
  assert.equal(seen.size, 136);
  assert.ok(seen.has(TOPICS) && seen.has(SUMMARY));
});

test('routes have eight and eleven scored choices and keep distinct 6:30 PM reactions', () => {
  const expected = { career: 8, friend: 11 };
  for (const { route, next } of topics) {
    let scene = scenes[next];
    const scored = [];
    const reactions = [];
    while (scene.kind !== 'summary') {
      const choices = scene.choices;
      if (choices?.[0].type) scored.push(scene.title);
      if (scene.title === '6:30 PM 선택지') reactions.push(...choices.map(choice => choice.next));
      scene = scenes[choices?.[0].next ?? scene.next];
    }
    assert.equal(scored.length, expected[route]);
    assert.equal(new Set(reactions).size, 4);
    assert.equal(new Set(reactions.map(id => scenes[id].next)).size, 1);
  }
});

test('AI use is not counted as delegated judgment, and the ending boundaries are inclusive', () => {
  const counts = summarize(['info', 'info', 'support', 'delegate', 'self', 'self']);
  assert.deepEqual(counts, { info: 2, support: 1, delegate: 1, self: 2 });
  assert.deepEqual([0, 1, 2, 3, 4, 8].map(count => endingTier('career', count)),
    ['low', 'low', 'middle', 'middle', 'high', 'high']);
  assert.deepEqual([0, 2, 3, 5, 6, 11].map(count => endingTier('friend', count)),
    ['low', 'low', 'middle', 'middle', 'high', 'high']);
});
