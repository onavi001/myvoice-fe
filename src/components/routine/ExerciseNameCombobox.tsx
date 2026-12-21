import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useSelector } from "react-redux";
import { selectExerciseHistory } from "../../store/selectors";
import {
  findExactExercise,
  normalizeExerciseName,
  searchExercises,
  type ExerciseSuggestion,
} from "../../utils/exerciseSuggestions";

const repsLabel = (suggestion: ExerciseSuggestion) =>
  suggestion.repsUnit === "seconds" ? `${suggestion.reps} s` : String(suggestion.reps);

const detailLabel = (suggestion: ExerciseSuggestion) =>
  `${suggestion.sets} × ${repsLabel(suggestion)} · descanso ${suggestion.rest} s` +
  (suggestion.muscleGroup.length > 0 ? ` · ${suggestion.muscleGroup.join(", ")}` : "");

type Props = {
  id: string;
  name: string;
  value: string;
  maxLength: number;
  placeholder: string;
  className: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  /** El usuario eligió una sugerencia de la lista. */
  onPick: (suggestion: ExerciseSuggestion) => void;
  /** Salió del campo con el nombre completo de un ejercicio conocido, sin elegirlo de la lista. */
  onExactMatch: (suggestion: ExerciseSuggestion) => void;
};

/** Campo de nombre de ejercicio que sugiere ejercicios conocidos y los del propio usuario. */
export default function ExerciseNameCombobox({
  id,
  name,
  value,
  maxLength,
  placeholder,
  className,
  disabled = false,
  onChange,
  onPick,
  onExactMatch,
}: Props) {
  const history = useSelector(selectExerciseHistory);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listboxId = useId();
  /** Nombre al entrar en el campo: si no cambió, salir no autocompleta (al editar no se tocan ejercicios guardados). */
  const valueOnFocus = useRef(value);

  const suggestions = useMemo(() => {
    const found = searchExercises(value, history);
    // Si lo escrito ya es exactamente la única sugerencia, la lista no aporta nada.
    const onlyExact = found.length === 1 && normalizeExerciseName(found[0].name) === normalizeExerciseName(value);
    return onlyExact ? [] : found;
  }, [value, history]);

  const showList = open && !disabled && suggestions.length > 0;
  const optionId = (index: number) => `${listboxId}-option-${index}`;

  const pick = (suggestion: ExerciseSuggestion) => {
    onPick(suggestion);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (suggestions.length ? (index + 1) % suggestions.length : -1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (suggestions.length ? (index - 1 + suggestions.length) % suggestions.length : -1));
    } else if (event.key === "Enter" && showList && activeIndex >= 0) {
      // Dentro del formulario, Enter enviaría la rutina: aquí elige la sugerencia marcada.
      event.preventDefault();
      pick(suggestions[activeIndex]);
    } else if (event.key === "Escape" && showList) {
      event.stopPropagation();
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listboxId}
        aria-activedescendant={showList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        autoComplete="off"
        maxLength={maxLength}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onFocus={() => {
          valueOnFocus.current = value;
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
          setActiveIndex(-1);
          if (value === valueOnFocus.current) return;
          const exact = findExactExercise(value, history);
          if (exact) onExactMatch(exact);
        }}
        onKeyDown={handleKeyDown}
        className={className}
      />
      <ul
        id={listboxId}
        role="listbox"
        aria-label="Sugerencias de ejercicios"
        hidden={!showList}
        className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-[#4A4A4A] bg-[#1F1F1F] shadow-xl"
      >
        {showList &&
          suggestions.map((suggestion, index) => (
            <li
              key={suggestion.name}
              id={optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              aria-label={`${suggestion.name}: ${detailLabel(suggestion)}${
                suggestion.source === "history" ? " (ya lo usas)" : ""
              }`}
              // mousedown: elegir antes de que el campo pierda el foco y se cierre la lista.
              onMouseDown={(event) => {
                event.preventDefault();
                pick(suggestion);
              }}
              className={`cursor-pointer px-3 py-2.5 border-b border-[#2D2D2D] last:border-b-0 ${
                index === activeIndex ? "bg-[#2D3A2F]" : "hover:bg-[#2A2A2A]"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[#E0E0E0]">{suggestion.name}</span>
                {suggestion.source === "history" && (
                  <span className="shrink-0 rounded-full bg-[#34C759]/15 px-2 py-0.5 text-[10px] font-semibold text-[#34C759]">
                    Ya lo usas
                  </span>
                )}
              </span>
              <span className="block text-xs text-[#999] mt-0.5">{detailLabel(suggestion)}</span>
            </li>
          ))}
      </ul>
    </div>
  );
}
