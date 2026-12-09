import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { format } from 'date-fns';
import {
  CheckCircle2,
  Clock,
  ImagePlus,
  Send,
  Upload,
} from 'lucide-react-native';

import { plannerService, submissionService } from '@/services/backend';
import {
  getCurrentPlan,
  getMySubmission,
  getPartnerProfile,
  getProofImageUrl,
} from '@/services/planner-read.service';
import { queryKeys } from '@/lib/query-keys';
import { useAuthStore } from '@/stores';
import {
  Button,
  Card,
  HeaderTitleCard,
  Loading,
  ProofViewerModal,
  Screen,
} from '@/components/ui';
import { CompanionBus } from '@/features/companion/event-bus';
import { EventBus } from '@/features/notifications/event-bus';
import {
  neuCardStyle,
  neuInputStyle,
  neuRaisedSmStyle,
  neuWellStyle,
  spacing,
} from '@/theme';

interface PickedImage {
  uri: string;
  fileName: string;
  ext: 'jpg' | 'png' | 'webp';
}

export default function SubmitEvidenceScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { planId } = useLocalSearchParams<{ planId?: string }>();
  const user = useAuthStore((s) => s.user);
  const today = format(new Date(), 'yyyy-MM-dd');

  const [remark, setRemark] = useState('');
  const [pickedImage, setPickedImage] = useState<PickedImage | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingExtra, setUploadingExtra] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [proofUrls, setProofUrls] = useState<Record<string, string>>({});
  const [viewingProof, setViewingProof] = useState<{ url: string; caption?: string | null } | null>(
    null,
  );

  const planQ = useQuery({
    queryKey: queryKeys.currentPlan(today),
    queryFn: () => getCurrentPlan(today),
    enabled: !!user,
  });

  const partnerQ = useQuery({
    queryKey: queryKeys.partnerProfile,
    queryFn: getPartnerProfile,
    enabled: !!user,
  });

  const submissionQ = useQuery({
    queryKey: queryKeys.mySubmission(today),
    queryFn: () => getMySubmission(today),
    enabled: !!user,
  });

  const currentPlan = planQ.data as {
    id: string;
    current_tasks?: {
      id: string;
      title: string;
      status: 'pending' | 'completed';
      order?: number;
    }[];
  } | null;

  const tasks = (currentPlan?.current_tasks ?? [])
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const partner = partnerQ.data;
  const partnerName =
    partner?.full_name?.trim() || partner?.email?.split('@')[0] || 'your partner';

  const submission = submissionQ.data as {
    id: string;
    status: 'pending' | 'approved' | 'rejected';
    remark?: string | null;
    submitted_at: string;
    submission_proofs?: any[] | any;
  } | null;

  const existingProofs = (
    submission?.submission_proofs
      ? Array.isArray(submission.submission_proofs)
        ? submission.submission_proofs
        : [submission.submission_proofs]
      : []
  ) as { id: string; image_url: string; caption?: string | null }[];

  const loadProofUrl = async (path: string) => {
    if (proofUrls[path]) return;
    const url = await getProofImageUrl(path);
    if (url) setProofUrls((prev) => ({ ...prev, [path]: url }));
  };

  const pickPhoto = async (): Promise<PickedImage | null> => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: false,
    });
    if (result.canceled || !result.assets?.[0]) return null;
    const asset = result.assets[0];
    const rawName = asset.fileName || asset.uri.split('/').pop() || 'study-proof.jpg';
    const rawExt = rawName.split('.').pop()?.toLowerCase() || 'jpg';
    const ext: 'jpg' | 'png' | 'webp' =
      rawExt === 'png' || rawExt === 'webp' ? rawExt : 'jpg';
    return { uri: asset.uri, fileName: rawName, ext };
  };

  const handleSelectPhoto = async () => {
    setErrorMsg(null);
    const chosen = await pickPhoto();
    if (chosen) setPickedImage(chosen);
  };

  const handleSubmitDay = async () => {
    setErrorMsg(null);
    if (!user?.id) return;

    let effectivePlanId = planId || currentPlan?.id;
    if (!effectivePlanId) {
      try {
        const livePlan = (await getCurrentPlan(today)) as { id: string } | null;
        effectivePlanId = livePlan?.id;
        if (!effectivePlanId) {
          await plannerService.createDailyPlans(today);
          const created = (await getCurrentPlan(today)) as { id: string } | null;
          effectivePlanId = created?.id;
        }
      } catch {
        // Handled below
      }
    }

    if (!effectivePlanId) {
      setErrorMsg('No active daily plan found to submit.');
      return;
    }

    setSubmitting(true);
    try {
      const createdSub = await submissionService.submit(
        effectivePlanId,
        remark.trim() || undefined,
      );

      if (pickedImage && createdSub?.id) {
        const response = await fetch(pickedImage.uri);
        const arrayBuffer = await response.arrayBuffer();
        await submissionService.uploadProof(
          createdSub.id,
          user.id,
          arrayBuffer,
          pickedImage.ext,
          remark.trim() || undefined,
          selectedTaskId || undefined,
        );
      }

      CompanionBus.emit({
        eventType: 'DailyGoalAchieved',
        priority: 'high',
        payload: { date: today },
      });

      EventBus.emit({
        type: 'GoalCompleted',
        userId: user.id,
        data: { taskTitle: 'Daily Plan Submitted' },
      });

      await queryClient.invalidateQueries({ queryKey: queryKeys.mySubmission(today) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
      await queryClient.invalidateQueries({ queryKey: ['today-report', today] });

      setPickedImage(null);
      setRemark('');
      setSelectedTaskId('');

      const msg = partner
        ? `Proof delivered to ${partnerName} for review.`
        : 'Your study proof has been saved.';

      if (Platform.OS === 'web') {
        router.push('/(app)/accountability');
      } else {
        Alert.alert('Proof Submitted', msg, [
          { text: 'Done', onPress: () => router.push('/(app)/accountability') },
        ]);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit study proof.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMoreProof = async () => {
    if (!submission?.id || !user?.id) return;
    const chosen = await pickPhoto();
    if (!chosen) return;
    setUploadingExtra(true);
    setErrorMsg(null);
    try {
      const response = await fetch(chosen.uri);
      const arrayBuffer = await response.arrayBuffer();
      await submissionService.uploadProof(
        submission.id,
        user.id,
        arrayBuffer,
        chosen.ext,
        undefined,
        selectedTaskId || undefined,
      );
      await queryClient.invalidateQueries({ queryKey: queryKeys.mySubmission(today) });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not upload extra proof.');
    } finally {
      setUploadingExtra(false);
    }
  };

  const isLoading = planQ.isLoading || submissionQ.isLoading;

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={{ gap: spacing[16], paddingBottom: 140 }}>
          {/* Revamped Header matching Next.js Submit Study Proof */}
          <HeaderTitleCard
            title="Submit Study Proof"
            subtitle={`Deliver evidence to ${partnerName} for review`}
            backUrl="/(app)/accountability"
          />

          {isLoading ? (
            <Loading message="Loading submission status..." />
          ) : submission ? (
            <Card>
              <View style={{ gap: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                    <View style={styles.sectionBar} />
                    <Text style={styles.sectionTitle}>Today&apos;s Submission Delivered</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      submission.status === 'approved'
                        ? { backgroundColor: '#DAF3E9' }
                        : submission.status === 'rejected'
                          ? { backgroundColor: '#FCE3E0' }
                          : { backgroundColor: '#FDECD4' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        {
                          color:
                            submission.status === 'approved'
                              ? '#187958'
                              : submission.status === 'rejected'
                                ? '#B43228'
                                : '#9F5B0D',
                        },
                      ]}
                    >
                      {submission.status.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <View style={styles.submittedMetaWell}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <CheckCircle2 size={15} color="#187958" strokeWidth={2.2} />
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#063B54' }}>
                      Sent {format(new Date(submission.submitted_at), 'MMM d, h:mm a')}
                    </Text>
                  </View>
                  {submission.remark ? (
                    <Text style={{ fontSize: 12, color: '#2E5E76', fontStyle: 'italic' }}>
                      &ldquo;{submission.remark}&rdquo;
                    </Text>
                  ) : null}
                </View>

                {existingProofs.length > 0 ? (
                  <View style={{ gap: 8 }}>
                    <Text style={styles.microLabel}>UPLOADED EVIDENCE ({existingProofs.length})</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                      {existingProofs.map((proof) => {
                        void loadProofUrl(proof.image_url);
                        const signed = proofUrls[proof.image_url];
                        return (
                          <Pressable
                            key={proof.id}
                            onPress={() =>
                              signed &&
                              setViewingProof({ url: signed, caption: proof.caption })
                            }
                            style={styles.thumbFrame}
                          >
                            {signed ? (
                              <Image source={{ uri: signed }} style={styles.thumbImg} />
                            ) : (
                              <ActivityIndicator size="small" color="#086288" />
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {errorMsg ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button
                    variant="secondary"
                    size="sm"
                    style={{ flex: 1 }}
                    loading={uploadingExtra}
                    icon={<ImagePlus size={14} color="#063B54" />}
                    onPress={() => void handleAddMoreProof()}
                  >
                    Add Photo Proof
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    style={{ flex: 1 }}
                    onPress={() => router.push('/(app)/accountability')}
                  >
                    Back to Plan
                  </Button>
                </View>
              </View>
            </Card>
          ) : (
            <Card>
              <View style={{ gap: 18 }}>
                {/* Photographic Evidence Proof Dropzone */}
                <View style={{ gap: 8 }}>
                  <Text style={styles.microLabel}>
                    PHOTOGRAPHIC EVIDENCE PROOF (MANDATORY FOR STREAK)
                  </Text>

                  <Pressable onPress={() => void handleSelectPhoto()} style={styles.dropzone}>
                    {pickedImage ? (
                      <View style={{ alignItems: 'center', gap: 10 }}>
                        <Image source={{ uri: pickedImage.uri }} style={styles.previewImg} />
                        <Text style={styles.previewFilename} numberOfLines={1}>
                          {`${pickedImage.fileName} (Tap to change photo)`}
                        </Text>
                      </View>
                    ) : (
                      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 14 }}>
                        <View style={styles.uploadMedallion}>
                          <Upload size={20} color="#086288" strokeWidth={2.2} />
                        </View>
                        <Text style={styles.dropzoneTitle}>
                          Tap to upload handwritten notes, screen, or workbook
                        </Text>
                        <Text style={styles.dropzoneSub}>Supports JPG, PNG, WEBP</Text>
                      </View>
                    )}
                  </Pressable>
                </View>

                {/* Link Proof to Specific Task (Optional) */}
                {tasks.length > 0 ? (
                  <View style={{ gap: 8 }}>
                    <Text style={styles.microLabel}>
                      LINK PROOF TO SPECIFIC TASK (OPTIONAL)
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      <Pressable
                        onPress={() => setSelectedTaskId('')}
                        style={[
                          styles.taskLinkChip,
                          selectedTaskId === '' && styles.taskLinkChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.taskLinkChipText,
                            selectedTaskId === '' && styles.taskLinkChipTextActive,
                          ]}
                        >
                          General Proof for Entire Day
                        </Text>
                      </Pressable>

                      {tasks.map((t) => {
                        const active = selectedTaskId === t.id;
                        return (
                          <Pressable
                            key={t.id}
                            onPress={() => setSelectedTaskId(t.id)}
                            style={[styles.taskLinkChip, active && styles.taskLinkChipActive]}
                          >
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.taskLinkChipText,
                                active && styles.taskLinkChipTextActive,
                              ]}
                            >
                              {`${t.title} (${t.status === 'completed' ? 'Done' : 'Pending'})`}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {/* Daily Reflection or Partner Remark */}
                <View style={{ gap: 8 }}>
                  <Text style={styles.microLabel}>
                    DAILY REFLECTION OR PARTNER REMARK
                  </Text>
                  <TextInput
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                    placeholder="What went well today? What was challenging? Leave a note for your partner..."
                    placeholderTextColor="#5D8296"
                    value={remark}
                    onChangeText={setRemark}
                    style={styles.remarkTextarea}
                  />
                </View>

                {errorMsg ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}

                <Button
                  size="lg"
                  loading={submitting}
                  icon={<Send size={15} color="#FFEFC4" strokeWidth={2.3} />}
                  onPress={() => void handleSubmitDay()}
                >
                  Submit Proof for Review
                </Button>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Clock size={12} color="#5D8296" />
                  <Text style={{ fontSize: 11, fontWeight: '600', color: '#5D8296' }}>
                    Partner reviews before 11:00 AM daily deadline
                  </Text>
                </View>
              </View>
            </Card>
          )}
        </View>
      </ScrollView>

      <ProofViewerModal
        visible={!!viewingProof}
        imageUrl={viewingProof?.url ?? null}
        caption={viewingProof?.caption}
        onClose={() => setViewingProof(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionBar: {
    width: 3,
    height: 16,
    borderRadius: 99,
    backgroundColor: '#086288',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#063B54',
  },
  microLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#2E5E76',
    textTransform: 'uppercase',
  },
  dropzone: {
    ...neuWellStyle,
    borderRadius: 18,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(6, 59, 84, 0.24)',
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadMedallion: {
    ...neuRaisedSmStyle,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropzoneTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#063B54',
    textAlign: 'center',
  },
  dropzoneSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2E5E76',
  },
  previewImg: {
    width: 192,
    height: 192,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(6, 59, 84, 0.14)',
  },
  previewFilename: {
    fontSize: 12,
    fontWeight: '700',
    color: '#064B68',
    maxWidth: 260,
  },
  taskLinkChip: {
    ...neuRaisedSmStyle,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  taskLinkChipActive: {
    backgroundColor: '#086288',
    borderColor: '#086288',
  },
  taskLinkChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#063B54',
  },
  taskLinkChipTextActive: {
    color: '#FFEFC4',
  },
  remarkTextarea: {
    ...neuInputStyle,
    borderRadius: 14,
    padding: 14,
    minHeight: 96,
    fontSize: 14,
    fontWeight: '500',
  },
  errorBanner: {
    padding: 11,
    borderRadius: 12,
    backgroundColor: '#FCE3E0',
    borderWidth: 1,
    borderColor: 'rgba(180, 50, 40, 0.25)',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B43228',
    textAlign: 'center',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  submittedMetaWell: {
    ...neuWellStyle,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  thumbFrame: {
    ...neuCardStyle,
    width: 74,
    height: 74,
    borderRadius: 12,
    padding: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
});
