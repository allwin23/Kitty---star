import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const formatHoursUrl = pathToFileURL(
  path.join(ROOT_DIR, 'frontend', 'src', 'lib', 'format-hours.ts'),
).href;
const { minutesToHoursNumber, formatHoursShort, formatHoursLabel, formatHoursRatio } =
  await import(formatHoursUrl);

test('format-hours converts minutes to crisp hour metrics', () => {
  assert.equal(minutesToHoursNumber(0), 0);
  assert.equal(minutesToHoursNumber(30), 0.5);
  assert.equal(minutesToHoursNumber(90), 1.5);
  assert.equal(formatHoursShort(45), '0.75h');
  assert.equal(formatHoursLabel(60), '1 hr');
  assert.equal(formatHoursLabel(90), '1.5 hrs');
  assert.equal(formatHoursRatio(30, 90), '0.5 / 1.5 hrs');
});

test('frontend UI pages remove pomodoro counts and show hours completed', () => {
  const filesToCheck = [
    path.join(ROOT_DIR, 'frontend', 'src', 'components', 'ui', 'GrowthStatsCard.tsx'),
    path.join(ROOT_DIR, 'frontend', 'src', 'app', '(app)', 'statistics', 'page.tsx'),
    path.join(ROOT_DIR, 'frontend', 'src', 'app', '(app)', 'accountability', 'page.tsx'),
    path.join(ROOT_DIR, 'frontend', 'src', 'app', '(app)', 'accountability', 'reports', 'page.tsx'),
    path.join(ROOT_DIR, 'frontend', 'src', 'app', '(app)', 'accountability', 'review', 'page.tsx'),
    path.join(ROOT_DIR, 'frontend', 'src', 'app', '(app)', 'pomodoro', 'page.tsx'),
  ];

  for (const f of filesToCheck) {
    const content = fs.readFileSync(f, 'utf8');
    assert.ok(!content.includes('🍅'), `${path.basename(f)} must not display tomato/pomodoro count`);
    assert.ok(
      !content.includes('total_pomodoros'),
      `${path.basename(f)} must not display total_pomodoros`,
    );
    assert.ok(
      !content.includes('completedPomodorosToday'),
      `${path.basename(f)} must not reference completedPomodorosToday`,
    );
  }
});
