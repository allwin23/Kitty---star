import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flag,
  Settings,
  Sparkles,
  X,
} from 'lucide-react-native';

import { Button, Card } from '@/components/ui';
import { getReports } from '@/services/statistics.service';
import { getCurrentPlan } from '@/services/planner-read.service';
import { supabase } from '@/lib/supabase';
import { todayIso } from '@/lib/supabase-helpers';
import { useAuthStore } from '@/stores';
import { useCampaignStore } from '@/stores/campaign-store';
import {
  calculateCampaignProgress,
  type CampaignReportInput,
  type CampaignSessionInput,
} from '@/frontend/src/stores/campaign-rules';

export interface CampaignProgressCardProps {
  /** Show a quick Manage link to the full Campaign screen (used on Home). */
  showManageLink?: boolean;
}

/**
 * Reusable Coastal Ocean Study Campaign progress card with Road-to-Target bar,
 * Hours/Approved/Pace metric wells, Pin-to-Home switch, and settings modal.
 */
export function CampaignProgressCard({ showManageLink = false }: CampaignProgressCardProps) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const campaign = useCampaignStore();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [draftTitle, setDraftTitle] = useState(campaign.campaignTitle);
  const [draftStart, setDraftStart] = useState(campaign.startDate);
  const [draftEnd, setDraftEnd] = useState(campaign.targetEndDate);
  const [draftHours, setDraftHours] = useState(String(campaign.targetHours));
  const [draftDays, setDraftDays] = useState(String(campaign.targetApprovedDays));
  const [draftDailyHours, setDraftDailyHours] = useState(String(campaign.dailyStudyGoalHours));

  const today = todayIso();

  const reportsQ = useQuery({
    queryKey: ['campaign', 'reports', user?.id ?? ''],
    queryFn: () => getReports(user!.id, 'all'),
    enabled: !!user?.id,
  });

  const sessionsQ = useQuery({
    queryKey: ['campaign', 'sessions', user?.id ?? ''],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pomodoro_sessions')
        .select('duration, ended_at, session_type')
        .eq('user_id', user!.id);
      if (error) throw error;
      return (data ?? []) as CampaignSessionInput[];
    },
    enabled: !!user?.id,
  });

  const currentPlanQ = useQuery({
    queryKey: ['current-plan', today],
    queryFn: () => getCurrentPlan(today),
    enabled: !!user?.id,
  });

  const todayTasks = ((currentPlanQ.data as any)?.current_tasks ?? []) as {
    completed_minutes?: number | null;
  }[];

  const metrics = useMemo(
    () =>
      calculateCampaignProgress({
        campaign: {
          startDate: campaign.startDate,
          endDate: campaign.targetEndDate,
          targetHours: campaign.targetHours,
          targetApprovedDays: campaign.targetApprovedDays,
        },
        reports: ((reportsQ.data ?? []) as unknown) as CampaignReportInput[],
        sessions: sessionsQ.data ?? [],
        todayDate: today,
        todayTasks,
      }),
    [
      campaign.startDate,
      campaign.targetEndDate,
      campaign.targetHours,
      campaign.targetApprovedDays,
      reportsQ.data,
      sessionsQ.data,
      todayTasks,
      today,
    ],
  );

  const openEditor = () => {
    setDraftTitle(campaign.campaignTitle);
    setDraftStart(campaign.startDate);
    setDraftEnd(campaign.targetEndDate);
    setDraftHours(String(campaign.targetHours));
    setDraftDays(String(campaign.targetApprovedDays));
    setDraftDailyHours(String(campaign.dailyStudyGoalHours));
    setSettingsOpen(true);
  };

  const handleSave = () => {
    campaign.setCampaignConfig({
      campaignTitle: draftTitle.trim() || 'Study Campaign',
      startDate: draftStart || campaign.startDate,
      targetEndDate: draftEnd || campaign.targetEndDate,
      targetHours: Math.max(1, Number(draftHours) || 120),
      targetApprovedDays: Math.max(1, Number(draftDays) || 25),
      dailyStudyGoalHours: Math.max(0.5, Number(draftDailyHours) || 4),
    });
    setSettingsOpen(false);
  };

  return (
    <>
      <Card>
        <View style={{ gap: 14 }}>
          <View style={styles.headerRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <View style={styles.sectionBar} />
              <View style={{ flex: 1 }}>
                <Text style={styles.microLabel}>CAMPAIGN TRACKER</Text>
                <Text style={styles.titleText} numberOfLines={1}>
                  {campaign.campaignTitle}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={[
                  styles.statusBadge,
                  metrics.isSuccess
                    ? { backgroundColor: '#DAF3E9' }
                    : {
                        backgroundColor: '#FFEFC4',
                        borderColor: 'rgba(6,59,84,0.14)',
                        borderWidth: 1,
                      },
                ]}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: metrics.isSuccess ? '#187958' : '#086288',
                  }}
                >
                  {metrics.isSuccess ? 'Target Reached' : `${metrics.daysLeftInWindow}d left`}
                </Text>
              </View>
              <Pressable onPress={openEditor} style={styles.gearBtn}>
                <Settings size={16} color="#063B54" />
              </Pressable>
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>Road to Target</Text>
              <Text style={styles.progressPctText}>
                {metrics.overallCompletedPct}% done • {metrics.overallLeftPct}% left
              </Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  { width: `${Math.min(100, Math.max(0, metrics.overallCompletedPct))}%` },
                ]}
              />
            </View>
          </View>

          <View style={styles.wellsGrid}>
            <View style={styles.well}>
              <View style={styles.wellTop}>
                <Text style={styles.microLabel}>HOURS</Text>
                <Clock size={12} color="#086288" />
              </View>
              <Text style={styles.wellValue}>
                {metrics.completedHours}/{metrics.targetHours}h
              </Text>
              <Text style={styles.wellSub}>
                {metrics.hoursRemaining > 0 ? `${metrics.hoursRemaining}h left` : 'Complete!'}
              </Text>
            </View>

            <View style={styles.well}>
              <View style={styles.wellTop}>
                <Text style={styles.microLabel}>APPROVED</Text>
                <CheckCircle2 size={12} color="#187958" />
              </View>
              <Text style={styles.wellValue}>
                {metrics.approvedDaysDone}/{metrics.targetApprovedDays}d
              </Text>
              <Text style={styles.wellSub}>
                {metrics.approvedDaysRemaining > 0
                  ? `${metrics.approvedDaysRemaining}d left`
                  : 'Complete!'}
              </Text>
            </View>

            <View style={styles.well}>
              <View style={styles.wellTop}>
                <Text style={styles.microLabel}>PACE</Text>
                <Calendar size={12} color="#086288" />
              </View>
              <Text style={styles.wellValue}>{metrics.dailyHoursNeeded}h/d</Text>
              <Text style={styles.wellSub}>Goal {campaign.dailyStudyGoalHours}h/d</Text>
            </View>
          </View>

          <View style={styles.footerRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <Sparkles size={13} color="#086288" />
              <Text style={styles.footerText} numberOfLines={1}>
                {campaign.startDate} to {campaign.targetEndDate} ({metrics.daysLeftInWindow}d left)
              </Text>
            </View>
            {showManageLink ? (
              <Pressable
                onPress={() => router.push('/(app)/campaign')}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#086288' }}>Manage</Text>
                <ChevronRight size={13} color="#086288" />
              </Pressable>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.footerText}>Pin to Home</Text>
                <Switch
                  value={campaign.showOnHome}
                  onValueChange={(v) => campaign.setCampaignConfig({ showOnHome: v })}
                  trackColor={{ false: '#F2DFAC', true: '#086288' }}
                  thumbColor="#FFF6DC"
                />
              </View>
            )}
          </View>
        </View>
      </Card>

      <Modal
        visible={settingsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSettingsOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Flag size={16} color="#086288" />
                <Text style={styles.modalTitle}>Campaign Settings</Text>
              </View>
              <Pressable onPress={() => setSettingsOpen(false)}>
                <X size={18} color="#063B54" />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 12 }}>
              <View style={{ gap: 4 }}>
                <Text style={styles.microLabel}>CAMPAIGN NAME</Text>
                <TextInput value={draftTitle} onChangeText={setDraftTitle} style={styles.input} />
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.microLabel}>START (YYYY-MM-DD)</Text>
                  <TextInput value={draftStart} onChangeText={setDraftStart} style={styles.input} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.microLabel}>END (YYYY-MM-DD)</Text>
                  <TextInput value={draftEnd} onChangeText={setDraftEnd} style={styles.input} />
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.microLabel}>TARGET HOURS</Text>
                  <TextInput
                    value={draftHours}
                    onChangeText={setDraftHours}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.microLabel}>APPROVED DAYS</Text>
                  <TextInput
                    value={draftDays}
                    onChangeText={setDraftDays}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={{ gap: 4 }}>
                <Text style={styles.microLabel}>DAILY STUDY GOAL (HOURS)</Text>
                <TextInput
                  value={draftDailyHours}
                  onChangeText={setDraftDailyHours}
                  keyboardType="decimal-pad"
                  style={styles.input}
                />
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Button variant="secondary" style={{ flex: 1 }} onPress={() => setSettingsOpen(false)}>
                Cancel
              </Button>
              <Button style={{ flex: 1 }} onPress={handleSave}>
                Save Campaign
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionBar: {
    width: 3,
    height: 22,
    borderRadius: 99,
    backgroundColor: '#086288',
  },
  microLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#2E5E76',
  },
  titleText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#063B54',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  gearBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FFEFC4',
    borderWidth: 1,
    borderColor: 'rgba(6, 59, 84, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2E5E76',
  },
  progressPctText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#086288',
    fontVariant: ['tabular-nums'],
  },
  track: {
    width: '100%',
    height: 10,
    borderRadius: 999,
    backgroundColor: '#F2DFAC',
    overflow: 'hidden',
    padding: 1.5,
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#086288',
  },
  wellsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  well: {
    flex: 1,
    backgroundColor: '#FFEFC4',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(6, 59, 84, 0.10)',
    padding: 10,
    gap: 3,
  },
  wellTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wellValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#063B54',
    fontVariant: ['tabular-nums'],
  },
  wellSub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2E5E76',
  },
  footerRow: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(6, 59, 84, 0.10)',
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  footerText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2E5E76',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 34, 50, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFF6DC',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(6, 59, 84, 0.16)',
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#063B54',
  },
  input: {
    backgroundColor: '#FFFDF5',
    borderColor: 'rgba(6, 59, 84, 0.18)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#063B54',
  },
});
