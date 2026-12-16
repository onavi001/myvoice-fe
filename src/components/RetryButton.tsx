type RetryButtonProps = {
  onClick: () => void;
  /** Mientras se reintenta, el botón se desactiva y lo dice. */
  retrying?: boolean;
  "aria-label"?: string;
};

/** Botón "Reintentar" de los avisos de carga fallida. */
export default function RetryButton({ onClick, retrying = false, "aria-label": ariaLabel }: RetryButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={retrying}
      aria-label={ariaLabel}
      className="min-h-10 px-4 rounded-lg border border-[#3A3A3A] text-sm text-[#E0E0E0] disabled:opacity-60 touch-manipulation"
    >
      {retrying ? "Reintentando…" : "Reintentar"}
    </button>
  );
}
