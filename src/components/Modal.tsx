import React from "react";
import { useEscapeKey } from "../hooks/useEscapeKey";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** id del título que nombra el diálogo. */
  labelledBy?: string;
}

const Modal: React.FC<ModalProps> = ({ isOpen, onClose, children, labelledBy }) => {
  useEscapeKey(onClose, isOpen);
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-[#2525258a] flex items-center justify-center z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
    >
      <div className="bg-[#252525] border-2 border-[#4A4A4A] p-4 rounded-md max-w-md w-full">
        <button
          type="button"
          onClick={onClose}
          className="float-right text-[#D1D1D1] hover:text-[#EF5350] text-lg font-bold"
          aria-label="Cerrar modal"
        >
          ×
        </button>
        {children}
      </div>
    </div>
  );
};

export default React.memo(Modal);
