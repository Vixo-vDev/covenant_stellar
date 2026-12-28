/**
 * The Covenant mark: a C drawn as an outline, so the letter is also a boundary
 * with an inside and an outside. Geometry, not artwork — it is the same shape
 * at 16px and at 400px.
 */

/** Ring segment from -40° to +40° left open; outer radius 20, inner 11. */
const PATH =
  "M39.32 11.14 A20 20 0 1 0 39.32 36.86 L32.43 31.07 A11 11 0 1 1 32.43 16.93 Z";

export function LogoMark({ size = 28, title }: { size?: number; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path
        d={PATH}
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <>
      <LogoMark size={size} />
      <span>Covenant</span>
    </>
  );
}

/** The same mark as a data URI, for the favicon. */
export const LOGO_FAVICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="#0b0b10"/><path d="${PATH}" fill="none" stroke="#a497ff" stroke-width="3.4" stroke-linejoin="round"/></svg>`,
  );
