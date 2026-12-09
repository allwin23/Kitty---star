import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addDays, format } from 'date-fns';

export interface CampaignState {
  campaignTitle: string;
  startDate: string;
  targetEndDate: string;
  targetHours: number;
  targetApprovedDays: number;
  dailyStudyGoalHours: number;
  showOnHome: boolean;
  setCampaignConfig: (
    patch: Partial<Omit<CampaignState, 'setCampaignConfig' | 'resetCampaignDefaults'>>,
  ) => void;
  resetCampaignDefaults: () => void;
}

function getDefaultDates() {
  const now = new Date();
  return {
    startDate: format(now, 'yyyy-MM-dd'),
    targetEndDate: format(addDays(now, 30), 'yyyy-MM-dd'),
  };
}

export const useCampaignStore = create<CampaignState>()(
  persist(
    (set) => {
      const defaults = getDefaultDates();
      return {
        campaignTitle: 'Study Campaign',
        startDate: defaults.startDate,
        targetEndDate: defaults.targetEndDate,
        targetHours: 120,
        targetApprovedDays: 25,
        dailyStudyGoalHours: 4,
        showOnHome: false,

        setCampaignConfig: (patch) =>
          set((state) => ({
            ...state,
            ...patch,
            targetHours:
              patch.targetHours !== undefined
                ? Math.max(1, Math.round(patch.targetHours))
                : state.targetHours,
            targetApprovedDays:
              patch.targetApprovedDays !== undefined
                ? Math.max(1, Math.round(patch.targetApprovedDays))
                : state.targetApprovedDays,
            dailyStudyGoalHours:
              patch.dailyStudyGoalHours !== undefined
                ? Math.max(0.5, Number(patch.dailyStudyGoalHours) || 4)
                : state.dailyStudyGoalHours,
          })),

        resetCampaignDefaults: () => {
          const fresh = getDefaultDates();
          set({
            campaignTitle: 'Study Campaign',
            startDate: fresh.startDate,
            targetEndDate: fresh.targetEndDate,
            targetHours: 120,
            targetApprovedDays: 25,
            dailyStudyGoalHours: 4,
          });
        },
      };
    },
    {
      name: 'kitty-campaign-target-store',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
