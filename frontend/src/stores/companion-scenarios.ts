const FALLBACK_MOTIVATION_QUOTES = [
  'Small, steady focus blocks build big results.',
  'Pause, breathe, and take this moment one task at a time.',
  'Your future self is built by what you do right now.',
  'Consistency beats intensity over the long run.',
];

export type CompanionTag = '[TOOL]' | '[NOTIFICATION]' | '[PARTNER]' | '[ROUTINE]' | '[IDLE]';

export type CompanionEmotion =
  | 'happy'
  | 'focused'
  | 'proud'
  | 'sleepy'
  | 'strict'
  | 'calm'
  | 'celebratory';

export interface CompanionScenario {
  id: string;
  eventType: string;
  tag: CompanionTag;
  headline: string;
  subtext: string;
  imageKey: string;
  imageSrc: string;
  emotion: CompanionEmotion;
  validFromHour?: number;
  validToHour?: number;
}

export const IMAGE_SRC_MAP: Record<string, string> = {
  cat_studying_pomodoro: '/assets/images/companion/cat_studying_pomodoro.png',
  'Screenshot 2026-08-01 174940': '/assets/images/companion/Screenshot 2026-08-01 174940.png',
  'Screenshot 2026-08-01 174946': '/assets/images/companion/Screenshot 2026-08-01 174946.png',
  'Screenshot 2026-08-01 174956': '/assets/images/companion/Screenshot 2026-08-01 174956.png',
  'Screenshot 2026-08-01 175001': '/assets/images/companion/Screenshot 2026-08-01 175001.png',
  'Screenshot 2026-08-01 175007': '/assets/images/companion/Screenshot 2026-08-01 175007.png',
  'Screenshot 2026-08-01 175012': '/assets/images/companion/Screenshot 2026-08-01 175012.png',
  'Screenshot 2026-08-01 175017': '/assets/images/companion/Screenshot 2026-08-01 175017.png',
  'Screenshot 2026-08-01 175024': '/assets/images/companion/Screenshot 2026-08-01 175024.png',
  'Screenshot 2026-08-01 175031': '/assets/images/companion/Screenshot 2026-08-01 175031.png',
  'Screenshot 2026-08-01 175038': '/assets/images/companion/Screenshot 2026-08-01 175038.png',
  'Screenshot 2026-08-01 175043': '/assets/images/companion/Screenshot 2026-08-01 175043.png',
  'Screenshot 2026-08-01 180441': '/assets/images/companion/Screenshot 2026-08-01 180441.png',
  'Screenshot 2026-08-01 180447': '/assets/images/companion/Screenshot 2026-08-01 180447.png',
  'Screenshot 2026-08-01 180453': '/assets/images/companion/Screenshot 2026-08-01 180453.png',
  'Screenshot 2026-08-01 180458': '/assets/images/companion/Screenshot 2026-08-01 180458.png',
  'Screenshot 2026-08-01 180504': '/assets/images/companion/Screenshot 2026-08-01 180504.png',
  'Screenshot 2026-08-01 180510': '/assets/images/companion/Screenshot 2026-08-01 180510.png',
  'Screenshot 2026-08-01 180514': '/assets/images/companion/Screenshot 2026-08-01 180514.png',
  'ChatGPT Image Aug 1, 2026, 06_05_38 PM':
    '/assets/images/companion/ChatGPT Image Aug 1, 2026, 06_05_38 PM.png',
};

function makeScenario(
  input: Omit<CompanionScenario, 'imageSrc'>,
): CompanionScenario {
  return {
    ...input,
    imageSrc:
      IMAGE_SRC_MAP[input.imageKey] ??
      IMAGE_SRC_MAP.cat_studying_pomodoro ??
      '/icon.png',
  };
}

