'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores';
import { CherryBackground } from '@/components/ui/CherryBackground';
import { User } from 'lucide-react';

export default function CompleteProfilePage() {
  const router = useRouter();
  const { profile, updateProfile } = useAuthStore();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Please enter your name.');
      return;
    }
    setLoading(true);
    setError(null);

    const res = await updateProfile({
      full_name: fullName.trim(),
      avatar_url: avatarUrl.trim() || null,
    });
    setLoading(false);

    if (res.error) {
      setError(res.error);
    } else {
      router.push('/partner-linking');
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
            ✨
          </div>
          <h1 className="text-[30px] leading-[1.2] font-bold text-[var(--text-primary)] tracking-[-0.01em] font-heading">
            Setup Profile
          </h1>
          <p className="text-xs font-medium text-[var(--text-muted)] max-w-xs mx-auto">
            Tell your study partner what to call you!
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Your Full Name"
            placeholder="e.g. Maya Lin"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            icon={<User className="w-4 h-4" />}
            required
          />

          <Input
            label="Avatar Image URL (Optional)"
            placeholder="https://example.com/avatar.jpg"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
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

          <Button type="submit" size="lg" className="w-full" loading={loading}>
            Save &amp; Continue
          </Button>
        </form>
      </Card>
    </div>
  );
}
