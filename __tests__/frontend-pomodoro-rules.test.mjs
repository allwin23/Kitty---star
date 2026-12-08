import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const rulesUrl = pathToFileURL(
  path.join(ROOT_DIR, 'frontend', 'src', 'stores', 'pomodoro-rules.ts'),
).href;
const { getTaskPomodoroMinutes, canStartPomodoroSession, shouldKeepScreenAwake } = await import(
  rulesUrl,
);

test('getTaskPomodoroMinutes decides focus duration from task remaining or estimated minutes', () => {
  assert.equal(getTaskPomodoroMinutes(null), 25);
  assert.equal(getTaskPomodoroMinutes({ estimated_minutes: 50, completed_minutes: 0 }), 50);
  assert.equal(getTaskPomodoroMinutes({ estimated_minutes: 50, completed_minutes: 20 }), 30);
  // Overtime / completed tasks fall back to estimated_minutes
  assert.equal(getTaskPomodoroMinutes({ estimated_minutes: 40, completed_minutes: 45 }), 40);
  assert.equal(getTaskPomodoroMinutes({ estimated_minutes: null, completed_minutes: 0 }), 25);
});

test('canStartPomodoroSession blocks starting focus without selected task while allowing breaks', () => {
  assert.equal(canStartPomodoroSession('focus', null), false);
  assert.equal(canStartPomodoroSession('focus', ''), false);
  assert.equal(canStartPomodoroSession('focus', '   '), false);
  assert.equal(canStartPomodoroSession('focus', 'task-123'), true);
  assert.equal(canStartPomodoroSession('short_break', null), true);
  assert.equal(canStartPomodoroSession('long_break', null), true);
});

test('frontend Pomodoro page lists Today tasks, disables Start without task, and logs completion', () => {
  const pageSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'frontend', 'src', 'app', '(app)', 'pomodoro', 'page.tsx'),
    'utf8',
  );
  assert.ok(pageSrc.includes('Today&apos;s Focus Tasks'), 'Pomodoro page must display task list');
  assert.ok(pageSrc.includes('selectTaskForFocus'), 'Selecting a task must drive Pomodoro state');
  assert.ok(pageSrc.includes('disabled={!canStart}'), 'Start button must require a selected task');
  assert.ok(pageSrc.includes('Finish Early'), 'Running timer must support Finish Early logging');
  assert.ok(pageSrc.includes('tick()'), 'Pomodoro page must run live UI countdown ticker');
  assert.ok(
    pageSrc.includes('requestScreenWakeLock'),
    'Pomodoro page must keep screen awake during full-screen and active timer',
  );
});

test('shouldKeepScreenAwake keeps screen active in full-screen or running session', () => {
  assert.equal(shouldKeepScreenAwake({ isFullScreen: true, isRunning: false, isPaused: false }), true);
  assert.equal(shouldKeepScreenAwake({ isFullScreen: true, isRunning: true, isPaused: true }), true);
  assert.equal(shouldKeepScreenAwake({ isFullScreen: false, isRunning: true, isPaused: false }), true);
  assert.equal(shouldKeepScreenAwake({ isFullScreen: false, isRunning: true, isPaused: true }), false);
  assert.equal(shouldKeepScreenAwake({ isFullScreen: false, isRunning: false, isPaused: false }), false);
});
