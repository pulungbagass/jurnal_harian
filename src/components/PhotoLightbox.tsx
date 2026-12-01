'use client';

import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect } from 'react';
import type { EntryPhotoItem } from '@/types/journal';

export function PhotoLightbox({
  photos,
  activeIndex,
  onClose,
  onChangeIndex,
}: {
  photos: EntryPhotoItem[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}) {
  useEffect(() => {
    if (activeIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        onChangeIndex((activeIndex - 1 + photos.length) % photos.length);
      } else if (e.key === 'ArrowRight' && photos.length > 1) {
        onChangeIndex((activeIndex + 1) % photos.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, onChangeIndex, onClose, photos.length]);

  if (activeIndex === null || !photos[activeIndex]) return null;

  const activePhoto = photos[activeIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau foto jurnal"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup pratinjau foto"
        className="absolute top-4 right-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
      >
        <X className="h-5 w-5" />
      </button>

      {photos.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((activeIndex - 1 + photos.length) % photos.length);
            }}
            aria-label="Foto sebelumnya"
            className="absolute left-3 md:left-6 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((activeIndex + 1) % photos.length);
            }}
            aria-label="Foto berikutnya"
            className="absolute right-3 md:right-6 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}

      <div
        className="relative max-h-[88vh] max-w-5xl"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={activePhoto.blob_url}
          alt={`Lampiran foto jurnal ${activeIndex + 1}`}
          referrerPolicy="no-referrer"
          className="max-h-[85vh] w-auto max-w-full rounded-xl object-contain"
        />
        {photos.length > 1 && (
          <p className="mt-3 text-center text-xs font-mono tabular-nums text-white/75">
            {activeIndex + 1} / {photos.length}
          </p>
        )}
      </div>
    </div>
  );
}
