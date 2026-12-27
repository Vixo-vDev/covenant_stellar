/** Hand-drawn marks. Stroked, 16px, currentColor; no icon package. */

interface IconProps {
  size?: number;
}

function frame(size: number) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
  };
}

export function CheckMark({ size = 14 }: IconProps) {
  return (
    <svg {...frame(size)} className="verdict-mark">
      <path d="M2.5 8.5 6 12l7.5-8" />
    </svg>
  );
}

export function BarMark({ size = 14 }: IconProps) {
  return (
    <svg {...frame(size)} className="verdict-mark">
      <circle cx="8" cy="8" r="6" />
      <path d="M4.2 11.8 11.8 4.2" />
    </svg>
  );
}

export function CloseMark({ size = 16 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
    </svg>
  );
}

export function OutwardMark({ size = 12 }: IconProps) {
  return (
    <svg {...frame(size)} style={{ transform: "translateY(1px)" }}>
      <path d="M6 3h7v7" />
      <path d="M13 3 6.5 9.5" />
      <path d="M10 13H3V6" />
    </svg>
  );
}

export function ClockMark({ size = 14 }: IconProps) {
  return (
    <svg {...frame(size)} className="verdict-mark">
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.5V8l2.5 1.5" />
    </svg>
  );
}
