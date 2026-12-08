import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const widgetPayloadUrl = pathToFileURL(path.join(ROOT_DIR, 'lib', 'widget-payload.ts')).href;
const {
  buildWidgetTasksPayload,
  deduplicatePendingToggles,
  resolveWidgetPomodoroLaunch,
} = await import(widgetPayloadUrl);

test('buildWidgetTasksPayload sorts pending tasks before completed tasks and limits count', () => {
  const input = [
    { id: 't1', title: 'Completed early', estimated_minutes: 25, status: 'completed', order: 0 },
    { id: 't2', title: 'Second pending', estimated_minutes: 40, status: 'pending', order: 2 },
    { id: 't3', title: 'First pending', estimated_minutes: 30, status: 'pending', order: 1 },
    { id: 't4', title: '', estimated_minutes: null, status: 'pending', order: 3 },
    { id: 't5', title: 'Fourth pending', estimated_minutes: 15, status: 'pending', order: 4 },
  ];

  const result = buildWidgetTasksPayload(input, 4);
  assert.equal(result.length, 4);
  assert.deepEqual(
    result.map((t) => t.id),
    ['t3', 't2', 't4', 't5'],
  );
  assert.equal(result[0].title, 'First pending');
  assert.equal(result[0].estimatedMinutes, 30);
  assert.equal(result[2].title, 'Study Task');
  assert.equal(result[2].estimatedMinutes, 25);
});

test('deduplicatePendingToggles keeps latest toggle per taskId and handles malformed JSON', () => {
  assert.deepEqual(deduplicatePendingToggles(null), []);
  assert.deepEqual(deduplicatePendingToggles('{not-valid-json'), []);

  const raw = JSON.stringify([
    { taskId: 'a', completed: true, timestamp: 100 },
    { taskId: 'b', completed: true, timestamp: 150 },
    { taskId: 'a', completed: false, timestamp: 200 },
    { invalid: true },
  ]);

  const deduped = deduplicatePendingToggles(raw);
  assert.deepEqual(deduped, [
    { taskId: 'a', completed: false, timestamp: 200 },
    { taskId: 'b', completed: true, timestamp: 150 },
  ]);
});

test('resolveWidgetPomodoroLaunch opens requested pending task in full-screen or falls back to first pending', () => {
  const tasks = [
    { id: 'done-1', status: 'completed' },
    { id: 'pending-1', status: 'pending' },
    { id: 'pending-2', status: 'pending' },
  ];

  // Specific pending task tapped on widget
  assert.deepEqual(
    resolveWidgetPomodoroLaunch({
      taskId: 'pending-2',
      autoStart: '1',
      fullScreen: '1',
      tasks,
    }),
    {
      shouldAutoStart: true,
      shouldOpenFullScreen: true,
      resolvedTaskId: 'pending-2',
    },
  );

  // Completed task or missing taskId falls back to first pending task
  assert.deepEqual(
    resolveWidgetPomodoroLaunch({
      taskId: 'done-1',
      autoStart: '1',
      fullScreen: '1',
      tasks,
    }),
    {
      shouldAutoStart: true,
      shouldOpenFullScreen: true,
      resolvedTaskId: 'pending-1',
    },
  );

  // All tasks completed => do not start empty focus timer
  assert.deepEqual(
    resolveWidgetPomodoroLaunch({
      taskId: 'done-1',
      autoStart: '1',
      fullScreen: '1',
      tasks: [{ id: 'done-1', status: 'completed' }],
    }),
    {
      shouldAutoStart: false,
      shouldOpenFullScreen: false,
      resolvedTaskId: null,
    },
  );
});

test('Expo widget config plugin, app.json, Settings, and deep links are wired and API-24 safe', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'app.json'), 'utf8'));
  assert.ok(
    appJson.expo.plugins.includes('./plugins/with-todo-widget'),
    'app.json must register ./plugins/with-todo-widget',
  );

  const pluginSource = fs.readFileSync(path.join(ROOT_DIR, 'plugins', 'with-todo-widget.js'), 'utf8');
  assert.ok(pluginSource.includes('requestPinAppWidget'), 'Plugin must expose requestPinAppWidget');
  assert.ok(pluginSource.includes('TodoWidgetProvider'), 'Plugin must define TodoWidgetProvider');
  assert.ok(pluginSource.includes('TodoWidgetPackage'), 'Plugin must define TodoWidgetPackage');
  assert.ok(
    pluginSource.includes('studypartner://pomodoro?taskId='),
    'Widget must deep-link tasks into Pomodoro',
  );
  assert.ok(
    pluginSource.includes('autoStart=1&fullScreen=1'),
    'Widget deep link must trigger autoStart & fullScreen immediately',
  );
  assert.ok(
    !pluginSource.includes('paddingHorizontal') && !pluginSource.includes('paddingVertical'),
    'Widget XML must use paddingLeft/Right/Top/Bottom for Android API < 26 compatibility',
  );

  // Verify plugin syntax compiles cleanly in Node
  assert.doesNotThrow(() => new vm.Script(pluginSource));

  const settingsSource = fs.readFileSync(
    path.join(ROOT_DIR, 'app', '(app)', 'notifications-settings.tsx'),
    'utf8',
  );
  assert.ok(settingsSource.includes('Add a Widget'), 'Settings screen must offer "Add a Widget"');
  assert.ok(
    settingsSource.includes('requestPinTodoWidget'),
    'Settings screen must call requestPinTodoWidget',
  );

  const pomodoroSource = fs.readFileSync(
    path.join(ROOT_DIR, 'app', '(app)', 'pomodoro.tsx'),
    'utf8',
  );
  assert.ok(
    pomodoroSource.includes('resolveWidgetPomodoroLaunch'),
    'Pomodoro screen must resolve widget launch params',
  );
  assert.ok(
    pomodoroSource.includes('setFullScreen(true)'),
    'Pomodoro screen must immediately enable full-screen mode on widget launch',
  );
});
