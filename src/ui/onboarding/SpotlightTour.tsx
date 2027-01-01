import { ArrowLeft, ArrowRight, Check, Compass, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WORKBENCH_TOUR_STEPS, type TourStep } from '../../content/tourSteps';

interface SpotlightTourProps {
  steps?: TourStep[];
  tourLabel?: string;
  onClose: () => void;
  onFinish?: () => void;
}

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const CARD_WIDTH = 340;
const DEFAULT_CARD_HEIGHT = 310;
const MARGIN = 16;
const BOTTOM_SAFE_MARGIN = 28;

function computeTooltipPosition(
  rect: HighlightRect | null,
  preferred: TourStep['preferredPlacement'],
  cardWidth: number,
  cardHeight: number
): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxTop = Math.max(MARGIN, vh - cardHeight - BOTTOM_SAFE_MARGIN);

  if (!rect) {
    return {
      top: Math.max(MARGIN, Math.min(maxTop, Math.round((vh - cardHeight) / 2))),
      left: Math.max(MARGIN, Math.round((vw - cardWidth) / 2)),
    };
  }

  let top = rect.top;
  let left = rect.left;

  const fitsRight = rect.left + rect.width + MARGIN + cardWidth <= vw - MARGIN;
  const fitsLeft = rect.left - MARGIN - cardWidth >= MARGIN;
  const fitsBottom = rect.top + rect.height + MARGIN + cardHeight <= vh - BOTTOM_SAFE_MARGIN;
  const fitsTop = rect.top - MARGIN - cardHeight >= MARGIN;

  const tryPlace = (side: TourStep['preferredPlacement']): boolean => {
    if (side === 'right' && fitsRight) {
      left = rect.left + rect.width + MARGIN;
      top = rect.top + Math.min(24, Math.max(0, (rect.height - cardHeight) / 2));
      return true;
    }
    if (side === 'left' && fitsLeft) {
      left = rect.left - cardWidth - MARGIN;
      top = rect.top + Math.min(24, Math.max(0, (rect.height - cardHeight) / 2));
      return true;
    }
    if (side === 'bottom' && fitsBottom) {
      left = rect.left + rect.width / 2 - cardWidth / 2;
      top = rect.top + rect.height + MARGIN;
      return true;
    }
    if (side === 'top' && fitsTop) {
      left = rect.left + rect.width / 2 - cardWidth / 2;
      top = rect.top - cardHeight - MARGIN;
      return true;
    }
    return false;
  };

  const order: TourStep['preferredPlacement'][] = [
    preferred,
    'right',
    'left',
    'top',
    'bottom',
  ];
  let placed = false;
  for (const side of order) {
    if (tryPlace(side)) {
      placed = true;
      break;
    }
  }

  if (!placed) {
    left = (vw - cardWidth) / 2;
    top = maxTop;
  }

  left = Math.max(MARGIN, Math.min(vw - cardWidth - MARGIN, Math.round(left)));
  top = Math.max(MARGIN, Math.min(maxTop, Math.round(top)));
  return { top, left };
}

export function SpotlightTour({
  steps = WORKBENCH_TOUR_STEPS,
  tourLabel = 'Tour',
  onClose,
  onFinish,
}: SpotlightTourProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<HighlightRect | null>(null);
  const [cardSize, setCardSize] = useState<{ width: number; height: number }>({
    width: CARD_WIDTH,
    height: DEFAULT_CARD_HEIGHT,
  });
  const cardRef = useRef<HTMLDivElement | null>(null);

  const step = steps[stepIdx] ?? steps[0];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === steps.length - 1;

  const measureTarget = useCallback(() => {
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.anchor}"]`);
    if (!el) {
      setRect(null);
    } else {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) {
        setRect(null);
      } else {
        const pad = 4;
        setRect({
          top: Math.max(2, r.top - pad),
          left: Math.max(2, r.left - pad),
          width: Math.min(window.innerWidth - 4, r.width + pad * 2),
          height: Math.min(window.innerHeight - 4, r.height + pad * 2),
        });
      }
    }

    if (cardRef.current) {
      const cr = cardRef.current.getBoundingClientRect();
      if (cr.width > 0 && cr.height > 0) {
        setCardSize((prev) =>
          Math.abs(prev.width - cr.width) > 1 || Math.abs(prev.height - cr.height) > 1
            ? { width: Math.ceil(cr.width), height: Math.ceil(cr.height) }
            : prev
        );
      }
    }
  }, [step.anchor]);

  useLayoutEffect(() => {
    measureTarget();
    const onResize = () => measureTarget();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [measureTarget, stepIdx]);

  const handleNext = useCallback(() => {
    if (isLast) {
      onFinish?.();
      onClose();
    } else {
      setStepIdx((i) => Math.min(steps.length - 1, i + 1));
    }
  }, [isLast, onClose, onFinish, steps.length]);

  const handlePrev = useCallback(() => {
    setStepIdx((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') handleNext();
      else if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleNext, handlePrev, onClose]);

  const cardPos = computeTooltipPosition(
    rect,
    step.preferredPlacement,
    cardSize.width,
    cardSize.height
  );

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label={`Interactive Workbench ${tourLabel}`}
    >
      {!rect && (
        <div
          className="fixed inset-0 backdrop-blur-[1px]"
          style={{ backgroundColor: 'var(--spotlight-shadow)' }}
          onClick={onClose}
        />
      )}

      {rect && (
        <>
          <div
            className="fixed inset-0"
            onClick={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
          />
          <div
            className="pointer-events-none fixed rounded-xl border-2 border-sky-500 transition-all duration-200"
            style={{
              top: rect.top,
              left: rect.left,
              width: rect.width,
              height: rect.height,
              boxShadow:
                '0 0 0 9999px var(--spotlight-shadow), 0 0 20px rgba(37, 99, 235, 0.35)',
            }}
          />
        </>
      )}

      <div
        ref={cardRef}
        className="fixed z-10 flex max-h-[calc(100vh-32px)] w-[340px] max-w-[calc(100vw-28px)] flex-col overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-2xl"
        style={{ top: cardPos.top, left: cardPos.left }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-sky-400">
            <Compass className="h-3.5 w-3.5" />
            <span>
              {tourLabel} · {stepIdx + 1}/{steps.length} · {step.subtitle}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Skip tour"
            className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-1.5 text-sm font-bold text-slate-100">{step.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{step.body}</p>

        <div className="mt-2.5 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2 text-[11px] text-emerald-300">
          <strong>Tip:</strong> {step.tip}
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-800 pt-2.5">
          <div className="flex items-center gap-1">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-label={`Go to tour step ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIdx
                    ? 'w-5 bg-sky-500'
                    : 'w-2 bg-slate-700 hover:bg-slate-500'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={handlePrev}
                className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <ArrowLeft className="h-3 w-3" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="btn-on-solid flex items-center gap-1 rounded-md bg-sky-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-sky-500"
            >
              {isLast ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Finish
                </>
              ) : (
                <>
                  Next
                  <ArrowRight className="h-3 w-3" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
