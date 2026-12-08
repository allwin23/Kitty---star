import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const rulesUrl = pathToFileURL(
  path.join(ROOT_DIR, 'frontend', 'src', 'stores', 'campaign-rules.ts'),
).href;
const { calculateCampaignProgress } = await import(rulesUrl);

test('calculateCampaignProgress computes work hours, approved days, % left, and daily pace without double-counting', () => {
  const metrics = calculateCampaignProgress({
    campaign: {
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      targetHours: 10,
      targetApprovedDays: 4,
    },
    reports: [
      // Outside range -> ignored
      { date: '2026-11-30', completed_minutes: 300, approval_status: 'approved' },
      // Inside range -> 120m (2h), 1 approved
      { date: '2026-12-02', completed_minutes: 120, approval_status: 'approved' },
      // Inside range -> 60m (1h), rejected (does not count toward approved days)
      { date: '2026-12-03', completed_minutes: 60, approval_status: 'rejected' },
    ],
    sessions: [
      // Same day as report (120m): must NOT double count with report
      { duration: 60, ended_at: '2026-12-02T10:00:00Z', session_type: 'focus' },
      { duration: 60, ended_at: '2026-12-02T14:00:00Z', session_type: 'focus' },
      // Unreported day inside range: +60m (1h)
      { duration: 60, ended_at: '2026-12-04T10:00:00Z', session_type: 'focus' },
      // Break session: ignored
      { duration: 15, ended_at: '2026-12-04T10:20:00Z', session_type: 'short_break' },
    ],
    todayDate: '2026-12-08',
    todayTasks: [{ completed_minutes: 60 }], // Today live work: +1h => total = 2 + 1 + 1 + 1 = 5 hrs!
  });

  assert.equal(metrics.completedMinutes, 300);
  assert.equal(metrics.completedHours, 5);
  assert.equal(metrics.hoursRemaining, 5);
  assert.equal(metrics.hoursCompletedPct, 50);
  assert.equal(metrics.hoursLeftPct, 50);

  assert.equal(metrics.approvedDaysDone, 1);
  assert.equal(metrics.approvedDaysRemaining, 3);
  assert.equal(metrics.approvedDaysPct, 25);
  assert.equal(metrics.approvedDaysLeftPct, 75);

  assert.equal(metrics.overallCompletedPct, 38);
  assert.equal(metrics.overallLeftPct, 62);
  assert.equal(metrics.daysLeftInWindow, 3); // Dec 8, 9, 10
  assert.equal(metrics.dailyHoursNeeded, 1.67);
  assert.equal(metrics.isSuccess, false);
});

test('calculateCampaignProgress marks campaign successful when both hours and approved days meet targets', () => {
  const metrics = calculateCampaignProgress({
    campaign: {
      startDate: '2026-12-01',
      endDate: '2026-12-05',
      targetHours: 4,
      targetApprovedDays: 2,
    },
    reports: [
      { date: '2026-12-01', completed_minutes: 150, approval_status: 'approved' },
      { date: '2026-12-02', completed_minutes: 120, approval_status: 'approved' },
    ],
    todayDate: '2026-12-05',
    todayTasks: [],
  });

  assert.equal(metrics.completedHours, 4.5);
  assert.equal(metrics.hoursRemaining, 0);
  assert.equal(metrics.hoursCompletedPct, 100);
  assert.equal(metrics.hoursLeftPct, 0);
  assert.equal(metrics.approvedDaysRemaining, 0);
  assert.equal(metrics.overallCompletedPct, 100);
  assert.equal(metrics.overallLeftPct, 0);
  assert.equal(metrics.isSuccess, true);
});

test('Home page replaces GrowthStatsCard with CampaignProgressCard and /campaign page exists', () => {
  const homeSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'frontend', 'src', 'app', '(app)', 'home', 'page.tsx'),
    'utf8',
  );
  assert.ok(homeSrc.includes('CampaignProgressCard'), 'Home page must support pinned CampaignProgressCard');
  assert.ok(homeSrc.includes('HomeStatsBar'), 'Home page must render HomeStatsBar');
  assert.ok(homeSrc.includes('isCampaignPinned && campaign'), 'Home campaign card must be optional and only show when pinned');
  assert.ok(!homeSrc.includes('GrowthStatsCard'), 'Home page must replace GrowthStatsCard');

  const campaignPagePath = path.join(ROOT_DIR, 'frontend', 'src', 'app', '(app)', 'campaign', 'page.tsx');
  assert.ok(fs.existsSync(campaignPagePath), '/campaign page must exist');

  const cardSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'frontend', 'src', 'components', 'ui', 'CampaignProgressCard.tsx'),
    'utf8',
  );
  assert.ok(cardSrc.includes('Campaign Settings'), 'Campaign card must include corner settings button');
  assert.ok(cardSrc.includes('Delete Campaign'), 'Campaign popup must allow deleting campaign');
  assert.ok(cardSrc.includes('clearCampaign'), 'Delete campaign must call clearCampaign');
  assert.ok(cardSrc.includes('togglePinToHome'), 'Campaign card must allow optional Pin to Home');

  const statsBarSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'frontend', 'src', 'components', 'ui', 'HomeStatsBar.tsx'),
    'utf8',
  );
  assert.ok(statsBarSrc.includes('formatHoursRatio'), 'HomeStatsBar must display today completed/planned hours');
  assert.ok(statsBarSrc.includes('formatHoursLabel'), 'HomeStatsBar must display overall total hours');
  assert.ok(statsBarSrc.includes('Approved Days'), 'HomeStatsBar must display approved days');
  assert.ok(!statsBarSrc.includes('"/statistics"') && !statsBarSrc.includes("'/statistics'"), 'HomeStatsBar must not duplicate Stats nav link');
  assert.ok(!statsBarSrc.includes('🍅'), 'HomeStatsBar must not render pomodoro counts');

  const campaignStoreSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'frontend', 'src', 'stores', 'campaign-store.ts'),
    'utf8',
  );
  assert.ok(campaignStoreSrc.includes('selectCampaignPinnedToHome'), 'campaign-store must export selectCampaignPinnedToHome');
  assert.ok(campaignStoreSrc.includes('pinnedByUser[userId || \'anon\'] ?? false'), 'Pinning to Home must default to false (optional)');
});
