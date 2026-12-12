import { lazy, Suspense, type ComponentProps } from "react";
import type ReactDatePicker from "react-datepicker";

const DatePicker = lazy(() => import("./DatePickerImpl"));

type LazyDatePickerProps = ComponentProps<typeof ReactDatePicker>;

/**
 * Mismo API que react-datepicker, pero la librería (~145 kB con date-fns) se descarga
 * cuando aparece el primer selector. Mientras tanto muestra un campo con el mismo estilo.
 */
export default function LazyDatePicker(props: LazyDatePickerProps) {
  // JSX acepta aria-* aunque DatePickerProps no lo declare; lo leemos para el campo provisional.
  const ariaLabel = (props as { "aria-label"?: string })["aria-label"];
  return (
    <Suspense
      fallback={
        <input
          className={props.className}
          placeholder={props.placeholderText}
          aria-label={ariaLabel}
          disabled
          readOnly
        />
      }
    >
      <DatePicker {...props} />
    </Suspense>
  );
}
