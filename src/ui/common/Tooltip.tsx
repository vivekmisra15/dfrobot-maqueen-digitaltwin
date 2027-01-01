import { type ReactNode, useEffect, useRef, useState } from 'react';

interface TooltipProps {
  label: string;
  placement?: 'bottom' | 'top';
  disabled?: boolean;
  children: ReactNode;
}

/**
 * Lightweight, theme-aware hover/focus tooltip clamped strictly inside the viewport.
 */
export function Tooltip({
  label,
  placement = 'bottom',
  disabled = false,
  children,
}: TooltipProps) {
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; place: 'bottom' | 'top' } | null>(
    null
  );

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  useEffect(() => {
    if (disabled) {
      clearTimer();
      setCoords(null);
    }
  }, [disabled]);

  useEffect(() => {
    if (!coords) return;
    const dismiss = () => {
      clearTimer();
      setCoords(null);
    };
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('keydown', dismiss);
    return () => {
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('keydown', dismiss);
    };
  }, [coords]);

  const show = () => {
    if (disabled) return;
    clearTimer();
    timerRef.current = setTimeout(() => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const estW = Math.min(260, Math.max(120, label.length * 6.3 + 22));
      const estH = 34;

      let actualPlace = placement;
      if (placement === 'bottom' && r.bottom + 8 + estH > vh) actualPlace = 'top';
      if (placement === 'top' && r.top - 8 - estH < 0) actualPlace = 'bottom';

      const centerX = r.left + r.width / 2;
      const left = Math.max(10, Math.min(vw - estW - 10, Math.round(centerX - estW / 2)));
      const top =
        actualPlace === 'bottom' ? Math.round(r.bottom + 7) : Math.round(r.top - 7);

      setCoords({ top, left, place: actualPlace });
    }, 220);
  };

  const hide = () => {
    clearTimer();
    setCoords(null);
  };

  return (
    <span
      ref={triggerRef}
      className="inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onMouseDown={hide}
      onClick={hide}
    >
      {children}
      {coords && (
        <span
          role="tooltip"
          className="sim-tooltip-bubble pointer-events-none fixed z-[70] max-w-[260px] rounded-md px-2.5 py-1.5 text-[11px] font-medium leading-snug shadow-lg"
          style={{
            left: coords.left,
            top: coords.top,
            transform: coords.place === 'top' ? 'translateY(-100%)' : undefined,
          }}
        >
          {label}
        </span>
      )}
    </span>
  );
}
