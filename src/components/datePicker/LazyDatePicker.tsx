import { lazy, Suspense, type ComponentProps } from "react";
import type ReactDatePicker from "react-datepicker";

const DatePicker = lazy(() => import("./DatePickerImpl"));

type LazyDatePickerProps = ComponentProps<typeof ReactDatePicker>;

/**
 * Mismo API que react-datepicker, pero la librería (~145 kB con date-fns) se descarga
 * cuando aparece el primer selector. Mientras tanto muestra un campo con el mismo estilo y el mismo
 * `id`. Para etiquetarlo usa `id` + `<label htmlFor>`: react-datepicker no reenvía aria-label al input.
 */
export default function LazyDatePicker(props: LazyDatePickerProps) {
  return (
    <Suspense
      fallback={
        <input className={props.className} placeholder={props.placeholderText} id={props.id} disabled readOnly />
      }
    >
      <DatePicker {...props} />
    </Suspense>
  );
}
