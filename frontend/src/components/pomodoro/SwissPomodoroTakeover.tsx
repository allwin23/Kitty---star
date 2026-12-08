'use client';
import React, { useEffect } from 'react';
import { Bell, CheckCircle2, Flag, Minimize2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import clsx from 'clsx';
import { formatHoursLabel } from '@/lib/format-hours';
import type { PomodoroSessionType } from '@/stores/pomodoro-rules';

export interface SwissPomodoroTakeoverProps {
  sessionType: PomodoroSessionType;
  isRunning: boolean;
  isPaused: boolean;
  isCompleting: boolean;
  canStart: boolean;
  timeFormatted: string;
  durationMinutes: number;
  progressPercent: number;
  selectedTask: {
    id: string;
    title: string;
    estimated_minutes: number;
    completed_minutes?: number | null;
  } | null;
  totalCompletedTodayMinutes: number;
  soundEnabled: boolean;
  wakeLockActive: boolean;
  notifGranted: boolean;
  onSelectSessionType: (type: PomodoroSessionType) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onCompleteEarly: () => void;
  onToggleSound: () => void;
  onRequestWakeLock: () => void;
  onEnableNotifs: () => void;
  onExitFullScreen: () => void;
}

/**
 * Classic Swiss Paper Editorial full-screen Pomodoro takeover.
 * Matte warm paper (#F5F3EE), crisp #111111 geometric ink, 1px architectural hairline grid,
 * massive tabular countdown numerals, and a single geometric Swiss status dot.
 */
export function SwissPomodoroTakeover({
  sessionType,
  isRunning,
  isPaused,
  isCompleting,
  canStart,
  timeFormatted,
  durationMinutes,
  progressPercent,
  selectedTask,
  totalCompletedTodayMinutes,
  soundEnabled,
  wakeLockActive,
  notifGranted,
  onSelectSessionType,
  onStart,
  onPause,
  onResume,
  onReset,
  onCompleteEarly,
  onToggleSound,
  onRequestWakeLock,
  onEnableNotifs,
  onExitFullScreen,
}: SwissPomodoroTakeoverProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onExitFullScreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onExitFullScreen]);

  const clampedPct = Math.min(100, Math.max(0, Math.round(progressPercent)));
  const sessionIndexLabel =
    sessionType === 'focus'
      ? '01 // FOCUS BLOCK'
      : sessionType === 'short_break'
        ? '02 // SHORT BREAK'
        : '03 // LONG BREAK';

  const statusText = !isRunning
    ? 'STANDBY'
    : isPaused
      ? 'PAUSED'
      : sessionType === 'focus'
        ? 'LIVE FOCUS'
        : 'REST ACTIVE';

  const dotColor = !isRunning || isPaused
    ? '#8A857C'
    : sessionType === 'focus'
      ? '#D92B2B'
      : '#187958';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Swiss Design Focus Takeover"
      className="fixed inset-0 z-50 bg-[#F5F3EE] text-[#111111] flex flex-col justify-between overflow-y-auto select-none"
    >
      {/* Top Editorial Rule Bar */}
      <header className="border-b border-[#D8D3C8] px-5 sm:px-10 py-3.5 grid grid-cols-2 lg:grid-cols-3 items-center gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={clsx('w-2.5 h-2.5 rounded-full shrink-0', isRunning && !isPaused && 'animate-pulse')}
            style={{ backgroundColor: dotColor }}
          />
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#111111] truncate tabular">
            {sessionIndexLabel} — {statusText}
          </span>
        </div>

        {/* Mode Switcher (Hairline Cells) */}
        <div className="hidden lg:flex items-center justify-center">
          <div className="inline-flex border border-[#D8D3C8] divide-x divide-[#D8D3C8]">
            {(
              [
                { type: 'focus', label: 'FOCUS' },
                { type: 'short_break', label: 'SHORT 5M' },
                { type: 'long_break', label: 'LONG 15M' },
              ] as const
            ).map((mode) => {
              const active = sessionType === mode.type;
              return (
                <button
                  key={mode.type}
                  type="button"
                  disabled={isRunning}
                  onClick={() => onSelectSessionType(mode.type)}
                  className={clsx(
                    'px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] transition-colors disabled:opacity-50',
                    active
                      ? 'bg-[#111111] text-[#F5F3EE]'
                      : 'bg-transparent text-[#5E5B54] hover:text-[#111111]',
                  )}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onRequestWakeLock}
            className="hidden sm:inline-flex px-2.5 py-1 border border-[#D8D3C8] hover:border-[#111111] text-[10px] font-bold uppercase tracking-[0.14em] text-[#5E5B54] hover:text-[#111111] transition-colors"
          >
            {wakeLockActive ? 'AWAKE: ON' : 'KEEP AWAKE'}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute Chime' : 'Enable Chime'}
            title={soundEnabled ? 'Chime On' : 'Chime Muted'}
            className="px-2.5 py-1 border border-[#D8D3C8] hover:border-[#111111] text-[10px] font-bold uppercase tracking-[0.14em] text-[#111111] flex items-center gap-1.5 transition-colors"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{soundEnabled ? 'SOUND' : 'MUTED'}</span>
          </button>

          <button
            type="button"
            onClick={onExitFullScreen}
            className="px-3 py-1 border border-[#111111] hover:bg-[#111111] hover:text-[#F5F3EE] text-[10px] font-bold uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>EXIT [ESC]</span>
          </button>
        </div>
      </header>

      {/* Main Swiss Architectural Grid */}
      <main className="flex-1 flex flex-col justify-center max-w-6xl w-full mx-auto px-5 sm:px-10 py-6 sm:py-10">
        {/* Task & Interval Spec Strip */}
        <div className="border-t border-b border-[#D8D3C8] py-4 sm:py-5 mb-6 sm:mb-10 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-8 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6E6A61] mb-1">
              {sessionType === 'focus' ? 'ASSIGNED SPECIFICATION // TASK' : 'RECOVERY INTERVAL'}
            </p>
            <h1 className="text-xl sm:text-3xl font-bold tracking-[-0.02em] text-[#111111] truncate">
              {sessionType === 'focus'
                ? selectedTask
                  ? selectedTask.title
                  : 'Select a pending task to lock focus'
                : sessionType === 'short_break'
                  ? 'Short recovery pause (5 minutes)'
                  : 'Extended recharge interval (15 minutes)'}
            </h1>
          </div>

          <div className="sm:col-span-4 sm:border-l sm:border-[#D8D3C8] sm:pl-6 flex sm:flex-col justify-between sm:items-end gap-1">
            <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#5E5B54] tabular">
              TARGET // {durationMinutes} MIN
            </span>
            <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#111111] tabular">
              {clampedPct}% ELAPSED
            </span>
          </div>
        </div>

        {/* Monumental Typographic Countdown */}
        <div className="py-4 sm:py-8 flex flex-col items-start sm:items-center justify-center">
          <div
            className={clsx(
              'font-mono font-bold tracking-[-0.05em] tabular-nums leading-[0.88] transition-colors',
              'text-[clamp(4.5rem,18vw,11.5rem)]',
              isPaused ? 'text-[#736F66]' : 'text-[#111111]',
            )}
          >
            {timeFormatted}
          </div>
        </div>

        {/* Full-Width Architectural 2px Hairline Rule */}
        <div className="mt-6 sm:mt-10 space-y-2.5">
          <div className="relative w-full h-[2px] bg-[#D8D3C8]">
            <div
              className="h-full bg-[#111111] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
            <span
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full transition-all duration-300"
              style={{
                left: `${Math.min(100, Math.max(0, progressPercent))}%`,
                backgroundColor: dotColor,
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E6A61] tabular">
            <span>00:00</span>
            <span>
              {isRunning
                ? isPaused
                  ? 'HOLD // PAUSED'
                  : 'CLOCK ACTIVE'
                : 'READY TO ENGAGE'}
            </span>
            <span>{String(durationMinutes).padStart(2, '0')}:00</span>
          </div>
        </div>
      </main>

      {/* Bottom Precision Control Dock */}
      <footer className="border-t border-[#D8D3C8] bg-[#ECE9E1] px-5 sm:px-10 py-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {!isRunning ? (
              <button
                type="button"
                disabled={!canStart}
                onClick={onStart}
                className="h-11 px-6 bg-[#111111] text-[#F5F3EE] disabled:opacity-40 text-xs font-bold uppercase tracking-[0.16em] flex items-center gap-2 transition-opacity hover:opacity-90"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>
                  {sessionType === 'focus'
                    ? canStart
                      ? 'Start Session'
                      : 'Select Task First'
                    : 'Start Break'}
                </span>
              </button>
            ) : isPaused ? (
              <button
                type="button"
                onClick={onResume}
                className="h-11 px-6 bg-[#111111] text-[#F5F3EE] text-xs font-bold uppercase tracking-[0.16em] flex items-center gap-2 hover:opacity-90"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Resume</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onPause}
                className="h-11 px-6 bg-[#111111] text-[#F5F3EE] text-xs font-bold uppercase tracking-[0.16em] flex items-center gap-2 hover:opacity-90"
              >
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause</span>
              </button>
            )}

            {isRunning && (
              <button
                type="button"
                disabled={isCompleting}
                onClick={onCompleteEarly}
                className="h-11 px-4 border border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-[#F5F3EE] text-xs font-bold uppercase tracking-[0.14em] flex items-center gap-2 transition-colors disabled:opacity-50"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Finish Early</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReset}
              className="h-11 px-4 border border-[#B8B2A6] hover:border-[#111111] text-[#111111] text-xs font-bold uppercase tracking-[0.14em] flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={onExitFullScreen}
              className="h-11 px-4 border border-[#B8B2A6] hover:border-[#111111] text-[#5E5B54] hover:text-[#111111] text-xs font-bold uppercase tracking-[0.14em] flex items-center gap-2 transition-colors"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Run in Background</span>
            </button>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 text-[11px] font-bold uppercase tracking-[0.14em] text-[#5E5B54] tabular">
            <span>TODAY: {formatHoursLabel(totalCompletedTodayMinutes)}</span>
            {!notifGranted ? (
              <button
                type="button"
                onClick={onEnableNotifs}
                className="text-[#111111] hover:underline flex items-center gap-1"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>ENABLE ALERTS</span>
              </button>
            ) : (
              <span className="text-[#187958] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>ALERTS ON</span>
              </span>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
