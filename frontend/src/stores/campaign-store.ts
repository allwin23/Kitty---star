import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { StudyCampaign } from './campaign-rules';

export { type StudyCampaign };

interface CampaignStoreState {
  campaignsByUser: Record<string, StudyCampaign | null>;
  pinnedByUser: Record<string, boolean>;
  saveCampaign: (
    userId: string,
    input: {
      name: string;
      startDate: string;
      endDate: string;
      targetHours: number;
      targetApprovedDays: number;
    },
  ) => void;
  setPinnedToHome: (userId: string, pinned: boolean) => void;
  togglePinToHome: (userId: string) => void;
  clearCampaign: (userId: string) => void;
}

export const useCampaignStore = create<CampaignStoreState>()(
  persist(
    (set) => ({
      campaignsByUser: {},
      pinnedByUser: {},

      saveCampaign: (userId, input) =>
        set((state) => {
          const key = userId || 'anon';
          const campaign: StudyCampaign = {
            id: state.campaignsByUser[key]?.id ?? `camp_${Date.now()}`,
            name: input.name.trim() || 'Study Campaign',
            startDate: input.startDate,
            endDate: input.endDate,
            targetHours: Math.max(1, Number(input.targetHours) || 1),
            targetApprovedDays: Math.max(0, Math.round(Number(input.targetApprovedDays) || 0)),
            updatedAt: new Date().toISOString(),
          };
          return {
            campaignsByUser: {
              ...state.campaignsByUser,
              [key]: campaign,
            },
          };
        }),

      setPinnedToHome: (userId, pinned) =>
        set((state) => {
          const key = userId || 'anon';
          return {
            pinnedByUser: {
              ...state.pinnedByUser,
              [key]: pinned,
            },
          };
        }),

      togglePinToHome: (userId) =>
        set((state) => {
          const key = userId || 'anon';
          return {
            pinnedByUser: {
              ...state.pinnedByUser,
              [key]: !state.pinnedByUser[key],
            },
          };
        }),

      clearCampaign: (userId) =>
        set((state) => {
          const key = userId || 'anon';
          return {
            campaignsByUser: {
              ...state.campaignsByUser,
              [key]: null,
            },
            pinnedByUser: {
              ...state.pinnedByUser,
              [key]: false,
            },
          };
        }),
    }),
    {
      name: 'kitty-star-campaign',
      storage: createJSONStorage(() =>
        typeof window !== 'undefined' ? window.localStorage : (null as any),
      ),
    },
  ),
);

export function selectUserCampaign(
  state: CampaignStoreState,
  userId?: string | null,
): StudyCampaign | null {
  return state.campaignsByUser[userId || 'anon'] ?? null;
}

export function selectCampaignPinnedToHome(
  state: CampaignStoreState,
  userId?: string | null,
): boolean {
  return state.pinnedByUser[userId || 'anon'] ?? false;
}
