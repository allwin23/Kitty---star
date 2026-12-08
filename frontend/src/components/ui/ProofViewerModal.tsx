'use client';
import React from 'react';
import { Modal } from './Modal';

interface ProofViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string | null;
  caption?: string | null;
}

export function ProofViewerModal({ isOpen, onClose, imageUrl, caption }: ProofViewerModalProps) {
  if (!imageUrl) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Submitted Evidence Proof" maxWidth="lg">
      <div className="space-y-4 text-center">
        <div className="relative rounded-[16px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--surface-well)] flex items-center justify-center min-h-[260px] max-h-[500px]">
          <img
            src={imageUrl}
            alt="Study Proof"
            className="w-full h-auto max-h-[480px] object-contain rounded-[14px]"
          />
        </div>
        {caption && (
          <p className="text-sm font-medium text-[var(--text-muted)] bg-[var(--surface-well)] p-3.5 rounded-[12px] border border-[var(--border-hairline)]">
            {caption}
          </p>
        )}
      </div>
    </Modal>
  );
}
