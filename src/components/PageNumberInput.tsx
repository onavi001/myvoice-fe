import { useState } from "react";
import Input from "./Input";

type Props = {
  id: string;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
};

/**
 * Campo "Ir a la página". Guarda el texto mientras se escribe para poder borrarlo y escribir otro número; cambia de
 * página en cuanto el número es válido y, al salir del campo, vuelve a mostrar la página actual.
 */
export default function PageNumberInput({ id, currentPage, totalPages, onPageChange, className }: Props) {
  const [draft, setDraft] = useState(String(currentPage));
  const [shownPage, setShownPage] = useState(currentPage);
  if (shownPage !== currentPage) {
    // La página cambió desde fuera (flechas, filtros): el campo la refleja.
    setShownPage(currentPage);
    setDraft(String(currentPage));
  }

  return (
    <Input
      name="page"
      id={id}
      type="number"
      inputMode="numeric"
      min={1}
      max={totalPages}
      value={draft}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        // Vacío da 0 y queda fuera de rango: se puede borrar sin cambiar de página.
        const page = Number(raw);
        if (Number.isInteger(page) && page >= 1 && page <= totalPages && page !== currentPage) {
          onPageChange(page);
        }
      }}
      onBlur={() => setDraft(String(currentPage))}
      className={className}
    />
  );
}
