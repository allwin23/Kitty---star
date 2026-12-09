'use client';
import React, { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/stores';
import { Loading } from '@/components/ui/Loading';
import { CherryBackground } from '@/components/ui/CherryBackground';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { session, profile, loading, passwordRecovery, initialize } = useAuthStore();

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const isAuthRoute =
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/complete-profile') ||
    pathname.startsWith('/partner-linking');

  useEffect(() => {
    if (loading) return;

    const urlRecovery =
      typeof window !== 'undefined' &&
      `${window.location.search}${window.location.hash}`.includes('type=recovery');

    if ((passwordRecovery || urlRecovery) && !pathname.startsWith('/reset-password')) {
      router.replace('/reset-password');
      return;
    }

    // Not authenticated -> redirect to /login
    if (!session) {
      if (!isAuthRoute && pathname !== '/') {
        router.replace('/login');
      }
      return;
    }

    if (pathname.startsWith('/reset-password')) {
      return;
    }

    // Authenticated: check if profile completion is needed
    if (profile) {
      if (!profile.full_name && pathname !== '/complete-profile') {
        router.replace('/complete-profile');
        return;
      }

      if (!profile.partner_id && pathname === '/login') {
        router.replace('/home');
        return;
      }

      // If on auth routes, redirect to home
      if (pathname === '/login' || pathname === '/signup' || pathname === '/') {
        router.replace('/home');
      }
    }
  }, [loading, session, profile, passwordRecovery, pathname, router, isAuthRoute]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <CherryBackground />
        <div className="relative z-10">
          <Loading message="Starting StudyPartner…" />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
