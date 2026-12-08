export interface Word {
  id: string;
  word: string;
  meaning: string;
  partOfSpeech: string;
  synonyms: string[];
  antonyms: string[];
  example: string;
}

export interface PickWordsOptions {
  allWords: Word[];
  usedWordIds: string[];
  learnedWordIds?: string[];
  excludeCurrentIds?: string[];
  count: number;
  randomFn?: () => number;
}

export interface PickWordsResult {
  selected: Word[];
  nextUsedWordIds: string[];
  cycleReset: boolean;
}

function fisherYatesShuffle<T>(items: T[], randomFn: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Picks `count` non-repeating vocabulary words by prioritizing unseen and unlearned
 * words first, excluding the currently displayed batch, and resetting the cycle cleanly
 * once all eligible words have been covered.
 */
export function pickNonRepeatingWords({
  allWords,
  usedWordIds,
  learnedWordIds = [],
  excludeCurrentIds = [],
  count,
  randomFn = Math.random,
}: PickWordsOptions): PickWordsResult {
  if (allWords.length === 0 || count <= 0) {
    return { selected: [], nextUsedWordIds: usedWordIds, cycleReset: false };
  }

  const usedSet = new Set(usedWordIds);
  const learnedSet = new Set(learnedWordIds);
  const currentSet = new Set(excludeCurrentIds);

  const unseenUnlearned = allWords.filter(
    (w) => !usedSet.has(w.id) && !learnedSet.has(w.id) && !currentSet.has(w.id)
  );

  if (unseenUnlearned.length >= count) {
    const selected = fisherYatesShuffle(unseenUnlearned, randomFn).slice(0, count);
    return {
      selected,
      nextUsedWordIds: Array.from(new Set([...usedWordIds, ...selected.map((w) => w.id)])),
      cycleReset: false,
    };
  }

  // Take remaining unseen unlearned words first before starting a fresh cycle.
  const selected: Word[] = fisherYatesShuffle(unseenUnlearned, randomFn);
  const pickedSet = new Set(selected.map((w) => w.id));

  // Refill from unlearned words (not in current batch and not already picked).
  const refillUnlearned = fisherYatesShuffle(
    allWords.filter((w) => !learnedSet.has(w.id) && !currentSet.has(w.id) && !pickedSet.has(w.id)),
    randomFn
  );
  for (const word of refillUnlearned) {
    if (selected.length >= count) break;
    selected.push(word);
    pickedSet.add(word.id);
  }

  // If virtually all words are learned, refill from any words not in current batch.
  if (selected.length < count) {
    const refillAny = fisherYatesShuffle(
      allWords.filter((w) => !currentSet.has(w.id) && !pickedSet.has(w.id)),
      randomFn
    );
    for (const word of refillAny) {
      if (selected.length >= count) break;
      selected.push(word);
      pickedSet.add(word.id);
    }
  }

  // Final fallback only when total vocabulary size <= count.
  if (selected.length < count) {
    const remainingAny = fisherYatesShuffle(
      allWords.filter((w) => !pickedSet.has(w.id)),
      randomFn
    );
    for (const word of remainingAny) {
      if (selected.length >= count) break;
      selected.push(word);
      pickedSet.add(word.id);
    }
  }

  return {
    selected,
    nextUsedWordIds: selected.map((w) => w.id),
    cycleReset: true,
  };
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
