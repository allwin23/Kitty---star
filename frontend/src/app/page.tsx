'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores';
import { Loading } from '@/components/ui/Loading';
import { CherryBackground } from '@/components/ui/CherryBackground';

export default function RootPage() {
  const router = useRouter();
  const { session, loading, passwordRecovery } = useAuthStore();

  useEffect(() => {
    if (!loading) {
      const urlRecovery =
        typeof window !== 'undefined' &&
        `${window.location.search}${window.location.hash}`.includes('type=recovery');
      if (passwordRecovery || urlRecovery) {
        router.replace('/reset-password');
        return;
      }
      if (session) {
        router.replace('/home');
      } else {
        router.replace('/login');
      }
    }
  }, [session, loading, passwordRecovery, router]);

  return (
    <div className="min-h-screen flex items-center justify-center relative">
      <CherryBackground />
      <div className="relative z-10">
        <Loading message="Entering Study Space…" />
      </div>
    </div>
  );
}
