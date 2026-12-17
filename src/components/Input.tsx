import React from "react";

interface InputProps {
  name: string;
  id?: string;
  type?: string;
  placeholder?: string;
  value: string | number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  className?: string;
  ref?: React.Ref<HTMLInputElement>;
  required?: boolean;
  disabled?: boolean;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  maxLength?: number;
  /** id del texto que explica el campo. */
  describedBy?: string;
}

const Input: React.FC<InputProps> = ({
  name,
  id,
  type = "text",
  placeholder,
  value,
  onChange,
  onKeyDown,
  onBlur,
  className,
  ref,
  required,
  disabled,
  min,
  max,
  step,
  inputMode,
  autoComplete,
  maxLength,
  describedBy,
}) => {
  return (
    <input
      name={name}
      id={id}
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      className={`w-full min-h-11 p-2.5 bg-[var(--surface-0)] border border-[var(--border-1)] rounded-lg text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] ${className || ""}`}
      ref={ref}
      required={required}
      disabled={disabled}
      min={min}
      max={max}
      maxLength={maxLength}
      step={step}
      inputMode={inputMode}
      autoComplete={autoComplete}
      aria-describedby={describedBy}
      // Con id, el nombre accesible lo da su <label htmlFor>; sin id, el placeholder o el name.
      aria-label={id ? undefined : placeholder || name}
    />
  );
};

export default React.memo(Input);
