'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DAILY_WORD_COUNT, useEnglishStore } from '@/stores/english-store';
import { useAuthStore } from '@/stores/auth-store';
import { emitCompanionEvent } from '@/stores/companion-store';
import { evaluateWriting, type WritingEvaluation } from '@/services/writing.service';
import { getAllLearnedWordIds, markLearned } from '@/services/vocabulary.service';
import { queryKeys } from '@/lib/query-keys';
import vocabularyData from '@/data/vocabulary.json';
import grammarData from '@/data/grammar.json';
import { Sparkles, CheckCircle2, XCircle, RefreshCw, BookCheck } from 'lucide-react';
import clsx from 'clsx';

export default function EnglishLearningPage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const {
    currentWords,
    usedWordIds,
    initializeDailyWords,
    writingParagraph,
    setWritingParagraph,
    resetDailyWords,
  } = useEnglishStore();

  const [activeTab, setActiveTab] = useState<'vocab' | 'writing' | 'grammar'>('vocab');
  const [evaluation, setEvaluation] = useState<WritingEvaluation | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  // Grammar Quiz States
  const [grammarIndex, setGrammarIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [showExplanation, setShowExplanation] = useState(false);

  const learnedQuery = useQuery({
    queryKey: ['vocabulary-learned-all', user?.id ?? 'anon'],
    queryFn: getAllLearnedWordIds,
    enabled: !!user,
    staleTime: 30_000,
  });

  const learnedWordIds = useMemo(() => learnedQuery.data ?? [], [learnedQuery.data]);
  const learnedSet = useMemo(() => new Set(learnedWordIds), [learnedWordIds]);

  const markLearnedMutation = useMutation({
    mutationFn: (wordId: string) => markLearned({ word_id: wordId }),
    onSuccess: (_data, wordId) => {
      queryClient.setQueryData<string[]>(
        ['vocabulary-learned-all', user?.id ?? 'anon'],
        (prev = []) => (prev.includes(wordId) ? prev : [...prev, wordId])
      );
      if (user?.id) {
        queryClient.invalidateQueries({ queryKey: queryKeys.statsVocabulary(user.id) });
        queryClient.invalidateQueries({ queryKey: queryKeys.statsUserStats(user.id) });
      }
      emitCompanionEvent('ToolEnglishCompleted');
    },
  });

  const grammarQuestions = grammarData as any[];
  const currentQuestion = grammarQuestions[grammarIndex] || grammarQuestions[0];

  useEffect(() => {
    if (user && learnedQuery.isLoading) return;
    initializeDailyWords(learnedWordIds);
  }, [user, learnedQuery.isLoading, learnedWordIds, initializeDailyWords]);

  const handleEvaluate = async () => {
    if (!writingParagraph.trim()) return;
    setEvaluating(true);
    const wordList = currentWords.map((w) => w.word);
    const result = await evaluateWriting(wordList, writingParagraph);
    setEvaluation(result);
    setEvaluating(false);
    emitCompanionEvent('ToolEnglishCompleted');
  };

  const handleSelectQuizOption = (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    setShowExplanation(true);
    if (idx === currentQuestion.correctOptionIndex) {
      setQuizScore((prev) => prev + 1);
    }
  };

  const handleNextQuestion = () => {
    setSelectedOption(null);
    setShowExplanation(false);
    if (grammarIndex + 1 < grammarQuestions.length) {
      setGrammarIndex(grammarIndex + 1);
    } else {
      setGrammarIndex(0);
    }
  };

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <HeaderTitleCard
          title="English & AI Writing Suite"
          subtitle="Curated vocabulary, grammar mastery, and Gemini AI essay rubric"
        />

        {/* Recessed Ocean Sliding Tab Switcher */}
        <div className="flex rounded-[14px] neu-canvas-tray p-1.5 gap-1.5 max-w-sm mx-auto">
          {(['vocab', 'writing', 'grammar'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={clsx(
                'flex-1 py-2 text-xs font-bold rounded-[10px] transition-all duration-200',
                activeTab === tab
                  ? 'bg-[var(--surface-card)] text-[var(--accent-primary)] shadow-sm'
                  : 'text-[var(--text-on-canvas-muted)] hover:text-[var(--text-on-canvas)]'
              )}
            >
              {tab === 'vocab' ? 'Daily Words' : tab === 'writing' ? 'AI Writing' : 'Grammar Quiz'}
            </button>
          ))}
        </div>

        {/* TAB 1: Vocabulary */}
        {activeTab === 'vocab' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <div
                  className="w-1 h-4 rounded-full"
                  style={{ backgroundColor: 'var(--accent-tertiary)' }}
                />
                <span className="micro-label-canvas">
                  Today&apos;s {DAILY_WORD_COUNT} Target Words ({usedWordIds.length} /{' '}
                  {vocabularyData.length} explored)
                </span>
              </div>
              <button
                type="button"
                onClick={() => resetDailyWords(learnedWordIds)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-on-canvas)] hover:text-[var(--accent-tertiary)] hover:underline"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Shuffle New Words</span>
              </button>
            </div>

            {currentWords.map((w, idx) => {
              const isLearned = learnedSet.has(w.id);
              const isMarkingThis =
                markLearnedMutation.isPending && markLearnedMutation.variables === w.id;

              return (
                <Card key={w.id || idx} className="p-6 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-[var(--text-primary)] font-heading">
                        {w.word}
                      </h3>
                      <span className="text-xs font-semibold text-[var(--accent-signal-text)] italic">
                        {w.partOfSpeech}
                      </span>
                    </div>
                    {user ? (
                      isLearned ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--semantic-success-soft)] text-[var(--semantic-success)] text-[11px] font-bold shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Learned
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={isMarkingThis}
                          onClick={() => markLearnedMutation.mutate(w.id)}
                          icon={<BookCheck className="w-3.5 h-3.5" />}
                        >
                          Mark Learned
                        </Button>
                      )
                    ) : (
                      <div className="w-10 h-10 rounded-[12px] neu-raised-sm flex items-center justify-center text-lg">
                        📖
                      </div>
                    )}
                  </div>

                  <p className="text-sm font-medium text-[var(--text-primary)] leading-relaxed">
                    <strong className="font-bold">Meaning:</strong> {w.meaning}
                  </p>

                  <p className="text-xs text-[var(--text-muted)] neu-well p-3.5 rounded-[12px] italic leading-relaxed">
                    &quot;{w.example}&quot;
                  </p>

                  {w.synonyms && w.synonyms.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] font-bold text-[var(--text-muted)]">
                        Synonyms:
                      </span>
                      {w.synonyms.map((syn) => (
                        <span
                          key={syn}
                          className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--accent-primary-soft)',
                            color: 'var(--accent-signal-text)',
                          }}
                        >
                          {syn}
                        </span>
                      ))}
                    </div>
                  )}

                  {w.antonyms && w.antonyms.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[var(--text-muted)]">
                        Antonyms:
                      </span>
                      {w.antonyms.map((ant) => (
                        <span
                          key={ant}
                          className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full neu-well text-[var(--text-muted)]"
                        >
                          {ant}
                        </span>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        {/* TAB 2: AI Writing Evaluator (Quiet Tactile Neumorphism AI Surface) */}
        {activeTab === 'writing' && (
          <div className="space-y-4">
            <Card className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="neu-section-bar-teal" />
                  <div>
                    <h3 className="text-base font-bold text-[var(--text-primary)] font-heading">
                      AI Writing Practice
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Write a paragraph integrating today&apos;s words:{' '}
                      <strong className="text-[var(--accent-primary-text)]">
                        {currentWords.map((w) => w.word).join(', ')}
                      </strong>
                    </p>
                  </div>
                </div>

                <span
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full"
                  style={{
                    backgroundColor: 'var(--accent-tertiary)',
                    color: 'var(--accent-tertiary-ink)',
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Gemini Coach</span>
                </span>
              </div>

              <textarea
                rows={5}
                placeholder="Write your paragraph here…"
                value={writingParagraph}
                onChange={(e) => setWritingParagraph(e.target.value)}
                className="w-full neu-input rounded-[14px] p-4 text-sm font-medium leading-relaxed"
              />

              {evaluating && (
                <div className="flex items-center gap-2.5 p-3 rounded-[12px] neu-well text-xs font-semibold text-[var(--text-muted)]">
                  <span
                    className="w-2 h-2 rounded-full animate-pulse"
                    style={{ backgroundColor: 'var(--accent-tertiary)' }}
                  />
                  <span>Thinking &amp; evaluating your paragraph against vocabulary usage…</span>
                </div>
              )}

              <Button
                size="lg"
                className="w-full"
                loading={evaluating}
                onClick={handleEvaluate}
                icon={<Sparkles className="w-4 h-4" />}
              >
                Evaluate with AI
              </Button>
            </Card>

            {evaluation && (
              <Card className="p-6 space-y-4 neu-fade-up">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-[10px] neu-raised-sm flex items-center justify-center shrink-0"
                    style={{ color: 'var(--accent-secondary)' }}
                  >
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h4 className="text-base font-bold text-[var(--text-primary)] font-heading">
                    Evaluation Feedback
                  </h4>
                </div>

                <div className="p-4 rounded-[14px] neu-well text-sm font-medium text-[var(--text-primary)] leading-[1.6]">
                  {evaluation.overallFeedback}
                </div>

                {evaluation.improvedParagraph && (
                  <div className="space-y-1.5">
                    <span className="micro-label">Suggested Polish</span>
                    <p
                      className="text-xs italic p-4 rounded-[14px] leading-[1.6] border border-[var(--border-hairline)]"
                      style={{
                        backgroundColor: 'var(--semantic-success-soft)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      &quot;{evaluation.improvedParagraph}&quot;
                    </p>
                  </div>
                )}
              </Card>
            )}
          </div>
        )}

        {/* TAB 3: Grammar Quiz */}
        {activeTab === 'grammar' && (
          <Card className="p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="micro-label tabular text-[var(--accent-primary-text)]">
                Question {grammarIndex + 1} of {grammarQuestions.length}
              </span>
              <span
                className="text-xs font-bold tabular px-3 py-1 rounded-full"
                style={{
                  backgroundColor: 'var(--semantic-success-soft)',
                  color: 'var(--semantic-success)',
                }}
              >
                Score: {quizScore}
              </span>
            </div>

            <h3 className="text-lg font-bold text-[var(--text-primary)] font-heading leading-relaxed">
              {currentQuestion?.question}
            </h3>

            {/* Options */}
            <div className="space-y-2.5">
              {(currentQuestion?.options ?? []).map((opt: string, idx: number) => {
                const isSelected = selectedOption === idx;
                const isCorrect = idx === currentQuestion.correctOptionIndex;
                return (
                  <button
                    key={opt}
                    onClick={() => handleSelectQuizOption(idx)}
                    style={
                      selectedOption !== null && isCorrect
                        ? {
                            backgroundColor: 'var(--semantic-success-soft)',
                            color: 'var(--semantic-success)',
                            borderColor: 'var(--semantic-success)',
                          }
                        : selectedOption !== null && isSelected
                          ? {
                              backgroundColor: 'var(--semantic-danger-soft)',
                              color: 'var(--semantic-danger)',
                              borderColor: 'var(--semantic-danger)',
                            }
                          : undefined
                    }
                    className={clsx(
                      'w-full text-left p-3.5 rounded-[12px] text-xs font-bold transition-all flex items-center justify-between border',
                      selectedOption === null
                        ? 'neu-raised-sm neu-lift text-[var(--text-primary)] border-transparent'
                        : isCorrect || isSelected
                          ? 'border'
                          : 'neu-well opacity-55 text-[var(--text-faint)] border-transparent'
                    )}
                  >
                    <span>{opt}</span>
                    {selectedOption !== null && isCorrect && (
                      <CheckCircle2 className="w-4 h-4 text-[var(--semantic-success)]" />
                    )}
                    {selectedOption !== null && isSelected && !isCorrect && (
                      <XCircle className="w-4 h-4 text-[var(--semantic-danger)]" />
                    )}
                  </button>
                );
              })}
            </div>

            {showExplanation && (
              <div className="p-4 rounded-[14px] neu-well text-xs text-[var(--text-muted)] space-y-2 leading-relaxed">
                <span className="font-bold text-[var(--accent-primary-text)]">Explanation:</span>
                <p className="text-[var(--text-primary)]">{currentQuestion?.explanation}</p>
                <div className="pt-1">
                  <Button size="sm" onClick={handleNextQuestion}>
                    Next Question →
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )}
      </div>
    </AppShell>
  );
}