export const CAT_SCENARIOS: Record<string, CompanionScenario> = {
  ToolPomodoroStarted: makeScenario({
    id: 'pomo-start',
    eventType: 'ToolPomodoroStarted',
    tag: '[TOOL]',
    headline: 'Focus Mode Activated',
    subtext: 'Timer started! Stay locked in on your task.',
    imageKey: 'cat_studying_pomodoro',
    emotion: 'focused',
  }),
  ToolPomodoroCompleted: makeScenario({
    id: 'pomo-complete',
    eventType: 'ToolPomodoroCompleted',
    tag: '[TOOL]',
    headline: 'Pomodoro Complete',
    subtext: 'Great focus session! Study time logged to stats.',
    imageKey: 'Screenshot 2026-08-01 174940',
    emotion: 'celebratory',
  }),
  ToolWaterLogged: makeScenario({
    id: 'water-logged',
    eventType: 'ToolWaterLogged',
    tag: '[TOOL]',
    headline: 'Hydration Logged',
    subtext: 'Water intake recorded to keep your mind sharp.',
    imageKey: 'Screenshot 2026-08-01 174946',
    emotion: 'calm',
  }),
  ToolEnglishCompleted: makeScenario({
    id: 'english-completed',
    eventType: 'ToolEnglishCompleted',
    tag: '[TOOL]',
    headline: 'English Practice Done',
    subtext: 'Writing feedback & vocabulary progress updated.',
    imageKey: 'Screenshot 2026-08-01 174956',
    emotion: 'happy',
  }),
  ToolPyqCompleted: makeScenario({
    id: 'pyq-completed',
    eventType: 'ToolPyqCompleted',
    tag: '[TOOL]',
    headline: 'PYQ Practice Complete',
    subtext: 'Timed simulation finished! Keep building exam stamina.',
    imageKey: 'Screenshot 2026-08-01 175001',
    emotion: 'strict',
  }),
  ToolFlashcardRevised: makeScenario({
    id: 'flashcard-revised',
    eventType: 'ToolFlashcardRevised',
    tag: '[TOOL]',
    headline: 'Flashcards Revised',
    subtext: 'Spaced repetition review boosted your recall.',
    imageKey: 'Screenshot 2026-08-01 175012',
    emotion: 'focused',
  }),
  ToolTaskCompleted: makeScenario({
    id: 'task-completed',
    eventType: 'ToolTaskCompleted',
    tag: '[TOOL]',
    headline: 'Daily Goal Progress',
    subtext: 'Submitted & logged to your accountability record.',
    imageKey: 'Screenshot 2026-08-01 175017',
    emotion: 'proud',
  }),
  NotificationAlert: makeScenario({
    id: 'notif-alert',
    eventType: 'NotificationAlert',
    tag: '[NOTIFICATION]',
    headline: 'New Update',
    subtext: 'Check notifications for your latest study alert.',
    imageKey: 'Screenshot 2026-08-01 175024',
    emotion: 'happy',
  }),
  PartnerConnected: makeScenario({
    id: 'partner-connected',
    eventType: 'PartnerConnected',
    tag: '[PARTNER]',
    headline: 'Partner Connected!',
    subtext: 'Share daily goals and verify study logs together.',
    imageKey: 'Screenshot 2026-08-01 175031',
    emotion: 'celebratory',
  }),
  PartnerStartedFocus: makeScenario({
    id: 'partner-start',
    eventType: 'PartnerStartedFocus',
    tag: '[PARTNER]',
    headline: 'Partner Focusing',
    subtext: 'Your study partner just started a focus sprint!',
    imageKey: 'Screenshot 2026-08-01 175031',
    emotion: 'focused',
  }),
  PartnerCompletedTask: makeScenario({
    id: 'partner-task',
    eventType: 'PartnerCompletedTask',
    tag: '[PARTNER]',
    headline: 'Partner Reviewed & Approved',
    subtext: 'Partner progress synced — keep the team streak going.',
    imageKey: 'Screenshot 2026-08-01 175038',
    emotion: 'proud',
  }),
  PartnerSentAward: makeScenario({
    id: 'partner-award',
    eventType: 'PartnerSentAward',
    tag: '[PARTNER]',
    headline: 'Partner Recognition',
    subtext: 'Study log verified! XP and streak progress updated.',
    imageKey: 'Screenshot 2026-08-01 175043',
    emotion: 'celebratory',
  }),
  PartnerSubmittedProof: makeScenario({
    id: 'partner-proof',
    eventType: 'PartnerSubmittedProof',
    tag: '[PARTNER]',
    headline: 'Partner Submitted Proof',
    subtext: 'Review your partner’s daily evidence before 11:00 AM.',
    imageKey: 'Screenshot 2026-08-01 175038',
    emotion: 'happy',
  }),
  RoutineMorning: makeScenario({
    id: 'routine-morning',
    eventType: 'RoutineMorning',
    tag: '[ROUTINE]',
    headline: 'Good Morning!',
    subtext: 'Set today’s top study goals and start your first block.',
    imageKey: 'Screenshot 2026-08-01 180441',
    emotion: 'happy',
    validFromHour: 6,
    validToHour: 10,
  }),
  RoutineLunch: makeScenario({
    id: 'routine-lunch',
    eventType: 'RoutineLunch',
    tag: '[ROUTINE]',
    headline: 'Lunch Break',
    subtext: 'Refuel and recharge before your afternoon sessions.',
    imageKey: 'Screenshot 2026-08-01 180447',
    emotion: 'calm',
    validFromHour: 13,
    validToHour: 14,
  }),
  RoutineEvening: makeScenario({
    id: 'routine-evening',
    eventType: 'RoutineEvening',
    tag: '[ROUTINE]',
    headline: 'Afternoon Break',
    subtext: 'Take a short breather, stretch, and hydrate.',
    imageKey: 'Screenshot 2026-08-01 180453',
    emotion: 'calm',
    validFromHour: 17,
    validToHour: 18,
  }),
  RoutineNight: makeScenario({
    id: 'routine-night',
    eventType: 'RoutineNight',
    tag: '[ROUTINE]',
    headline: 'Cozy Night Hours',
    subtext: 'Plan tomorrow’s draft and wind down for quality sleep.',
    imageKey: 'Screenshot 2026-08-01 180458',
    emotion: 'sleepy',
    validFromHour: 22,
    validToHour: 5,
  }),
  IdleDefault: makeScenario({
    id: 'idle-default',
    eventType: 'IdleDefault',
    tag: '[IDLE]',
    headline: 'Study Companion',
    subtext: 'Small, steady focus blocks build big results.',
    imageKey: 'Screenshot 2026-08-01 180504',
    emotion: 'happy',
  }),
};

