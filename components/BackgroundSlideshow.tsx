'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

export interface SlideshowFrame {
  src: string;
  alt: string;
}

interface BackgroundSlideshowProps {
  slides: SlideshowFrame[];
  intervalMs?: number;
  scrimClassName?: string;
  priorityFirst?: boolean;
  quality?: number;
  stickyViewport?: boolean;
}

export function BackgroundSlideshow({
  slides,
  intervalMs = 5000,
  scrimClassName = 'bg-slate-950/70',
  priorityFirst = false,
  quality = 80,
  stickyViewport = false,
}: BackgroundSlideshowProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);

  useEffect(() => {
    if (slides.length <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = setInterval(() => {
      setActiveIndex((current) => {
        setPrevIndex(current);
        return (current + 1) % slides.length;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [slides.length, intervalMs]);

  if (slides.length === 0) return null;

  const nextIndex = (activeIndex + 1) % slides.length;

  const framesContent = (
    <>
      {slides.map((slide, idx) => {
        const isActive = idx === activeIndex;
        const isPrev = idx === prevIndex;
        const isNext = idx === nextIndex;

        // Mount only active, previous (for crossfade), and next (for instant pre-decoding)
        if (!isActive && !isPrev && !isNext) {
          return null;
        }

        return (
          <div
            key={slide.src}
            className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
              isActive ? 'opacity-80 z-[1]' : 'opacity-0 z-0'
            }`}
          >
            <Image
              src={slide.src}
              alt={slide.alt}
              fill
              quality={quality}
              sizes="100vw"
              priority={priorityFirst && idx === 0}
              loading={priorityFirst && idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
              referrerPolicy="no-referrer"
              className="object-cover object-center scale-[1.02]"
            />
          </div>
        );
      })}
      <div className={`absolute inset-0 z-[2] ${scrimClassName}`} />
    </>
  );

  if (stickyViewport) {
    return (
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="sticky top-0 h-screen w-full overflow-hidden">
          {framesContent}
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {framesContent}
    </div>
  );
}
