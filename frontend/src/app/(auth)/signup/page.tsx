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

export default function SignupPage() {
  const router = useRouter();
  const { signup } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);

    const res = await signup(email.trim(), password);
    setLoading(false);
    if (res.error) {
      setError(res.error);
    } else {
      setMessage('Account created! Please check your email to confirm, or proceed to complete your profile.');
      setTimeout(() => router.push('/complete-profile'), 1200);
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
            🐱🌸
          </div>
          <h1 className="text-[30px] leading-[1.2] font-bold text-[var(--text-primary)] tracking-[-0.01em] font-heading">
            Create Account
          </h1>
          <p className="text-xs font-medium text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
            Pair up with a study partner, build streaks, and conquer your goals together.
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
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            icon={<Lock className="w-4 h-4" />}
            required
          />

          <Input
            label="Confirm Password"
            type="password"
            placeholder="Repeat password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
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

          {message && (
            <div
              className="p-3 rounded-[12px] border border-[var(--border-hairline)] text-xs font-semibold text-center"
              style={{
                backgroundColor: 'var(--semantic-success-soft)',
                color: 'var(--semantic-success)',
              }}
            >
              {message}
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" loading={loading}>
            Create Study Account
          </Button>
        </form>

        <div className="text-center pt-2 text-xs font-semibold text-[var(--text-muted)]">
          Already have an account?{' '}
          <Link href="/login" className="text-[var(--accent-primary-text)] font-bold hover:underline">
            Sign in
          </Link>
        </div>
      </Card>
    </div>
  );
}