export const DYNAMIC_IDLE_POOL: CompanionScenario[] = [
  makeScenario({
    id: 'idle-1',
    eventType: 'IdleTip1',
    tag: '[IDLE]',
    headline: 'Stay Steady',
    subtext: 'Pause, breathe, and focus on one block at a time.',
    imageKey: 'Screenshot 2026-08-01 180514',
    emotion: 'happy',
  }),
  makeScenario({
    id: 'idle-2',
    eventType: 'IdleTip2',
    tag: '[IDLE]',
    headline: 'Daily Momentum',
    subtext: 'Every completed block strengthens your streak.',
    imageKey: 'Screenshot 2026-08-01 180510',
    emotion: 'calm',
  }),
  makeScenario({
    id: 'idle-3',
    eventType: 'IdleTip3',
    tag: '[IDLE]',
    headline: 'Keep Going',
    subtext: 'Consistency beats intensity over the long run.',
    imageKey: 'ChatGPT Image Aug 1, 2026, 06_05_38 PM',
    emotion: 'proud',
  }),
];

export const COMPANION_EVENT_ALIASES: Record<string, string> = {
  WaterBreak: 'ToolWaterLogged',
  DailyGoalAchieved: 'ToolTaskCompleted',
  XPEarned: 'ToolPyqCompleted',
  SessionStarted: 'ToolPomodoroStarted',
  SessionEnded: 'ToolPomodoroCompleted',
  PomodoroComplete: 'ToolPomodoroCompleted',
  MascotTap: 'IdleDefault',
};

/** Checks if a time-bounded routine scenario is currently valid for `currentHour` (0-23). */
export function isRoutineValid(
  scenario: Pick<CompanionScenario, 'validFromHour' | 'validToHour'>,
  currentHour = new Date().getHours(),
): boolean {
  if (scenario.validFromHour === undefined || scenario.validToHour === undefined) {
    return true;
  }
  const { validFromHour, validToHour } = scenario;
  if (validFromHour <= validToHour) {
    return currentHour >= validFromHour && currentHour < validToHour;
  }
  // Overnight window (e.g. 22:00 to 05:00)
  return currentHour >= validFromHour || currentHour < validToHour;
}

export function resolveCompanionEvent(
  eventType: string,
  customText?: { headline?: string; subtext?: string },
): CompanionScenario {
  const mappedKey = COMPANION_EVENT_ALIASES[eventType] ?? eventType;
  const template = CAT_SCENARIOS[mappedKey] ?? CAT_SCENARIOS.IdleDefault;
  return {
    ...template,
    headline: customText?.headline || template.headline,
    subtext: customText?.subtext || template.subtext,
  };
}

export function getDefaultTimeBasedScenario(
  currentHour = new Date().getHours(),
  quotes: string[] = FALLBACK_MOTIVATION_QUOTES,
  quoteIndex?: number,
): CompanionScenario {
  if (currentHour >= 6 && currentHour < 10) return CAT_SCENARIOS.RoutineMorning;
  if (currentHour >= 13 && currentHour < 14) return CAT_SCENARIOS.RoutineLunch;
  if (currentHour >= 17 && currentHour < 19) return CAT_SCENARIOS.RoutineEvening;
  if (currentHour >= 22 || currentHour < 5) return CAT_SCENARIOS.RoutineNight;

  const pool = quotes.length > 0 ? quotes : FALLBACK_MOTIVATION_QUOTES;
  const chosenQuote =
    pool[
      quoteIndex !== undefined
        ? Math.abs(quoteIndex) % pool.length
        : Math.floor(Math.random() * pool.length)
    ];

  return {
    ...CAT_SCENARIOS.IdleDefault,
    subtext: chosenQuote,
  };
}
