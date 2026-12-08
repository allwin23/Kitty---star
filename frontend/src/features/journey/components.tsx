'use client';

import React, { useEffect, useState } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import clsx from 'clsx';
import {
  Award,
  CheckCircle2,
  Clock,
  Compass,
  Edit3,
  Gift,
  History,
  Lock,
  Sparkles,
  Star,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import type {
  AttachChallengeInput,
  EditMilestoneInput,
  JourneyEventRow,
  MilestoneWithChallenge,
} from '@/services/journey.service';

// ─── JourneyViewSwitcher ──────────────────────────────────────────────────────

export function JourneyViewSwitcher({
  viewMode,
  hasPartner,
  onChange,
}: {
  viewMode: 'my' | 'partner';
  hasPartner: boolean;
  onChange: (mode: 'my' | 'partner') => void;
}) {
  return (
    <div className="neu-canvas-tray p-1 rounded-full inline-flex w-full sm:w-auto gap-1">
      <button
        type="button"
        onClick={() => onChange('my')}
        className={clsx(
          'flex-1 sm:flex-initial px-4 py-1.5 rounded-full text-xs font-bold transition-all',
          viewMode === 'my'
            ? 'bg-[var(--surface-card)] text-[var(--accent-primary)] shadow-sm'
            : 'text-[var(--text-on-canvas)]/80 hover:text-[var(--text-on-canvas)]'
        )}
      >
        My Journey Path
      </button>
      <button
        type="button"
        disabled={!hasPartner}
        onClick={() => hasPartner && onChange('partner')}
        className={clsx(
          'flex-1 sm:flex-initial px-4 py-1.5 rounded-full text-xs font-bold transition-all',
          viewMode === 'partner'
            ? 'bg-[var(--surface-card)] text-[var(--accent-primary)] shadow-sm'
            : 'text-[var(--text-on-canvas)]/80 hover:text-[var(--text-on-canvas)]',
          !hasPartner && 'opacity-45 cursor-not-allowed'
        )}
      >
        Manage Partner&apos;s Rewards
      </button>
    </div>
  );
}

// ─── JourneyHeader ────────────────────────────────────────────────────────────

export interface JourneyHeaderProps {
  currentXP: number;
  level: number;
  todayXP: number;
  nextMilestoneXP: number;
  remainingXP: number;
  isPartnerView?: boolean;
}

export function JourneyHeader({
  currentXP,
  level,
  todayXP,
  nextMilestoneXP,
  remainingXP,
  isPartnerView,
}: JourneyHeaderProps) {
  return (
    <Card>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              {isPartnerView ? "Partner's Journey" : 'My XP Journey'}
            </p>
            <p className="text-2xl font-extrabold text-[var(--text-primary)] font-heading tabular mt-0.5">
              {currentXP}{' '}
              <span className="text-sm font-bold text-[var(--accent-signal-text)]">
                Lifetime XP
              </span>
            </p>
          </div>
          <span className="px-3.5 py-1.5 rounded-full bg-[var(--accent-primary-soft)] border border-[var(--accent-tertiary)]/35 text-[var(--accent-signal-text)] font-extrabold text-xs shrink-0">
            Level {level}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="neu-well rounded-[14px] p-3 flex flex-col items-center gap-1 text-center">
            <div className="w-7 h-7 rounded-[10px] bg-[var(--accent-primary-soft)] text-[var(--accent-signal-text)] flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
            <span className="text-sm font-extrabold text-[var(--text-primary)] tabular">
              +{todayXP}
            </span>
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Today</span>
          </div>

          <div className="neu-well rounded-[14px] p-3 flex flex-col items-center gap-1 text-center">
            <div className="w-7 h-7 rounded-[10px] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
            <span className="text-sm font-extrabold text-[var(--text-primary)] tabular">
              {nextMilestoneXP}
            </span>
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Next Target</span>
          </div>

          <div className="neu-well rounded-[14px] p-3 flex flex-col items-center gap-1 text-center">
            <div className="w-7 h-7 rounded-[10px] bg-[var(--accent-primary-soft)] text-[var(--accent-signal-text)] flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <span className="text-sm font-extrabold text-[var(--text-primary)] tabular">
              {remainingXP}
            </span>
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Remaining</span>
          </div>
        </div>
      </div>
    </Card>
  );
}

// ─── JourneyProgressCard ──────────────────────────────────────────────────────

export interface JourneyProgressCardProps {
  currentXP: number;
  prevXP: number;
  nextXP: number;
}

export function JourneyProgressCard({ currentXP, prevXP, nextXP }: JourneyProgressCardProps) {
  const range = nextXP - prevXP;
  const progressInStep = Math.max(0, currentXP - prevXP);
  const pct = range > 0 ? Math.min(100, Math.round((progressInStep / range) * 100)) : 0;

  return (
    <Card>
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-extrabold text-[var(--text-primary)] font-heading">
            Progress to {nextXP} XP Milestone
          </span>
          <span className="text-xs font-extrabold text-[var(--accent-signal-text)] tabular">
            {pct}%
          </span>
        </div>

        <div className="h-3 neu-well rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              background:
                'linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
            }}
          />
        </div>

        <p className="text-[11px] font-medium text-[var(--text-muted)] text-right tabular">
          {Math.max(0, nextXP - currentXP)} XP needed to reach next checkpoint
        </p>
      </div>
    </Card>
  );
}

