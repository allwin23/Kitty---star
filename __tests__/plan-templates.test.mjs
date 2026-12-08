import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const rulesUrl = pathToFileURL(
  path.join(ROOT_DIR, 'frontend', 'src', 'stores', 'plan-template-rules.ts'),
).href;
const {
  upsertPlanTemplate,
  toggleDefaultPlanTemplate,
  removePlanTemplate,
  getDefaultPlanTemplate,
  shouldAutoApplyDefaultTemplate,
} = await import(rulesUrl);

test('saving templates supports optional default and switches default exclusively', () => {
  let list = [];
  list = upsertPlanTemplate(list, {
    name: 'Weekday Core',
    tasks: [{ title: 'Physics', estimated_minutes: 60 }],
    makeDefault: false,
  });
  assert.equal(list.length, 1);
  assert.equal(getDefaultPlanTemplate(list), null);

  list = upsertPlanTemplate(list, {
    name: 'Exam Sprint',
    tasks: [
      { title: 'PYQ Mock', estimated_minutes: 90 },
      { title: 'Revision', estimated_minutes: 45 },
    ],
    makeDefault: true,
  });
  assert.equal(list.length, 2);
  assert.equal(getDefaultPlanTemplate(list)?.name, 'Exam Sprint');

  // Toggle default onto Weekday Core -> Exam Sprint is no longer default
  list = toggleDefaultPlanTemplate(list, list[1].id);
  assert.equal(getDefaultPlanTemplate(list)?.name, 'Weekday Core');

  // Toggle Weekday Core default off -> no default is fine
  list = toggleDefaultPlanTemplate(list, list[1].id);
  assert.equal(getDefaultPlanTemplate(list), null);

  // Removing templates works cleanly
  list = removePlanTemplate(list, list[0].id);
  assert.equal(list.length, 1);
});

test('shouldAutoApplyDefaultTemplate applies only when default is set and date has no tasks', () => {
  const tpl = {
    id: 't1',
    name: 'Morning Stack',
    tasks: [{ title: 'Math', estimated_minutes: 45 }],
    isDefault: true,
    createdAt: '2026-12-08T00:00:00Z',
  };

  // No default set -> no issues, do nothing
  assert.equal(
    shouldAutoApplyDefaultTemplate({
      defaultTemplate: null,
      existingTasksCount: 0,
      targetDate: '2026-12-09',
      autoAppliedDates: [],
    }),
    false,
  );

  // Default set and date empty -> auto apply
  assert.equal(
    shouldAutoApplyDefaultTemplate({
      defaultTemplate: tpl,
      existingTasksCount: 0,
      targetDate: '2026-12-09',
      autoAppliedDates: [],
    }),
    true,
  );

  // Already has custom tasks -> do not overwrite
  assert.equal(
    shouldAutoApplyDefaultTemplate({
      defaultTemplate: tpl,
      existingTasksCount: 2,
      targetDate: '2026-12-09',
      autoAppliedDates: [],
    }),
    false,
  );

  // Already auto-applied on that date -> do not re-apply
  assert.equal(
    shouldAutoApplyDefaultTemplate({
      defaultTemplate: tpl,
      existingTasksCount: 0,
      targetDate: '2026-12-09',
      autoAppliedDates: ['2026-12-09'],
    }),
    false,
  );
});
