import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function readRel(...segments) {
  return fs.readFileSync(path.join(ROOT_DIR, ...segments), 'utf8');
}

test('Statistics page restores all 11 original sections, 4 time filters, partner toggle, and realtime sync without pomodoro counts', () => {
  const page = readRel('frontend', 'src', 'app', '(app)', 'statistics', 'page.tsx');
  const components = readRel('frontend', 'src', 'features', 'statistics', 'components.tsx');
  const queryKeys = readRel('frontend', 'src', 'lib', 'query-keys.ts');

  const expectedSections = [
    'OverviewSection',
    'AccountabilitySection',
    'FocusHoursSection',
    'PYQSection',
    'FlashcardSection',
    'VocabularySection',
    'GrammarSection',
    'WaterSection',
    'DailyActivitySection',
    'RecentReportsSection',
    'AchievementsSection',
    'PartnerToggle',
    'TimeFilterBar',
  ];

  for (const sym of expectedSections) {
    assert.ok(page.includes(sym), `statistics/page.tsx must render ${sym}`);
    assert.ok(components.includes(`export function ${sym}`), `statistics/components.tsx must export ${sym}`);
  }

  for (const filterValue of ["value: 'day'", "value: 'week'", "value: 'month'", "value: 'all'"]) {
    assert.ok(components.includes(filterValue), `TimeFilterBar must include ${filterValue}`);
  }

  assert.ok(page.includes('subscribeToStatistics'), 'statistics/page.tsx must subscribe to realtime updates');
  assert.ok(page.includes('<AppShell>'), 'statistics/page.tsx must wrap AppShell');
  assert.ok(page.includes('getPartnerIdForCurrentUser'), 'statistics/page.tsx must load partner ID');
  assert.ok(queryKeys.includes('statsDailyActivity'), 'query-keys.ts must define statsDailyActivity');
  assert.ok(queryKeys.includes('statsFlashcardSchedule'), 'query-keys.ts must define statsFlashcardSchedule');

  for (const forbidden of ['🍅', 'total_pomodoros', 'pomodoros_completed', 'completedPomodorosToday']) {
    assert.ok(!page.includes(forbidden), `statistics/page.tsx must not contain ${forbidden}`);
    assert.ok(!components.includes(forbidden), `statistics/components.tsx must not contain ${forbidden}`);
  }
});

test('Journey page restores real journeyService milestones, partner reward editor, challenges, reveal modal, expand checkpoints, and history', () => {
  const page = readRel('frontend', 'src', 'app', '(app)', 'journey', 'page.tsx');
  const components = readRel('frontend', 'src', 'features', 'journey', 'components.tsx');

  for (const apiCall of [
    'getOrCreateJourney',
    'getMilestones',
    'getEvents',
    'editMilestone',
    'attachChallenge',
    'claimReward',
    'expandJourney',
    'subscribeToJourney',
  ]) {
    assert.ok(page.includes(apiCall), `journey/page.tsx must wire journeyService.${apiCall}`);
  }

  for (const uiComponent of [
    'JourneyViewSwitcher',
    'JourneyHeader',
    'JourneyProgressCard',
    'JourneyNode',
    'LockedRewardCard',
    'UnlockedRewardCard',
    'RewardRevealModal',
    'PartnerRewardEditor',
    'JourneyHistoryCard',
  ]) {
    assert.ok(page.includes(uiComponent), `journey/page.tsx must render ${uiComponent}`);
    assert.ok(components.includes(`export function ${uiComponent}`), `journey/components.tsx must export ${uiComponent}`);
  }

  assert.ok(page.includes('+ Add 5 More Checkpoints'), 'journey/page.tsx must allow expanding checkpoints');
  assert.ok(page.includes('<AppShell>'), 'journey/page.tsx must wrap AppShell');
  assert.ok(!page.includes('reportService.stats'), 'journey/page.tsx must not fall back to reportService.stats placeholder');
  assert.ok(!page.includes('Ice Cream Date'), 'journey/page.tsx must not contain hardcoded placeholder milestones');
});

