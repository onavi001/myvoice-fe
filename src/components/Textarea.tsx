import React from "react";

interface TextareaProps {
  name: string;
  id?: string;
  placeholder?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  className?: string;
  disabled?: boolean;
  maxLength?: number;
  /** id del texto que explica el campo. */
  describedBy?: string;
}

const Textarea: React.FC<TextareaProps> = ({
  name,
  id,
  placeholder,
  value,
  onChange,
  className,
  disabled,
  maxLength,
  describedBy,
}) => {
  return (
    <textarea
      name={name}
      id={id}
      placeholder={placeholder}
      value={value}
      disabled={disabled}
      maxLength={maxLength}
      onChange={onChange}
      className={`w-full p-2 bg-[#1A1A1A] border border-[#4A4A4A] rounded text-white text-xs placeholder-[#B0B0B0] focus:outline-none focus:ring-1 focus:ring-[#34C759] ${className}`}
      // Con id, el nombre accesible lo da su <label htmlFor>; sin id, el placeholder o el name.
      aria-label={id ? undefined : placeholder || name}
      role="textbox"
      aria-describedby={describedBy}
    />
  );
};

export default React.memo(Textarea);
