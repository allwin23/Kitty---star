'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores';
import { CherryBackground } from '@/components/ui/CherryBackground';
import { Mail, Lock } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in both email and password.');
      return;
    }
    setLoading(true);
    setError(null);

    const res = await login(email.trim(), password);
    setLoading(false);
    if (res.error) {
      setError(res.error);
    } else {
      router.push('/home');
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
            🐱
          </div>
          <h1 className="text-[30px] leading-[1.2] font-bold text-[var(--text-primary)] tracking-[-0.01em] font-heading">
            Welcome back
          </h1>
          <p className="text-xs font-medium text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
            Sign in to enter your digital study companion &amp; Pomodoro focus space.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            icon={<Mail className="w-4 h-4" />}
            required
          />

          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            icon={<Lock className="w-4 h-4" />}
            required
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
            Sign In to Companion
          </Button>
        </form>

        <div className="flex flex-col items-center gap-2 pt-2 text-xs font-semibold">
          <Link
            href="/forgot-password"
            className="text-[var(--accent-primary-text)] hover:underline"
          >
            Forgot your password?
          </Link>
          <p className="text-[var(--text-muted)]">
            Don&apos;t have an account?{' '}
            <Link href="/signup" className="text-[var(--accent-primary-text)] font-bold hover:underline">
              Create account
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}
