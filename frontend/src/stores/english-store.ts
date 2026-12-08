import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import vocabularyData from '@/data/vocabulary.json';
import {
  getLocalDateKey,
  pickNonRepeatingWords,
  type Word,
} from './vocabulary-picker';

export type { Word };

export const DAILY_WORD_COUNT = 5;

interface EnglishStore {
  currentWords: Word[];
  usedWordIds: string[];
  lastAssignedDate: string | null;
  writingParagraph: string;
  evaluation: any | null;
  initializeDailyWords: (learnedWordIds?: string[]) => void;
  setWritingParagraph: (para: string) => void;
  setEvaluation: (evalData: any) => void;
  resetDailyWords: (learnedWordIds?: string[]) => void;
}

const allWords = vocabularyData as Word[];

export const useEnglishStore = create<EnglishStore>()(
  persist(
    (set, get) => ({
      currentWords: [],
      usedWordIds: [],
      lastAssignedDate: null,
      writingParagraph: '',
      evaluation: null,

      initializeDailyWords: (learnedWordIds = []) => {
        const todayStr = getLocalDateKey();
        const { lastAssignedDate, currentWords, usedWordIds } = get();

        if (lastAssignedDate === todayStr && currentWords.length >= DAILY_WORD_COUNT) {
          return;
        }

        const { selected, nextUsedWordIds } = pickNonRepeatingWords({
          allWords,
          usedWordIds,
          learnedWordIds,
          excludeCurrentIds: currentWords.map((w) => w.id),
          count: DAILY_WORD_COUNT,
        });

        set({
          currentWords: selected,
          usedWordIds: nextUsedWordIds,
          lastAssignedDate: todayStr,
          writingParagraph: '',
          evaluation: null,
        });
      },

      setWritingParagraph: (para: string) => set({ writingParagraph: para }),
      setEvaluation: (evalData: any) => set({ evaluation: evalData }),

      resetDailyWords: (learnedWordIds = []) => {
        const todayStr = getLocalDateKey();
        const { currentWords, usedWordIds } = get();

        const { selected, nextUsedWordIds } = pickNonRepeatingWords({
          allWords,
          usedWordIds,
          learnedWordIds,
          excludeCurrentIds: currentWords.map((w) => w.id),
          count: DAILY_WORD_COUNT,
        });

        set({
          currentWords: selected,
          usedWordIds: nextUsedWordIds,
          lastAssignedDate: todayStr,
          writingParagraph: '',
          evaluation: null,
        });
      },
    }),
    {
      name: 'kitty-english-store',
      storage: createJSONStorage(() =>
        typeof window !== 'undefined' ? window.localStorage : (null as any)
      ),
    }
  )
);
