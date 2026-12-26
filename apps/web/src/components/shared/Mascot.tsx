import React, { useRef, useEffect, useState, useCallback } from 'react';

interface MascotProps {
  size?: number;
  className?: string;
  animate?: boolean;
}

/* ── Mouse-tracking tilt logo (logo.png) ────────────────────── */
export const LyraLogo: React.FC<{ size?: number; className?: string; animate?: boolean }> = ({
  size = 40,
  className,
  animate = true,
}) => {
  const ref = useRef<HTMLImageElement>(null);
  const rafRef = useRef<number>(0);
  const [hovered, setHovered] = useState(false);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  const tick = useCallback(() => {
    currentRef.current.x = lerp(currentRef.current.x, targetRef.current.x, 0.12);
    currentRef.current.y = lerp(currentRef.current.y, targetRef.current.y, 0.12);
    if (ref.current) {
      const { x, y } = currentRef.current;
      ref.current.style.transform =
        `perspective(220px) rotateX(${-y}deg) rotateY(${x}deg) scale(1.08)`;
    }
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const onMove = useCallback((e: MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    targetRef.current.x = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 14;
    targetRef.current.y = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * 14;
  }, []);

  const onEnter = useCallback(() => {
    setHovered(true);
    window.addEventListener('mousemove', onMove);
    rafRef.current = requestAnimationFrame(tick);
  }, [onMove, tick]);

  const onLeave = useCallback(() => {
    window.removeEventListener('mousemove', onMove);
    cancelAnimationFrame(rafRef.current);
    targetRef.current = { x: 0, y: 0 };

    const returnToRest = () => {
      currentRef.current.x = lerp(currentRef.current.x, 0, 0.1);
      currentRef.current.y = lerp(currentRef.current.y, 0, 0.1);
      if (ref.current) {
        ref.current.style.transform =
          `perspective(220px) rotateX(${-currentRef.current.y}deg) rotateY(${currentRef.current.x}deg) scale(1)`;
      }
      if (Math.abs(currentRef.current.x) + Math.abs(currentRef.current.y) > 0.05) {
        rafRef.current = requestAnimationFrame(returnToRest);
      } else {
        if (ref.current) ref.current.style.transform = '';
        setHovered(false);
      }
    };
    rafRef.current = requestAnimationFrame(returnToRest);
  }, [onMove]);

  useEffect(() => () => {
    window.removeEventListener('mousemove', onMove);
    cancelAnimationFrame(rafRef.current);
  }, [onMove]);

  return (
    <img
      ref={ref}
      src="/logo.png"
      alt="Lyra"
      width={size}
      height={size}
      className={className}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      style={{
        borderRadius: '22%',
        display: 'block',
        cursor: 'default',
        willChange: 'transform',
        animation: animate && !hovered ? 'lyra-breathe 3.5s ease-in-out infinite' : 'none',
      }}
    />
  );
};

/* ── Eye-tracking SVG mascot ────────────────────────────────────
   The pupils shift up to 2.5 px toward the cursor, clamped inside
   each eye circle. Used wherever the mascot appears in the UI.
 ─────────────────────────────────────────────────────────────── */

// Eye centres in the 100×100 viewBox
const LEFT_EYE  = { cx: 40, cy: 50, r: 7 };
const RIGHT_EYE = { cx: 60, cy: 50, r: 7 };
const MAX_SHIFT = 2.5; // px inside viewBox

function clampedPupil(
  eye: { cx: number; cy: number; r: number },
  mouse: { nx: number; ny: number }, // normalised –1…1 from centre of SVG
): { x: number; y: number } {
  const dx = mouse.nx * MAX_SHIFT;
  const dy = mouse.ny * MAX_SHIFT;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const clamp = Math.min(1, (eye.r - 2.5) / dist || 1);
  return { x: eye.cx + dx * clamp, y: eye.cy + dy * clamp };
}

interface EyeTrackingMascotProps {
  size?: number;
  className?: string;
  bg: string;
  mouth: React.ReactNode;
  extras?: React.ReactNode;
  animate?: boolean;
}

const EyeTrackingMascot: React.FC<EyeTrackingMascotProps> = ({
  size = 40, className, bg, mouth, extras, animate,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const rafRef = useRef<number>(0);
  const targetRef = useRef({ nx: 0, ny: 0 });
  const currentRef = useRef({ nx: 0, ny: 0 });
  const [pupils, setPupils] = useState({
    l: { x: LEFT_EYE.cx,  y: LEFT_EYE.cy  - 3 },
    r: { x: RIGHT_EYE.cx, y: RIGHT_EYE.cy - 3 },
  });

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  const tick = useCallback(() => {
    currentRef.current.nx = lerp(currentRef.current.nx, targetRef.current.nx, 0.1);
    currentRef.current.ny = lerp(currentRef.current.ny, targetRef.current.ny, 0.1);
    const { nx, ny } = currentRef.current;
    setPupils({
      l: clampedPupil(LEFT_EYE,  { nx, ny }),
      r: clampedPupil(RIGHT_EYE, { nx, ny }),
    });
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const onMove = useCallback((e: MouseEvent) => {
    const el = svgRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    targetRef.current.nx = (e.clientX - (r.left + r.width  / 2)) / (r.width  / 2);
    targetRef.current.ny = (e.clientY - (r.top  + r.height / 2)) / (r.height / 2);
  }, []);

  useEffect(() => {
    window.addEventListener('mousemove', onMove, { passive: true });
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('mousemove', onMove);
      cancelAnimationFrame(rafRef.current);
    };
  }, [onMove, tick]);

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      style={animate ? { animation: 'lyra-breathe 3.5s ease-in-out infinite' } : undefined}
    >
      <rect width="100" height="100" rx="22" fill={bg} />
      {/* Face */}
      <ellipse cx="50" cy="55" rx="28" ry="30" fill="white" />

      {/* Left eye */}
      <circle cx={LEFT_EYE.cx} cy={LEFT_EYE.cy} r={LEFT_EYE.r} fill="#1d1d1f" />
      <circle cx={pupils.l.x} cy={pupils.l.y} r="2.5" fill="white" />
      <circle cx={pupils.l.x + 0.5} cy={pupils.l.y + 1} r="1" fill="white" opacity="0.5" />

      {/* Right eye */}
      <circle cx={RIGHT_EYE.cx} cy={RIGHT_EYE.cy} r={RIGHT_EYE.r} fill="#1d1d1f" />
      <circle cx={pupils.r.x} cy={pupils.r.y} r="2.5" fill="white" />
      <circle cx={pupils.r.x + 0.5} cy={pupils.r.y + 1} r="1" fill="white" opacity="0.5" />

      {mouth}
      {extras}
    </svg>
  );
};

/* ── Public mascot variants ─────────────────────────────────── */

export const MascotNeutral: React.FC<MascotProps> = ({ size = 40, className, animate }) => (
  <EyeTrackingMascot size={size} className={className} animate={animate} bg="#e8e8ed"
    mouth={<path d="M 43 63 Q 50 67 57 63" stroke="#1d1d1f" strokeWidth="2" fill="none" strokeLinecap="round" />}
  />
);

export const MascotHappy: React.FC<MascotProps> = ({ size = 40, className, animate }) => (
  <EyeTrackingMascot size={size} className={className} animate={animate} bg="#34c759"
    mouth={<path d="M 40 62 Q 50 72 60 62" stroke="#1d1d1f" strokeWidth="2.5" fill="none" strokeLinecap="round" />}
  />
);

export const MascotThinking: React.FC<MascotProps> = ({ size = 40, className }) => (
  <EyeTrackingMascot size={size} className={className} bg="#007aff"
    mouth={<circle cx="50" cy="64" r="2" fill="#1d1d1f" />}
    extras={<>
      <circle cx="38" cy="78" r="3" fill="white" opacity="0.8">
        <animate attributeName="opacity" values="0.8;0.2;0.8" dur="1.2s" begin="0s" repeatCount="indefinite" />
      </circle>
      <circle cx="50" cy="78" r="3" fill="white" opacity="0.8">
        <animate attributeName="opacity" values="0.8;0.2;0.8" dur="1.2s" begin="0.4s" repeatCount="indefinite" />
      </circle>
      <circle cx="62" cy="78" r="3" fill="white" opacity="0.8">
        <animate attributeName="opacity" values="0.8;0.2;0.8" dur="1.2s" begin="0.8s" repeatCount="indefinite" />
      </circle>
    </>}
  />
);

export const MascotLoading: React.FC<MascotProps> = ({ size = 40, className }) => (
  <EyeTrackingMascot size={size} className={className} bg="#007aff"
    mouth={<path d="M 43 62 Q 50 68 57 62" stroke="#1d1d1f" strokeWidth="2" fill="none" strokeLinecap="round" />}
    extras={
      <circle cx="50" cy="50" r="45" fill="none" stroke="white" strokeWidth="4"
        strokeDasharray="70 212" opacity="0.45">
        <animateTransform attributeName="transform" type="rotate"
          from="0 50 50" to="360 50 50" dur="1s" repeatCount="indefinite" />
      </circle>
    }
  />
);

export const MascotError: React.FC<MascotProps> = ({ size = 40, className }) => (
  <EyeTrackingMascot size={size} className={className} bg="#ff9500"
    mouth={<path d="M 43 68 Q 50 62 57 68" stroke="#1d1d1f" strokeWidth="2" fill="none" strokeLinecap="round" />}
    extras={<>
      <path d="M 35 42 Q 40 39 44 42" stroke="#1d1d1f" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M 56 42 Q 60 39 65 42" stroke="#1d1d1f" strokeWidth="2" fill="none" strokeLinecap="round" />
    </>}
  />
);
