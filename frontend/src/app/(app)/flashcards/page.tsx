'use client';
import React, { useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useFlashcardStore } from '@/stores/flashcard-store';
import { emitCompanionEvent } from '@/stores/companion-store';
import { RotateCw, Plus, Zap } from 'lucide-react';
import confetti from 'canvas-confetti';

// Default starter flashcards
const DEFAULT_CARDS = [
  { id: 'c1', question: 'What is the SuperMemo SM-2 algorithm based on?', answer: 'Calculating optimal review intervals using Easiness Factor (EF), repetition count, and quality ratings (0-5).' },
  { id: 'c2', question: 'What is the ideal Pomodoro work-to-break ratio for deep work?', answer: 'Typically 25 minutes of high-intensity focus followed by a 5-minute break, or 50/10 for longer blocks.' },
  { id: 'c3', question: 'How does dual-accountability increase goal completion rates?', answer: 'Studies show sharing commitments with a peer and requiring proof elevates completion probabilities to over 90%.' },
  { id: 'c4', question: 'What is active recall?', answer: 'The cognitive technique of actively stimulating memory retrieval during the learning process rather than passive reading.' },
];

export default function FlashcardsPage() {
  const { reviewCardLocally } = useFlashcardStore();
  const [cards, setCards] = useState(DEFAULT_CARDS);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newQuestion, setNewQuestion] = useState('');
  const [newAnswer, setNewAnswer] = useState('');

  const currentCard = cards[currentIndex] || cards[0];

  const handleRating = (rating: number) => {
    if (currentCard) {
      reviewCardLocally(currentCard.id, rating);
    }
    setIsFlipped(false);
    if (currentIndex + 1 < cards.length) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setCurrentIndex(0);
      emitCompanionEvent('ToolFlashcardRevised');
      try {
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.6 },
        });
      } catch {}
    }
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim() || !newAnswer.trim()) return;

    setCards([
      ...cards,
      {
        id: `card_${Date.now()}`,
        question: newQuestion.trim(),
        answer: newAnswer.trim(),
      },
    ]);
    setNewQuestion('');
    setNewAnswer('');
    setNewModalOpen(false);
  };

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <HeaderTitleCard
            title="Spaced Repetition (SM-2)"
            subtitle="Review flashcards at mathematically optimized intervals"
          />
          <Button
            size="sm"
            onClick={() => setNewModalOpen(true)}
            icon={<Plus className="w-4 h-4" />}
          >
            Add Card
          </Button>
        </div>

        {/* Progress Counter */}
        <div className="flex items-center justify-between micro-label-canvas tabular px-1">
          <span>Card {currentIndex + 1} of {cards.length}</span>
          <span>Spaced Interval Engine</span>
        </div>

        {/* Flip Flashcard Stage */}
        <div
          onClick={() => setIsFlipped(!isFlipped)}
          className="relative overflow-hidden min-h-[300px] sm:min-h-[340px] rounded-[24px] neu-card neu-lift p-8 flex flex-col justify-between items-center text-center cursor-pointer select-none"
        >
          {/* Corner Watermark */}
          <div className="absolute -right-4 -bottom-4 pointer-events-none opacity-[0.07]">
            <Zap className="w-28 h-28 text-[var(--accent-secondary)]" />
          </div>
          <span
            className="text-[11px] font-bold uppercase tracking-[0.08em] px-3.5 py-1 rounded-full"
            style={{
              backgroundColor: isFlipped
                ? 'var(--accent-tertiary)'
                : 'var(--accent-primary-soft)',
              color: isFlipped
                ? 'var(--accent-tertiary-ink)'
                : 'var(--accent-signal-text)',
            }}
          >
            {isFlipped ? 'Answer (Click to Flip)' : 'Question (Click to Reveal)'}
          </span>

          <div className="my-auto max-w-md py-4">
            <h3 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] font-heading leading-relaxed">
              {isFlipped ? currentCard.answer : currentCard.question}
            </h3>
          </div>

          <p className="text-xs font-semibold text-[var(--text-faint)] flex items-center gap-1.5">
            <RotateCw className="w-3.5 h-3.5" />
            <span>Tap anywhere on card to flip</span>
          </p>
        </div>

        {/* SM-2 Quality Rating Buttons */}
        {isFlipped && (
          <div className="space-y-3 neu-fade-up">
            <p className="text-center micro-label-canvas">
              Rate Retrieval Ease (SM-2 Calculation)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                onClick={() => handleRating(1)}
                className="py-2.5 px-3 rounded-[12px] neu-raised-sm neu-lift text-xs font-bold tabular"
                style={{ color: 'var(--semantic-danger)' }}
              >
                Again (1)
              </button>
              <button
                onClick={() => handleRating(3)}
                className="py-2.5 px-3 rounded-[12px] neu-raised-sm neu-lift text-xs font-bold tabular"
                style={{ color: 'var(--semantic-warning)' }}
              >
                Hard (3)
              </button>
              <button
                onClick={() => handleRating(4)}
                className="py-2.5 px-3 rounded-[12px] neu-raised-sm neu-lift text-xs font-bold tabular"
                style={{ color: 'var(--accent-secondary)' }}
              >
                Good (4)
              </button>
              <button
                onClick={() => handleRating(5)}
                className="py-2.5 px-3 rounded-[12px] neu-raised-sm neu-lift text-xs font-bold tabular"
                style={{ color: 'var(--semantic-success)' }}
              >
                Easy (5)
              </button>
            </div>
          </div>
        )}

        {/* Add Flashcard Modal */}
        <Modal
          isOpen={newModalOpen}
          onClose={() => setNewModalOpen(false)}
          title="Create New Flashcard"
        >
          <form onSubmit={handleAddCard} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block micro-label">Front / Question</label>
              <textarea
                rows={3}
                placeholder="Enter prompt or question…"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                className="w-full neu-input rounded-[12px] p-3 text-sm"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="block micro-label">Back / Answer</label>
              <textarea
                rows={3}
                placeholder="Enter accurate explanation or answer…"
                value={newAnswer}
                onChange={(e) => setNewAnswer(e.target.value)}
                className="w-full neu-input rounded-[12px] p-3 text-sm"
                required
              />
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                inOverlay
                onClick={() => setNewModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Flashcard</Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