test('Restored Statistics and Journey pages use Coastal + Signal Orange tokens instead of light-blue or pink glass colors', () => {
  const files = [
    readRel('frontend', 'src', 'features', 'statistics', 'components.tsx'),
    readRel('frontend', 'src', 'features', 'journey', 'components.tsx'),
  ];

  for (const src of files) {
    assert.ok(src.includes('--accent-tertiary'), 'components must use Signal Orange (--accent-tertiary)');
    assert.ok(src.includes('neu-canvas-tray') || src.includes('neu-well'), 'components must use coastal neumorphic classes');
    for (const legacyColor of ['#97D7FF', '#E84D72', '#FFF3F5', '#D94C61']) {
      assert.ok(!src.includes(legacyColor), `components must not use legacy color ${legacyColor}`);
    }
  }
});

test('Home tools grid omits Statistics link since Stats is in BottomNav', () => {
  const homePage = readRel('frontend', 'src', 'app', '(app)', 'home', 'page.tsx');
  const grid = readRel('frontend', 'src', 'components', 'ui', 'CreativeToolsGrid.tsx');
  const bottomNav = readRel('frontend', 'src', 'components', 'layout', 'BottomNav.tsx');

  assert.ok(!homePage.includes('"/statistics"') && !homePage.includes("'/statistics'"), 'home/page.tsx must not link to /statistics');
  assert.ok(!homePage.includes('micro-label-canvas'), 'Study Space header must use same beige as Today Plan instead of orange micro-label-canvas');
  assert.ok(!grid.includes('/statistics'), 'CreativeToolsGrid.tsx must not include Statistics tile');
  assert.ok(!grid.includes('BADGE_STYLE'), 'CreativeToolsGrid must not use separate colored icon boxes');
  assert.ok(grid.includes('neu-card neu-lift') && grid.includes('NEU_DARK_BEIGE_STYLE') && grid.includes('NEU_BLUE_TITLE_STYLE') && grid.includes('text-[var(--surface-card)]'), 'CreativeToolsGrid must invert tool titles to blue 3D box with light-beige text');
  assert.ok(grid.includes('w-20 h-20') && grid.includes('z-0') && grid.includes('line-clamp-2'), 'CreativeToolsGrid must match icon/title height h-10 and display 2-line plain blue subtext');
  assert.ok(bottomNav.includes("href: '/statistics'"), 'BottomNav.tsx must retain Stats link');
});

test('CatBulletinStage and HomeStatsBar share StarryBeigeBackdrop with chaotic dark-beige and rare blue stars', () => {
  const catStage = readRel('frontend', 'src', 'components', 'companion', 'CatBulletinStage.tsx');
  const statsBar = readRel('frontend', 'src', 'components', 'ui', 'HomeStatsBar.tsx');
  const backdrop = readRel('frontend', 'src', 'components', 'ui', 'StarryBeigeBackdrop.tsx');

  assert.ok(backdrop.includes('CHAOTIC_BEIGE_BLUE_STARS') && backdrop.includes('fill-[var(--surface-recessed)]') && backdrop.includes('fill-[var(--surface-canvas)]'), 'Shared backdrop must scatter dense dark-beige stars and rare canvas-blue stars');
  assert.ok(!backdrop.includes('fill-white'), 'Stars must use theme beige instead of stark white');
  assert.ok(catStage.includes('StarryBeigeBackdrop') && catStage.includes('var(--surface-well)'), 'CatBulletinStage must use StarryBeigeBackdrop over theme well beige');
  assert.ok(statsBar.includes('<StarryBeigeBackdrop outlineBeigeStars') && statsBar.includes('var(--surface-well)'), 'HomeStatsBar must outline beige stars in blue over theme well beige');
  assert.ok(backdrop.includes('OUTLINE_ACCENT_INDICES') && backdrop.includes('text-[var(--accent-primary)] fill-[var(--surface-recessed)]'), 'StarryBeigeBackdrop must apply blue outline only to 3 scattered beige stars');
  assert.ok(catStage.includes('bg-[var(--surface-card)]') && catStage.includes('var(--shadow-popover)'), 'CatBulletinStage elevated text box must stay opaque light beige');
  assert.ok(catStage.includes('var(--accent-primary-text)') && catStage.includes('var(--text-primary)'), 'CatBulletinStage must use theme blue text tokens');
  assert.ok(!catStage.includes('var(--surface-input)') && !catStage.includes('#FFF9EC') && !catStage.includes('#E84D72'), 'CatBulletinStage must stay strictly in theme palette');
});

