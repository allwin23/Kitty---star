import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const pickerUrl = pathToFileURL(
  path.join(ROOT_DIR, 'frontend', 'src', 'stores', 'vocabulary-picker.ts')
).href;
const { pickNonRepeatingWords } = await import(pickerUrl);

const webVocab = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'frontend', 'src', 'data', 'vocabulary.json'), 'utf8')
);
const expoVocab = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'assets', 'data', 'vocabulary.json'), 'utf8')
);

test('vocabulary.json contains 120 unique words synced between web and Expo datasets', () => {
  assert.equal(webVocab.length, 120);
  assert.equal(expoVocab.length, 120);
  assert.deepEqual(webVocab, expoVocab);

  const ids = new Set(webVocab.map((w) => w.id));
  const words = new Set(webVocab.map((w) => w.word.toLowerCase()));
  assert.equal(ids.size, 120);
  assert.equal(words.size, 120);

  for (const item of webVocab) {
    assert.ok(item.id && item.word && item.meaning && item.partOfSpeech && item.example);
    assert.ok(Array.isArray(item.synonyms) && item.synonyms.length > 0);
    assert.ok(Array.isArray(item.antonyms) && item.antonyms.length > 0);
  }
});

test('pickNonRepeatingWords covers every unlearned word across batches before cycling and never repeats back-to-back', () => {
  let usedWordIds = [];
  let currentIds = [];
  const seenInFirstPass = new Set();

  // 24 batches * 5 words = all 120 words with zero repeats
  for (let i = 0; i < 24; i++) {
    const res = pickNonRepeatingWords({
      allWords: webVocab,
      usedWordIds,
      excludeCurrentIds: currentIds,
      count: 5,
    });
    assert.equal(res.selected.length, 5);
    assert.equal(res.cycleReset, false);

    for (const w of res.selected) {
      assert.ok(!seenInFirstPass.has(w.id), `Word ${w.id} repeated before full 120-word pass`);
      assert.ok(!currentIds.includes(w.id), `Word ${w.id} repeated back-to-back`);
      seenInFirstPass.add(w.id);
    }

    usedWordIds = res.nextUsedWordIds;
    currentIds = res.selected.map((w) => w.id);
  }

  assert.equal(seenInFirstPass.size, 120);

  // Batch 25 resets cycle cleanly and excludes batch 24 currentIds
  const nextCycle = pickNonRepeatingWords({
    allWords: webVocab,
    usedWordIds,
    excludeCurrentIds: currentIds,
    count: 5,
  });
  assert.equal(nextCycle.cycleReset, true);
  assert.equal(nextCycle.selected.length, 5);
  assert.equal(nextCycle.nextUsedWordIds.length, 5);
  for (const w of nextCycle.selected) {
    assert.ok(!currentIds.includes(w.id), 'Must not repeat previous batch on cycle rollover');
  }
});

test('pickNonRepeatingWords skips learnedWordIds until all unlearned words are used', () => {
  const learnedWordIds = webVocab.slice(0, 100).map((w) => w.id);
  const res = pickNonRepeatingWords({
    allWords: webVocab,
    usedWordIds: [],
    learnedWordIds,
    count: 5,
  });

  const learnedSet = new Set(learnedWordIds);
  for (const w of res.selected) {
    assert.ok(!learnedSet.has(w.id), `Skipped unlearned words check failed for ${w.id}`);
  }
});
