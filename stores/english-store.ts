import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { format } from 'date-fns';
import vocabularyData from '@/assets/data/vocabulary.json';
import { pickNonRepeatingWords, type Word } from '@/frontend/src/stores/vocabulary-picker';
import { useAuthStore } from './auth-store';

export type { Word };

interface UserState {
  lastGeneratedDate: string | null;
  currentWords: Word[];
  usedWordIds: string[];
  writingParagraph: string;
  evaluation: any | null;
}

interface EnglishState extends UserState {
  userStates: Record<string, UserState>;
  _hasHydrated: boolean;
  setHasHydrated: (val: boolean) => void;
  initializeDailyWords: (learnedWordIds?: string[]) => void;
  setWritingParagraph: (paragraph: string) => void;
  setEvaluation: (evalData: any | null) => void;
  resetDailyWords: (learnedWordIds?: string[]) => void;
  syncUser: (userId: string | null) => void;
}

const defaultUserState: UserState = {
  lastGeneratedDate: null,
  currentWords: [],
  usedWordIds: [],
  writingParagraph: '',
  evaluation: null,
};

const allWords = vocabularyData as Word[];

export const useEnglishStore = create<EnglishState>()(
  persist(
    (set, get) => ({
      lastGeneratedDate: null,
      currentWords: [],
      usedWordIds: [],
      writingParagraph: '',
      evaluation: null,
      userStates: {},
      _hasHydrated: false,

      setHasHydrated: (val: boolean) => set({ _hasHydrated: val }),

      initializeDailyWords: (learnedWordIds = []) => {
        const userId = useAuthStore.getState().user?.id || 'anonymous';
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const { lastGeneratedDate, currentWords, usedWordIds, userStates = {} } = get();

        // Already have 5 words for today — no change needed
        if (lastGeneratedDate === todayStr && currentWords.length === 5) return;

        const { selected, nextUsedWordIds } = pickNonRepeatingWords({
          allWords,
          usedWordIds,
          learnedWordIds,
          excludeCurrentIds: currentWords.map((w) => w.id),
          count: 5,
        });

        const updatedUserState = {
          lastGeneratedDate: todayStr,
          currentWords: selected,
          usedWordIds: nextUsedWordIds,
          writingParagraph: '',
          evaluation: null,
        };

        set({
          ...updatedUserState,
          userStates: {
            ...userStates,
            [userId]: updatedUserState,
          },
        });
      },

      setWritingParagraph: (paragraph: string) => {
        const userId = useAuthStore.getState().user?.id || 'anonymous';
        const { userStates = {} } = get();
        const currentUserState = userStates[userId] || {
          lastGeneratedDate: get().lastGeneratedDate,
          currentWords: get().currentWords,
          usedWordIds: get().usedWordIds,
          writingParagraph: get().writingParagraph,
          evaluation: get().evaluation,
        };

        const updatedUserState = {
          ...currentUserState,
          writingParagraph: paragraph,
        };

        set({
          writingParagraph: paragraph,
          userStates: {
            ...userStates,
            [userId]: updatedUserState,
          },
        });
      },

      setEvaluation: (evalData: any | null) => {
        const userId = useAuthStore.getState().user?.id || 'anonymous';
        const { userStates = {} } = get();
        const currentUserState = userStates[userId] || {
          lastGeneratedDate: get().lastGeneratedDate,
          currentWords: get().currentWords,
          usedWordIds: get().usedWordIds,
          writingParagraph: get().writingParagraph,
          evaluation: get().evaluation,
        };

        const updatedUserState = {
          ...currentUserState,
          evaluation: evalData,
        };

        set({
          evaluation: evalData,
          userStates: {
            ...userStates,
            [userId]: updatedUserState,
          },
        });
      },

      resetDailyWords: (learnedWordIds = []) => {
        const userId = useAuthStore.getState().user?.id || 'anonymous';
        const { userStates = {}, usedWordIds, currentWords } = get();
        const { selected, nextUsedWordIds } = pickNonRepeatingWords({
          allWords,
          usedWordIds,
          learnedWordIds,
          excludeCurrentIds: currentWords.map((w) => w.id),
          count: 5,
        });
        const todayStr = format(new Date(), 'yyyy-MM-dd');

        const updatedUserState = {
          lastGeneratedDate: todayStr,
          currentWords: selected,
          usedWordIds: nextUsedWordIds,
          writingParagraph: '',
          evaluation: null,
        };

        set({
          ...updatedUserState,
          userStates: {
            ...userStates,
            [userId]: updatedUserState,
          },
        });
      },

      syncUser: (userId: string | null) => {
        const targetId = userId || 'anonymous';
        const { userStates = {} } = get();
        const userState = userStates[targetId] || defaultUserState;

        set({
          lastGeneratedDate: userState.lastGeneratedDate,
          currentWords: userState.currentWords,
          usedWordIds: userState.usedWordIds,
          writingParagraph: userState.writingParagraph,
          evaluation: userState.evaluation,
        });
      },
    }),
    {
      name: 'english-learning-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        // Mark hydration complete so UI can wait before computing `todayWordIds`
        state?.setHasHydrated(true);
        if (state) {
          const userId = useAuthStore.getState().user?.id || null;
          state.syncUser(userId);
        }
      },
    },
  ),
);

// Subscribe to auth changes to dynamically sync the English store for the logged-in user
useAuthStore.subscribe((state) => {
  const userId = state.user?.id || null;
  useEnglishStore.getState().syncUser(userId);
});