test('CherryBackground displays static small light-beige stars at every 56px grid intersection except on /home', () => {
  const bg = readRel('frontend', 'src', 'components', 'ui', 'CherryBackground.tsx');
  const css = readRel('frontend', 'src', 'app', 'globals.css');

  assert.ok(bg.includes('GRID_SIZE = 56') && bg.includes('INTERSECTION_STAR_SVG'), 'CherryBackground must render static SVG stars at 56px intersections');
  assert.ok(bg.includes("pathname !== '/home'"), 'CherryBackground must omit intersection stars on /home only');
  assert.ok(!bg.includes('grid-intersection-star') && !css.includes('@keyframes gridStarAppear'), 'Star animation must be removed');
});

test('HeaderTitleCard renders overlapping circular 3D beige-star medallion over pop-out buttercream pill', () => {
  const header = readRel('frontend', 'src', 'components', 'ui', 'HeaderTitleCard.tsx');

  assert.ok(header.includes('MEDALLION_POP_STYLE') && header.includes('PILL_POP_STYLE') && header.includes('var(--accent-primary)'), 'HeaderTitleCard must use 3D neumorphic pop-out styling on medallion and pill');
  assert.ok(header.includes('fill-[var(--surface-card)]') && !header.includes('👋'), 'HeaderTitleCard must render beige Star icon instead of waving hand emoji');
  assert.ok(header.includes('-mr-4') && header.includes('pl-7'), 'Medallion must overlap cleanly into the capsule pill');
  assert.ok(header.includes('rightContent') && header.includes('text-[var(--text-primary)]'), 'HeaderTitleCard pill must support rightContent and keep unboxed typography');

  const homePage = readRel('frontend', 'src', 'app', '(app)', 'home', 'page.tsx');
  const notifBadge = readRel('frontend', 'src', 'components', 'ui', 'NotificationBadge.tsx');
  assert.ok(homePage.includes('flex-1 min-w-0') && homePage.includes('rightContent='), 'Home HeaderTitleCard must fill the title bar with date & level chips across mobile and desktop');
  assert.ok(homePage.includes('CalendarDays') && homePage.includes('Lv.{level}'), 'Home title bar must display daily date and level chips');
  assert.ok(notifBadge.includes('MEDALLION_BADGE_STYLE') && notifBadge.includes('rounded-full'), 'NotificationBadge must match 3D pop-out circular medallion style');
});

