'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { getCurrentPlan, getPartnerProfile } from '@/services/planner-read.service';
import { submissionService } from '@/services/backend';
import { todayIso } from '@/lib/supabase-helpers';
import { useAuthStore } from '@/stores';
import { emitCompanionEvent } from '@/stores/companion-store';
import { Upload, Send } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function SubmitEvidencePage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const today = todayIso();

  const [remark, setRemark] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const planQ = useQuery({
    queryKey: ['current-plan', today],
    queryFn: () => getCurrentPlan(today),
    enabled: !!user,
  });

  const partnerQ = useQuery({
    queryKey: ['partner-profile'],
    queryFn: () => getPartnerProfile(),
    enabled: !!user,
  });

  const currentPlan = planQ.data;
  const partner = partnerQ.data;
  const tasks = (currentPlan?.current_tasks ?? []) as any[];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmitDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPlan?.id) {
      setError('No active daily plan found to submit.');
      return;
    }
    if (!user) return;

    setLoading(true);
    setError(null);

    try {
      const submission = await submissionService.submit(currentPlan.id, remark.trim());

      if (selectedFile && submission?.id) {
        const ext = (selectedFile.name.split('.').pop()?.toLowerCase() || 'jpg') as 'jpg' | 'png' | 'webp';
        const validExt = ['jpg', 'png', 'webp'].includes(ext) ? ext : 'jpg';

        await submissionService.uploadProof(
          submission.id,
          user.id,
          selectedFile,
          validExt,
          remark.trim() || undefined,
          selectedTaskId || undefined
        );
      }

      try {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {}
      emitCompanionEvent('ToolTaskCompleted');

      setTimeout(() => router.push('/accountability'), 1200);
    } catch (err: any) {
      setError(err.message || 'Failed to submit study proof.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <HeaderTitleCard
          title="Submit Study Proof"
          subtitle={`Deliver evidence to ${partner?.full_name || 'your partner'} for review`}
          backUrl="/accountability"
        />

        <Card className="p-6 sm:p-8 space-y-6">
          <form onSubmit={handleSubmitDay} className="space-y-5">
            {/* File Upload / Camera Picker */}
            <div className="space-y-2">
              <label className="block micro-label">
                Photographic Evidence Proof (Mandatory for Streak)
              </label>

              <div className="relative border-2 border-dashed border-[var(--border-control)] hover:border-[var(--accent-primary)] rounded-[18px] p-6 neu-well text-center transition-colors cursor-pointer flex flex-col items-center justify-center">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />

                {previewUrl ? (
                  <div className="space-y-3">
                    <img
                      src={previewUrl}
                      alt="Proof Preview"
                      className="w-48 h-48 object-cover rounded-[14px] mx-auto border border-[var(--border-hairline)] shadow-sm"
                    />
                    <p className="text-xs font-bold text-[var(--accent-primary-text)]">
                      {selectedFile?.name} (Click to change photo)
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 py-4">
                    <div className="w-12 h-12 rounded-full neu-raised-sm text-[var(--accent-primary)] flex items-center justify-center mx-auto">
                      <Upload className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">
                      Click or drag &amp; drop handwritten notes, screen, or workbook
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">Supports JPG, PNG, WEBP</p>
                  </div>
                )}
              </div>
            </div>

            {/* Optional task link */}
            {tasks.length > 0 && (
              <div className="space-y-1.5">
                <label className="block micro-label">
                  Link Proof to Specific Task (Optional)
                </label>
                <select
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  className="w-full neu-input text-sm font-medium rounded-[12px] px-4 py-2.5"
                >
                  <option value="">General Proof for Entire Day</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.status === 'completed' ? 'Done' : 'Pending'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Reflection Note */}
            <div className="space-y-1.5">
              <label className="block micro-label">
                Daily Reflection or Partner Remark
              </label>
              <textarea
                rows={3}
                placeholder="What went well today? What was challenging? Leave a note for your partner…"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                className="w-full neu-input text-sm font-medium rounded-[14px] p-4"
              />
            </div>

            {error && (
              <div
                className="p-3 rounded-[12px] border border-[var(--border-hairline)] text-xs font-semibold text-center"
                style={{
                  backgroundColor: 'var(--semantic-danger-soft)',
                  color: 'var(--semantic-danger)',
                }}
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={loading}
              icon={<Send className="w-4 h-4" />}
            >
              Submit Proof for Review
            </Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
