import { useCallback, useId, useRef, useState } from "react";
import type { ReactNode } from "react";

export function Button({
  children,
  busy = false,
  variant = "plain",
  small = false,
  ...rest
}: {
  children: ReactNode;
  busy?: boolean;
  variant?: "plain" | "primary" | "danger" | "quiet";
  small?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = [
    "btn",
    variant === "primary" ? "btn-primary" : "",
    variant === "danger" ? "btn-danger" : "",
    variant === "quiet" ? "btn-quiet" : "",
    small ? "btn-small" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button type="button" {...rest} className={cls} aria-busy={busy || undefined}>
      {busy ? <span className="btn-busy-dot" /> : null}
      {children}
    </button>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  optional = false,
  narrow = false,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  narrow?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={narrow ? "field narrow" : "field"}>
      <label htmlFor={htmlFor}>
        {label}
        {optional ? <span className="optional"> (optional)</span> : null}
      </label>
      {children}
      {error ? (
        <p className="field-error" id={`${htmlFor}-error`} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="field-hint" id={`${htmlFor}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface ValidatedField {
  id: string;
  value: string;
  error: string | null;
  set: (next: string) => void;
  ref: React.RefObject<HTMLInputElement | null>;
  /** Spread onto the input: handles blur-first validation and error clearing. */
  inputProps: {
    id: string;
    value: string;
    ref: React.RefObject<HTMLInputElement | null>;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onBlur: () => void;
    onFocus: () => void;
    "aria-invalid": boolean | undefined;
    "aria-describedby": string;
  };
  /** Validate now, whatever the field's state. Used when a form is submitted. */
  check: () => string | null;
  reset: (next?: string) => void;
}

/**
 * Blur-first validation. A pristine field is never marked wrong while it is
 * being typed into, and an error clears the moment the field is touched again.
 */
export function useValidatedField(
  initial: string,
  validate: (value: string) => string | null,
): ValidatedField {
  const id = useId();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const touched = useRef(false);
  const ref = useRef<HTMLInputElement | null>(null);

  const check = useCallback(() => {
    touched.current = true;
    const next = validate(value);
    setError(next);
    return next;
  }, [validate, value]);

  const set = useCallback((next: string) => {
    setValue(next);
    setError(null);
  }, []);

  return {
    id,
    value,
    error,
    set,
    ref,
    check,
    reset: (next = initial) => {
      setValue(next);
      setError(null);
      touched.current = false;
    },
    inputProps: {
      id,
      value,
      ref,
      onChange: (e) => set(e.target.value),
      onBlur: () => {
        touched.current = true;
        setError(validate(value));
      },
      onFocus: () => setError(null),
      "aria-invalid": error ? true : undefined,
      "aria-describedby": error ? `${id}-error` : `${id}-hint`,
    },
  };
}