test('Stats, Plan, Campaign, Journey and global sliders avoid orange and orange-blue gradients', () => {
  const stats = readRel('frontend', 'src', 'features', 'statistics', 'components.tsx');
  const accountability = readRel('frontend', 'src', 'app', '(app)', 'accountability', 'page.tsx');
  const campaignCard = readRel('frontend', 'src', 'components', 'ui', 'CampaignProgressCard.tsx');
  const growthCard = readRel('frontend', 'src', 'components', 'ui', 'GrowthStatsCard.tsx');
  const journey = readRel('frontend', 'src', 'features', 'journey', 'components.tsx');
  const css = readRel('frontend', 'src', 'app', 'globals.css');

  const journeySwitcher = journey.slice(
    journey.indexOf('export function JourneyViewSwitcher'),
    journey.indexOf('export interface JourneyHeaderProps')
  );
  assert.ok(!stats.includes('bg-[var(--accent-tertiary)] text-[var(--accent-tertiary-ink)]'), 'Stats sliders must not use orange background');
  assert.ok(!journeySwitcher.includes('bg-[var(--accent-tertiary)]'), 'Journey switcher must not use orange background');
  assert.ok(!journey.includes('h-full bg-[var(--accent-tertiary)]'), 'Journey progress bar must not use orange background');

  for (const [name, src] of [
    ['accountability/page.tsx', accountability],
    ['CampaignProgressCard.tsx', campaignCard],
    ['GrowthStatsCard.tsx', growthCard],
  ]) {
    assert.ok(!src.includes('var(--accent-tertiary) 100%'), `${name} progress bar must not mix blue and orange`);
    assert.ok(src.includes('linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)'), `${name} progress bar must use pure ocean blue gradient`);
  }

  assert.ok(!css.includes('249, 115, 22, 0.24'), 'neu-canvas-tray border must not be orange');
  assert.ok(!css.includes('249, 115, 22, 0.45'), 'scrollbar thumb must not be orange');
});

test('Tools page offers Adding Widget for mobile home screen without left-edge dock and launches task-specific Swiss Pomodoro takeover', async () => {
  const { resolveWebWidgetPomodoroLaunch, sortWidgetTasks } = await import(
    '../frontend/src/stores/pomodoro-rules.ts'
  );

  const ordered = sortWidgetTasks([
    { id: 'done-1', title: 'Done', status: 'completed', order: 0 },
    { id: 'todo-2', title: 'Second', status: 'pending', order: 2 },
    { id: 'todo-1', title: 'First', status: 'pending', order: 1 },
  ]);
  assert.deepEqual(ordered.map((t) => t.id), ['todo-1', 'todo-2', 'done-1']);

  const launch = resolveWebWidgetPomodoroLaunch({
    taskId: 'todo-2',
    autoStart: '1',
    fullScreen: '1',
    tasks: ordered,
  });
  assert.deepEqual(launch, {
    shouldAutoStart: true,
    shouldOpenFullScreen: true,
    resolvedTaskId: 'todo-2',
  });

  const profilePage = readRel('frontend', 'src', 'app', '(app)', 'profile', 'page.tsx');
  const appShell = readRel('frontend', 'src', 'components', 'layout', 'AppShell.tsx');
  const manifest = readRel('frontend', 'src', 'app', 'manifest.ts');
  const swissTakeover = readRel('frontend', 'src', 'components', 'pomodoro', 'SwissPomodoroTakeover.tsx');
  const pomodoroPage = readRel('frontend', 'src', 'app', '(app)', 'pomodoro', 'page.tsx');
  const expoPomodoro = readRel('app', '(app)', 'pomodoro.tsx');

  assert.ok(!appShell.includes('LeftEdgeTodoWidget'), 'AppShell must not pin any widget to the left edge');
  assert.ok(!profilePage.includes('Left Edge'), 'Tools/Settings Adding Widget must target mobile home screen, not left edge');
  assert.ok(profilePage.includes('Adding Widget') && profilePage.includes('beforeinstallprompt') && profilePage.includes('/pomodoro?taskId='), 'Tools page must provide Adding Widget for mobile home screen and per-task Pomodoro launch');
  assert.ok(manifest.includes('/pomodoro/?autoStart=1&fullScreen=1'), 'Web manifest must configure mobile home screen focus shortcut');
  assert.ok(pomodoroPage.includes('SwissPomodoroTakeover') && pomodoroPage.includes('resolveWebWidgetPomodoroLaunch'), 'Web Pomodoro page must render SwissPomodoroTakeover and resolve widget task params');
  assert.ok(swissTakeover.includes('#F5F3EE') && swissTakeover.includes('#111111') && swissTakeover.includes('#D92B2B'), 'Web full-screen takeover must use Classic Swiss Paper Editorial design');
  assert.ok(expoPomodoro.includes('#F5F3EE') && expoPomodoro.includes('#111111') && expoPomodoro.includes('#D92B2B'), 'Expo full-screen Modal must also use Classic Swiss Paper Editorial design');
});

