'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores';
import { Loading } from '@/components/ui/Loading';
import { CherryBackground } from '@/components/ui/CherryBackground';

export default function RootPage() {
  const router = useRouter();
  const { session, loading } = useAuthStore();

  useEffect(() => {
    if (!loading) {
      if (session) {
        router.replace('/home');
      } else {
        router.replace('/login');
      }
    }
  }, [session, loading, router]);

  return (
    <div className="min-h-screen flex items-center justify-center relative">
      <CherryBackground />
      <div className="relative z-10">
        <Loading message="Entering Study Space…" />
      </div>
    </div>
  );
}
