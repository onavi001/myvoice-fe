import { useEffect, useRef } from "react";

interface ToastProps {
  message: string;
  type: "success" | "error";
  onClose: () => void;
}

const Toast: React.FC<ToastProps> = ({ message, type, onClose }) => {
  // Las pantallas suelen pasar `() => setToast(null)` nuevo en cada render: si el temporizador
  // dependiera de onClose, se reiniciaría con cada repintado y el aviso no se cerraría.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const timer = setTimeout(() => onCloseRef.current(), 3000);
    return () => clearTimeout(timer);
  }, [message, type]);

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] sm:bottom-4 right-4 z-[70] p-2 rounded-md text-white ${type === "success" ? "bg-[#34C759]" : "bg-[#EF5350]"}`}
    >
      {message}
      <button type="button" onClick={onClose} className="ml-2" aria-label="Cerrar aviso">
        <span aria-hidden>×</span>
      </button>
    </div>
  );
};

export default Toast;