test('Expo mobile app mirrors Coastal Ocean & Buttercream theme, 5th Tools tab with Adding Widget, and /home-excluded intersection stars', () => {
  const tokens = readRel('theme', 'tokens.ts');
  const cherryBg = readRel('components', 'ui', 'cherry-background.tsx');
  const headerCard = readRel('components', 'ui', 'header-title-card.tsx');
  const layout = readRel('app', '(app)', '_layout.tsx');
  const home = readRel('app', '(app)', 'home.tsx');
  const profile = readRel('app', '(app)', 'profile.tsx');
  const stats = readRel('features', 'statistics', 'components.tsx');

  assert.ok(tokens.includes('#086288') && tokens.includes('#FFF6DC') && !tokens.includes('#F63E5F'), 'Expo theme/tokens.ts must use Coastal Ocean & Buttercream palette');
  assert.ok(cherryBg.includes('coastalIntersectionStars') && cherryBg.includes("pathname !== '/home'"), 'Expo CherryBackground must render intersection stars except on /home');
  assert.ok(headerCard.includes('Star') && !headerCard.includes('AnimatedWavingHand'), 'Expo HeaderTitleCard must render beige Star medallion instead of waving hand');
  assert.ok(layout.includes('name="profile"') && layout.includes("title: 'Tools'"), 'Expo Bottom tabs must expose Tools tab as the last tab');
  assert.ok(home.includes('HomeStatsBar') && !home.includes('total_pomodoros'), 'Expo Home must use HomeStatsBar without pomodoro counts');
  assert.ok(profile.includes('Adding Widget') && profile.includes('requestPinTodoWidget'), 'Expo Tools tab must expose Adding Widget for Android home screen');
  assert.ok(!stats.includes('#f97316') || !stats.includes('bg-[var(--accent-tertiary)]'), 'Expo stats toggles use ocean/buttercream');
  assert.ok(stats.includes('#064D6B') && stats.includes('#FFF6DC'), 'Expo stats toggles must use coastal ocean tray and light-beige active pill');
});

test('Timer23 Android APK shell wraps Next.js static export with WebViewAssetLoader and native home-screen widget bridge', () => {
  const nextConfig = readRel('frontend', 'next.config.mjs');
  const bridge = readRel('frontend', 'src', 'lib', 'android-widget-bridge.ts');
  const stringsXml = readRel('android-timer23', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
  const mainActivity = readRel('android-timer23', 'app', 'src', 'main', 'java', 'com', 'studypartner', 'timer23', 'MainActivity.kt');
  const widgetProvider = readRel('android-timer23', 'app', 'src', 'main', 'java', 'com', 'studypartner', 'timer23', 'TodoWidgetProvider.kt');

  assert.ok(nextConfig.includes("output: 'export'") && nextConfig.includes('trailingSlash: true'), 'Next.js must export statically for Timer23 Android bundling');
  assert.ok(bridge.includes('Timer23Android') && bridge.includes('requestAndroidPinWidget'), 'Frontend must bridge native Android widget pin and sync');
  assert.ok(stringsXml.includes('<string name="app_name">Timer23</string>'), 'Android app name must be Timer23');
  assert.ok(mainActivity.includes('Timer23AndroidBridge') && mainActivity.includes('timer23'), 'MainActivity must serve static Next.js assets and handle timer23:// widget deep links');
  assert.ok(widgetProvider.includes('timer23://pomodoro?taskId=') && widgetProvider.includes('fullScreen=1'), 'Widget provider must deep-link tapped tasks straight into Swiss full-screen Pomodoro');
});
