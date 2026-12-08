'use client';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores';
import { emitCompanionEvent } from '@/stores/companion-store';
import { supabase } from '@/lib/supabase';
import { CherryBackground } from '@/components/ui/CherryBackground';
import { Users, Copy, Check, ArrowRight } from 'lucide-react';

export default function PartnerLinkingPage() {
  const router = useRouter();
  const { user, refreshProfile } = useAuthStore();
  const [partnerCode, setPartnerCode] = useState('');
  const [myInviteCode, setMyInviteCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Fetch or generate user's invite code
  useEffect(() => {
    async function loadInviteCode() {
      if (!user) return;
      const { data } = await supabase
        .from('partner_invites')
        .select('code')
        .eq('created_by', user.id)
        .eq('status', 'active')
        .maybeSingle();

      if (data?.code) {
        setMyInviteCode(data.code);
      } else {
        const code = Math.random().toString(36).substring(2, 10).toUpperCase();
        await supabase.from('partner_invites').insert({
          created_by: user.id,
          code,
          status: 'active',
          expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        });
        setMyInviteCode(code);
      }
    }
    void loadInviteCode();
  }, [user]);

  const handleCopy = () => {
    if (myInviteCode) {
      navigator.clipboard.writeText(myInviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleConnectPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = partnerCode.trim().toUpperCase();
    if (!cleanCode) {
      setError('Please enter a partner code.');
      return;
    }
    if (cleanCode === myInviteCode) {
      setError('You cannot link with your own invite code!');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const { data: invite, error: inviteErr } = await supabase
        .from('partner_invites')
        .select('*')
        .eq('code', cleanCode)
        .eq('status', 'active')
        .maybeSingle();

      if (inviteErr || !invite) {
        throw new Error('Invalid or expired invite code.');
      }

      if (invite.created_by === user?.id) {
        throw new Error('You cannot use your own invite code.');
      }

      await supabase
        .from('profiles')
        .update({ partner_id: invite.created_by })
        .eq('id', user!.id);

      await supabase
        .from('profiles')
        .update({ partner_id: user!.id })
        .eq('id', invite.created_by);

      await supabase
        .from('partner_invites')
        .update({ status: 'used', used_by: user!.id })
        .eq('id', invite.id);

      await refreshProfile();
      emitCompanionEvent('PartnerConnected');
      setSuccess('🎉 You and your partner are successfully linked!');
      setTimeout(() => router.push('/home'), 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to link partner.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative">
      <CherryBackground />
      <Card className="relative z-10 w-full max-w-md p-8 space-y-6 rounded-[24px] neu-fade-up">
        <div className="text-center space-y-2.5">
          <div
            className="inline-flex items-center justify-center w-14 h-14 rounded-[14px] text-2xl mb-1"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: '#FFEFC4',
            }}
          >
            🤝
          </div>
          <h1 className="text-[30px] leading-[1.2] font-bold text-[var(--text-primary)] tracking-[-0.01em] font-heading">
            Dual Accountability
          </h1>
          <p className="text-xs font-medium text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
            Connect with your study partner to verify daily study logs, share focus, and keep streaks alive.
          </p>
        </div>

        {/* Option 1: Your invite code */}
        <div className="p-4 rounded-[16px] neu-well space-y-2.5">
          <p className="micro-label">Share your code with your partner</p>
          <div className="flex items-center gap-2">
            <div className="flex-1 neu-input font-mono font-bold text-center py-2.5 px-3 rounded-[12px] text-[var(--accent-primary-text)] text-lg tracking-widest tabular">
              {myInviteCode || 'LOADING…'}
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopy}
              className="shrink-0 h-[44px]"
              icon={
                copied ? (
                  <Check className="w-4 h-4 text-[var(--semantic-success)]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )
              }
            >
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>

        {/* Option 2: Enter partner code */}
        <form onSubmit={handleConnectPartner} className="space-y-4">
          <Input
            label="Or enter your partner's code"
            placeholder="e.g. 8K3J99FA"
            value={partnerCode}
            onChange={(e) => setPartnerCode(e.target.value.toUpperCase())}
            icon={<Users className="w-4 h-4" />}
          />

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

          {success && (
            <div
              className="p-3 rounded-[12px] border border-[var(--border-hairline)] text-xs font-semibold text-center"
              style={{
                backgroundColor: 'var(--semantic-success-soft)',
                color: 'var(--semantic-success)',
              }}
            >
              {success}
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" loading={loading}>
            Link Partner &amp; Start
          </Button>
        </form>

        <div className="text-center pt-1">
          <button
            onClick={() => router.push('/home')}
            className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--accent-primary-text)] inline-flex items-center gap-1 hover:underline"
          >
            <span>Skip for now, connect later</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </Card>
    </div>
  );
}