// ─── JourneyNode ──────────────────────────────────────────────────────────────

export interface JourneyNodeProps {
  milestone: MilestoneWithChallenge;
  isNextTarget: boolean;
  isSelected: boolean;
  isPartner: boolean;
  onPress: () => void;
  onEdit?: () => void;
}

export function JourneyNode({
  milestone,
  isNextTarget,
  isSelected,
  isPartner,
  onPress,
  onEdit,
}: JourneyNodeProps) {
  const isUnlocked = milestone.is_unlocked;
  const isClaimed = milestone.is_claimed;

  return (
    <div className="relative flex flex-col items-center py-3">
      {isNextTarget && (
        <span className="mb-1.5 px-2.5 py-0.5 rounded-full bg-[var(--accent-tertiary)] text-[var(--accent-tertiary-ink)] text-[10px] font-extrabold uppercase tracking-wider">
          Next Checkpoint
        </span>
      )}

      <button
        type="button"
        onClick={onPress}
        aria-label={`${milestone.required_xp} XP milestone`}
        className={clsx(
          'w-16 h-16 rounded-full flex items-center justify-center border-2 transition-all neu-lift relative',
          isClaimed
            ? 'bg-[var(--semantic-success-soft)] border-[var(--semantic-success)] text-[var(--semantic-success)]'
            : isUnlocked
              ? 'bg-[var(--accent-primary-soft)] border-[var(--accent-tertiary)] text-[var(--accent-signal-text)]'
              : 'neu-well border-[var(--border-control)] text-[var(--text-muted)]',
          isSelected && 'ring-2 ring-[var(--accent-tertiary)] ring-offset-2 ring-offset-[var(--surface-card)]'
        )}
      >
        {isClaimed ? (
          <CheckCircle2 className="w-7 h-7" />
        ) : isUnlocked ? (
          <Trophy className="w-7 h-7" />
        ) : (
          <Gift className="w-7 h-7" />
        )}
      </button>

      <div className="mt-2 flex flex-col items-center gap-0.5 text-center">
        <span className="text-sm font-extrabold text-[var(--text-primary)] tabular">
          {milestone.required_xp} XP
        </span>

        <div className="flex items-center gap-1 text-[11px]">
          {isClaimed ? (
            <>
              <CheckCircle2 className="w-3 h-3 text-[var(--semantic-success)]" />
              <span className="font-bold text-[var(--semantic-success)]">Claimed</span>
            </>
          ) : isUnlocked ? (
            <>
              <Award className="w-3 h-3 text-[var(--accent-signal-text)]" />
              <span className="font-bold text-[var(--accent-signal-text)]">Unlocked</span>
            </>
          ) : (
            <>
              <Lock className="w-3 h-3 text-[var(--text-faint)]" />
              <span className="font-medium text-[var(--text-muted)]">Mystery Reward</span>
            </>
          )}
        </div>

        {milestone.challenge && (
          <span className="mt-0.5 px-2 py-0.5 rounded-full bg-[var(--semantic-warning-soft)] text-[var(--semantic-warning)] text-[10px] font-bold">
            Challenge Active
          </span>
        )}

        {isPartner && onEdit && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[var(--accent-primary-soft)] border border-[var(--accent-tertiary)]/30 text-[var(--accent-signal-text)] text-[11px] font-bold hover:opacity-90 transition-opacity"
          >
            <Edit3 className="w-3 h-3" />
            Edit Reward
          </button>
        )}
      </div>
    </div>
  );
}

