import { motion } from "framer-motion";

interface Props {
  days: Array<{ _id: string; dayName: string; isOpen: boolean; exercises: unknown[] }>;
  onToggleDay: (dayIndex: number) => void;
}

/** Pastillas con los días de la rutina para abrir/cerrar cada uno (crear y editar rutina). */
export default function RoutineDayChips({ days, onToggleDay }: Props) {
  return (
    <motion.div
      className="flex flex-wrap gap-2 mb-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {days.map((day, index) => (
        <motion.div
          key={day._id}
          className={`text-sm font-semibold px-3 py-2 rounded-full cursor-pointer transition-all duration-200 border ${
            day.isOpen
              ? "bg-[#34C759] text-black border-[#34C759]"
              : "bg-[#4A4A4A] text-[#E0E0E0] border-[#5A5A5A] hover:ring-2 hover:ring-[#34C759]"
          }`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleDay(index);
          }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          {day.dayName || `Día ${index + 1}`} ({day.exercises.length} ej.)
        </motion.div>
      ))}
    </motion.div>
  );
}