// ─── LockedRewardCard ─────────────────────────────────────────────────────────

export function LockedRewardCard({
  milestone,
  currentXP,
}: {
  milestone: MilestoneWithChallenge;
  currentXP: number;
}) {
  const remaining = Math.max(0, milestone.required_xp - currentXP);

  return (
    <Card>
      <div className="flex flex-col items-center text-center gap-3 py-2">
        <div className="w-14 h-14 rounded-full bg-[var(--accent-primary-soft)] border border-[var(--accent-tertiary)]/35 text-[var(--accent-signal-text)] flex items-center justify-center">
          <Gift className="w-6 h-6" />
        </div>

        <h3 className="text-base font-extrabold text-[var(--text-primary)] font-heading">
          Mystery Reward
        </h3>

        <p className="text-xs text-[var(--text-muted)] leading-relaxed max-w-sm">
          Unlocks automatically at{' '}
          <span className="font-extrabold text-[var(--accent-signal-text)]">
            {milestone.required_xp} XP
          </span>
          . Keep studying to reveal your partner&apos;s surprise!
        </p>

        {milestone.challenge && (
          <div className="w-full neu-well rounded-[12px] p-3 text-left space-y-1">
            <div className="text-[11px] font-extrabold text-[var(--accent-signal-text)] uppercase tracking-wide">
              Partner Challenge
            </div>
            <div className="text-xs font-semibold text-[var(--text-primary)]">
              Deadline: {format(new Date(milestone.challenge.deadline), 'dd MMM yyyy, h:mm a')}
            </div>
          </div>
        )}

        <span className="neu-well px-3.5 py-1 rounded-full text-[11px] font-bold text-[var(--text-muted)] tabular">
          {remaining} XP remaining
        </span>
      </div>
    </Card>
  );
}

// ─── UnlockedRewardCard ───────────────────────────────────────────────────────

export function UnlockedRewardCard({
  milestone,
  onClaim,
  isClaiming,
  isPartnerView,
  onEdit,
}: {
  milestone: MilestoneWithChallenge;
  onClaim?: () => void;
  isClaiming?: boolean;
  isPartnerView?: boolean;
  onEdit?: () => void;
}) {
  return (
    <Card>
      <div className="flex flex-col items-center text-center gap-3 py-2">
        <div className="w-16 h-16 rounded-full bg-[var(--accent-primary-soft)] border border-[var(--accent-tertiary)]/35 text-[var(--accent-signal-text)] flex items-center justify-center">
          {milestone.reward_emoji ? (
            <span className="text-2xl">{milestone.reward_emoji}</span>
          ) : (
            <Trophy className="w-7 h-7" />
          )}
        </div>

        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent-signal-text)]">
            {milestone.required_xp} XP Checkpoint
          </span>
          <h3 className="text-lg font-extrabold text-[var(--text-primary)] font-heading mt-0.5">
            {milestone.reward_title || 'Surprise Reward'}
          </h3>
        </div>

        {milestone.reward_description && (
          <p className="text-xs text-[var(--text-muted)] leading-relaxed max-w-sm">
            {milestone.reward_description}
          </p>
        )}

        {milestone.unlocked_at && (
          <p className="text-[11px] font-medium text-[var(--text-faint)]">
            Unlocked on {format(new Date(milestone.unlocked_at), 'dd MMM yyyy')}
          </p>
        )}

        {milestone.challenge && (
          <div className="w-full neu-well rounded-[12px] p-3 text-left space-y-1">
            <div className="text-[11px] font-extrabold text-[var(--accent-signal-text)] uppercase tracking-wide">
              Timed Challenge
            </div>
            <div className="text-xs font-semibold text-[var(--text-primary)]">
              Deadline: {format(new Date(milestone.challenge.deadline), 'dd MMM yyyy, h:mm a')}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              On success: {milestone.challenge.success_reward_message}
            </div>
          </div>
        )}

        {!isPartnerView && !milestone.is_claimed && milestone.is_unlocked && onClaim && (
          <Button onClick={onClaim} loading={isClaiming} className="w-full mt-1">
            {isClaiming ? 'Claiming...' : 'Claim Reward'}
          </Button>
        )}

        {milestone.is_claimed && (
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[var(--semantic-success-soft)] text-[var(--semantic-success)] text-xs font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Claimed on{' '}
            {milestone.claimed_at ? format(new Date(milestone.claimed_at), 'dd MMM') : 'Record'}
          </div>
        )}

        {isPartnerView && onEdit && (
          <Button variant="secondary" onClick={onEdit} className="w-full mt-1">
            <Edit3 className="w-3.5 h-3.5" />
            Edit Reward &amp; Challenge
          </Button>
        )}
      </div>
    </Card>
  );
}

// ─── RewardRevealModal ────────────────────────────────────────────────────────

export function RewardRevealModal({
  milestone,
  isOpen,
  onClose,
  onClaim,
  isClaiming,
}: {
  milestone: MilestoneWithChallenge | null;
  isOpen: boolean;
  onClose: () => void;
  onClaim?: () => void;
  isClaiming?: boolean;
}) {
  if (!milestone) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Milestone Reward Revealed" maxWidth="sm">
      <div className="flex flex-col items-center text-center gap-4">
        <div className="w-20 h-20 rounded-full bg-[var(--accent-primary-soft)] border-2 border-[var(--accent-tertiary)] text-[var(--accent-signal-text)] flex items-center justify-center">
          <Trophy className="w-9 h-9" />
        </div>

        <div className="space-y-1">
          <h4 className="text-xl font-extrabold text-[var(--text-primary)] font-heading">
            {milestone.reward_title}
          </h4>
          <p className="text-xs font-semibold text-[var(--accent-signal-text)]">
            Unlocked at {milestone.required_xp} XP
          </p>
        </div>

        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          &ldquo;{milestone.reward_description}&rdquo;
        </p>

        <div className="w-full space-y-2 pt-2">
          {!milestone.is_claimed && onClaim && (
            <Button onClick={onClaim} loading={isClaiming} className="w-full">
              {isClaiming ? 'Claiming...' : 'Claim Reward'}
            </Button>
          )}
          <Button onClick={onClose} variant="secondary" className="w-full">
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ─── PartnerRewardEditor Modal ────────────────────────────────────────────────

export function PartnerRewardEditor({
  milestone,
  isOpen,
  onClose,
  onSave,
  onAttachChallenge,
  isSaving,
}: {
  milestone: MilestoneWithChallenge | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<EditMilestoneInput, 'milestone_id'>) => Promise<void>;
  onAttachChallenge?: (data: Omit<AttachChallengeInput, 'milestone_id'>) => Promise<void>;
  isSaving: boolean;
}) {
  const [title, setTitle] = useState(milestone?.reward_title ?? '');
  const [description, setDescription] = useState(milestone?.reward_description ?? '');
  const [emoji, setEmoji] = useState(milestone?.reward_emoji ?? '🎁');
  const [showChallengeForm, setShowChallengeForm] = useState(false);
  const [deadline, setDeadline] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [failureMsg, setFailureMsg] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (milestone) {
      setTitle(milestone.reward_title ?? '');
      setDescription(milestone.reward_description ?? '');
      setEmoji(milestone.reward_emoji ?? '🎁');
      setShowChallengeForm(false);
      setDeadline(
        milestone.challenge?.deadline ? milestone.challenge.deadline.slice(0, 16) : ''
      );
      setSuccessMsg(milestone.challenge?.success_reward_message ?? '');
      setFailureMsg(milestone.challenge?.failure_message ?? '');
      setFormError(null);
    }
  }, [milestone]);

  if (!milestone) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a reward title.');
      return;
    }
    setFormError(null);
    try {
      await onSave({
        reward_title: title.trim(),
        reward_description: description.trim(),
        reward_emoji: emoji.trim() || '🎁',
        reward_color: '#F97316',
      });
      if (showChallengeForm && onAttachChallenge && deadline.trim()) {
        await onAttachChallenge({
          deadline: new Date(deadline).toISOString(),
          success_message: successMsg.trim() || 'Challenge completed!',
          failure_message: failureMsg.trim() || 'Missed the deadline — try the next one!',
        });
      }
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save milestone.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Edit ${milestone.required_xp} XP Surprise Reward`}
      maxWidth="md"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <Input
          label="Reward Title (Hidden until unlocked)"
          value={title}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
          placeholder="e.g. Weekend Movie Night"
        />

        <div className="space-y-1.5">
          <label className="block micro-label">Description &amp; Secret Partner Note</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="e.g. You earned it! Snacks on me!"
            className="w-full neu-input rounded-[12px] px-4 py-2.5 text-sm font-medium resize-none"
          />
        </div>

        <Input
          label="Reward Emoji"
          value={emoji}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmoji(e.target.value)}
          placeholder="🎁"
        />

        {onAttachChallenge && (
          <div className="pt-1 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setShowChallengeForm((v) => !v)}
              className="text-xs font-bold text-[var(--accent-signal-text)] hover:underline inline-flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {showChallengeForm ? 'Hide Timed Challenge' : 'Attach / Edit Timed Challenge'}
            </button>

            {showChallengeForm && (
              <div className="mt-3 neu-well rounded-[14px] p-3 space-y-3">
                <Input
                  label="Challenge Deadline"
                  type="datetime-local"
                  value={deadline}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDeadline(e.target.value)}
                />
                <Input
                  label="Success Message"
                  value={successMsg}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSuccessMsg(e.target.value)}
                  placeholder="You crushed it before the deadline!"
                />
                <Input
                  label="Failure Message"
                  value={failureMsg}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFailureMsg(e.target.value)}
                  placeholder="Close! Keep going!"
                />
              </div>
            )}
          </div>
        )}

        {formError && (
          <p className="text-xs font-semibold text-[var(--semantic-danger)]">{formError}</p>
        )}

        <div className="flex gap-2.5 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" loading={isSaving} className="flex-1">
            {isSaving ? 'Saving...' : 'Save Surprise'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ─── JourneyHistoryCard ───────────────────────────────────────────────────────

export function JourneyHistoryCard({ events }: { events: JourneyEventRow[] }) {
  if (events.length === 0) {
    return (
      <Card>
        <EmptyState title="No timeline events" description="Events appear as milestones unlock." />
      </Card>
    );
  }

  return (
    <Card>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="neu-section-bar bg-[var(--accent-tertiary)]" />
          <History className="w-4 h-4 text-[var(--accent-signal-text)]" />
          <h2 className="text-base font-bold text-[var(--text-primary)] font-heading">
            Journey Timeline History
          </h2>
        </div>

        <div className="divide-y divide-[var(--border-hairline)]">
          {events.slice(0, 10).map((evt) => {
            const payload = (evt.data ?? {}) as Record<string, unknown>;
            const isUnlocked = evt.event_type === 'milestone_unlocked';
            const isClaimed = evt.event_type === 'reward_claimed';
            const isChallenge = evt.event_type === 'challenge_completed';

            const title = isUnlocked
              ? `Unlocked ${payload.required_xp ?? ''} XP Milestone`
              : isClaimed
                ? `Claimed ${payload.reward_title ?? 'Reward'}`
                : isChallenge
                  ? 'Challenge Completed!'
                  : 'Milestones Expanded';

            return (
              <div key={evt.id} className="py-2.5 flex items-center gap-3">
                <div
                  className={clsx(
                    'w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0',
                    isClaimed
                      ? 'bg-[var(--semantic-success-soft)] text-[var(--semantic-success)]'
                      : isUnlocked || isChallenge
                        ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-signal-text)]'
                        : 'neu-well text-[var(--accent-primary)]'
                  )}
                >
                  {isUnlocked ? (
                    <Award className="w-4 h-4" />
                  ) : isClaimed ? (
                    <Star className="w-4 h-4" />
                  ) : isChallenge ? (
                    <Trophy className="w-4 h-4" />
                  ) : (
                    <Compass className="w-4 h-4" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {title}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--text-muted)]">
                    {formatDistanceToNow(new Date(evt.created_at), { addSuffix: true })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
