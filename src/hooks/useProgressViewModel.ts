import { useCallback, useEffect, useMemo, useState } from "react";
import { useProgressBootstrap } from "./useProgressBootstrap";
import { useDebounce } from "./useDebounce";
import { useProgressEntryEditing } from "./useProgressEntryEditing";
import { useProgressAddForm } from "./useProgressAddForm";
import type { ProgressToast } from "./progressFeedback";
import {
  buildTrainingOverview,
  computePersonalRecords,
  countEntriesInPeriod,
  countUniqueExercisesInPeriod,
  periodToDateRange,
  pickDefaultRoutineId,
  PROGRESS_ROUTINE_STORAGE_KEY,
  type PeriodPreset,
} from "../utils/progressOverview";
import { filterProgressForRoutine } from "../utils/progressSessions";
import { buildAchievementStats, buildProgressAchievements } from "../utils/progressAchievements";
import { buildConsistencyInsights } from "../utils/consistencyInsights";
import { buildWeeklySummary } from "../utils/weeklySummary";
import { saveOrShareFile } from "../utils/routineExport/files";
import {
  buildActivityStrip,
  countTrainedDaysInStrip,
  formatLastWorkoutLabel,
  getLastWorkoutDate,
  getTopExerciseInPeriod,
  groupProgressByDay,
} from "../utils/progressInsights";
import {
  buildProgressChartData,
  buildProgressChartOptions,
  buildProgressCsv,
  filterProgressEntries,
  filterEntriesInRange,
  sortSessionGroups,
  type ProgressChartMetric,
  type ProgressSortBy,
  type ProgressSortOrder,
} from "../utils/progressViewData";

export function useProgressViewModel() {
  const {
    progress,
    progressLoading,
    progressLoadError,
    retryProgressLoad,
    routines,
    exerciseOptions,
    muscleOptions,
    routineLoading,
    userLoading,
    navigate,
  } = useProgressBootstrap();

  const [toast, setToast] = useState<ProgressToast>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showChart, setShowChart] = useState(false);
  const [chartMetric, setChartMetric] = useState<ProgressChartMetric>("weight");
  const [chartExercise, setChartExercise] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [showFilters, setShowFilters] = useState(false);
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>("30d");
  const [dateFilter, setDateFilter] = useState<{ start?: Date; end?: Date }>(() => periodToDateRange("30d"));
  const [selectedRoutineId, setSelectedRoutineId] = useState<string | null>(null);
  const [muscleFilter, setMuscleFilter] = useState<string>("");
  const [sortBy, setSortByState] = useState<ProgressSortBy>("date");
  const [sortOrder, setSortOrderState] = useState<ProgressSortOrder>("desc");

  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    if (routines.length === 0) return;
    const stored = localStorage.getItem(PROGRESS_ROUTINE_STORAGE_KEY);
    const validStored = stored && routines.some((r) => r._id.toString() === stored);
    setSelectedRoutineId(validStored ? stored : pickDefaultRoutineId(routines, progress));
  }, [routines, progress]);

  const handlePeriodChange = useCallback((preset: PeriodPreset) => {
    setPeriodPreset(preset);
    setDateFilter(periodToDateRange(preset));
    setCurrentPage(1);
  }, []);

  const setSortBy = useCallback((value: ProgressSortBy) => {
    setSortByState(value);
    setCurrentPage(1);
  }, []);

  const setSortOrder = useCallback((value: ProgressSortOrder) => {
    setSortOrderState(value);
    setCurrentPage(1);
  }, []);

  const handleRoutineChange = useCallback((routineId: string) => {
    setSelectedRoutineId(routineId);
    localStorage.setItem(PROGRESS_ROUTINE_STORAGE_KEY, routineId);
  }, []);

  const { start: periodStart, end: periodEnd } = useMemo(() => periodToDateRange(periodPreset), [periodPreset]);

  const entriesInPeriod = useMemo(
    () => countEntriesInPeriod(progress, periodStart, periodEnd, selectedRoutineId ?? undefined),
    [progress, periodStart, periodEnd, selectedRoutineId]
  );

  const uniqueExercisesInPeriod = useMemo(
    () => countUniqueExercisesInPeriod(progress, periodStart, periodEnd, selectedRoutineId ?? undefined),
    [progress, periodStart, periodEnd, selectedRoutineId]
  );

  const routineScopedProgress = useMemo(() => {
    if (!selectedRoutineId) return progress;
    return filterProgressForRoutine(progress, selectedRoutineId);
  }, [progress, selectedRoutineId]);

  const periodScopedProgress = useMemo(
    () => filterEntriesInRange(routineScopedProgress, periodStart, periodEnd),
    [routineScopedProgress, periodStart, periodEnd]
  );

  const activityStrip = useMemo(() => buildActivityStrip(routineScopedProgress), [routineScopedProgress]);

  // Toda la semana del usuario, de cualquier rutina: no depende del filtro de rutina.
  const weeklySummary = useMemo(() => buildWeeklySummary(progress), [progress]);

  const activityStripTrainedCount = useMemo(() => countTrainedDaysInStrip(activityStrip), [activityStrip]);

  const lastWorkoutLabel = useMemo(
    () => formatLastWorkoutLabel(getLastWorkoutDate(routineScopedProgress)),
    [routineScopedProgress]
  );

  const topExerciseName = useMemo(() => getTopExerciseInPeriod(periodScopedProgress), [periodScopedProgress]);

  const trainingOverview = useMemo(() => {
    if (!selectedRoutineId) return null;
    const routine = routines.find((r) => r._id.toString() === selectedRoutineId);
    return routine ? buildTrainingOverview(routine, progress) : null;
  }, [routines, selectedRoutineId, progress]);

  const consistencyInsights = useMemo(() => {
    if (!trainingOverview) return [];
    return buildConsistencyInsights(trainingOverview, activityStrip, getLastWorkoutDate(routineScopedProgress));
  }, [trainingOverview, activityStrip, routineScopedProgress]);

  const progressAchievements = useMemo(() => {
    if (progress.length === 0 && routines.length === 0) return [];
    const selectedRoutine = selectedRoutineId
      ? routines.find((r) => r._id.toString() === selectedRoutineId)
      : undefined;
    const stats = buildAchievementStats(progress, routines, {
      totalRoutines: routines.length,
      selectedRoutine,
    });
    return buildProgressAchievements(stats);
  }, [progress, routines, selectedRoutineId]);

  const personalRecords = useMemo(
    () =>
      computePersonalRecords(filterEntriesInRange(progress, periodStart, periodEnd), selectedRoutineId ?? undefined),
    [progress, periodStart, periodEnd, selectedRoutineId]
  );

  const handleCloseToast = () => setToast(null);

  const editing = useProgressEntryEditing(progress, navigate, setToast);
  const addForm = useProgressAddForm(navigate, setToast, routines, selectedRoutineId);

  const handleExport = async () => {
    let csv: string;
    try {
      csv = await buildProgressCsv(progress);
    } catch {
      setToast({ message: "No se pudo exportar. Revisa tu conexión e inténtalo de nuevo.", variant: "error" });
      return;
    }
    try {
      await saveOrShareFile(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "progreso.csv", "Mi progreso");
    } catch {
      setToast({ message: "No se pudo guardar el archivo. Inténtalo de nuevo.", variant: "error" });
    }
  };

  const exercises = exerciseOptions;
  const muscles = muscleOptions;

  const filteredProgress = useMemo(
    () =>
      filterProgressEntries(routineScopedProgress, {
        search: debouncedSearch,
        dateFilter,
        muscleFilter,
        routines,
      }),
    [routineScopedProgress, debouncedSearch, dateFilter, muscleFilter, routines]
  );

  /** Días del más reciente al más antiguo; "Últimas sesiones" no depende del orden elegido. */
  const groupsByDate = useMemo(() => groupProgressByDay(filteredProgress), [filteredProgress]);

  const recentSessions = useMemo(() => groupsByDate.slice(0, 5), [groupsByDate]);

  const sessionGroups = useMemo(
    () => sortSessionGroups(groupsByDate, sortBy, sortOrder),
    [groupsByDate, sortBy, sortOrder]
  );

  const chartData = useMemo(
    () => buildProgressChartData(filteredProgress, chartMetric, chartExercise),
    [filteredProgress, chartMetric, chartExercise]
  );

  const chartOptions = buildProgressChartOptions(chartMetric);

  const totalPages = Math.max(1, Math.ceil(sessionGroups.length / itemsPerPage));
  const paginatedSessionGroups = sessionGroups.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return {
    routines,
    progressLoading,
    progressLoadError,
    retryProgressLoad,
    hasProgress: progress.length > 0,
    routineLoading,
    userLoading,
    periodPreset,
    handlePeriodChange,
    selectedRoutineId,
    handleRoutineChange,
    trainingOverview,
    consistencyInsights,
    progressAchievements,
    entriesInPeriod,
    uniqueExercisesInPeriod,
    personalRecords,
    activityStrip,
    weeklySummary,
    activityStripTrainedCount,
    lastWorkoutLabel,
    topExerciseName,
    recentSessions,
    sessionGroups,
    paginatedSessionGroups,
    toast,
    handleCloseToast,
    showFilters,
    setShowFilters,
    searchQuery,
    setSearchQuery,
    dateFilter,
    setDateFilter,
    muscleFilter,
    setMuscleFilter,
    showChart,
    setShowChart,
    chartMetric,
    setChartMetric,
    chartExercise,
    setChartExercise,
    exercises,
    muscles,
    sortBy,
    setSortBy,
    sortOrder,
    setSortOrder,
    showAddForm: addForm.showAddForm,
    setShowAddForm: addForm.setShowAddForm,
    handleAddSubmit: addForm.handleAddSubmit,
    newProgress: addForm.newProgress,
    formErrors: addForm.formErrors,
    addingProgress: addForm.addingProgress,
    handleAddChange: addForm.handleAddChange,
    filteredProgress,
    chartData,
    chartOptions,
    expandedCardKey: editing.expandedCardKey,
    editData: editing.editData,
    savingProgress: editing.savingProgress,
    deletingProgress: editing.deletingProgress,
    toggleExpandCard: editing.toggleExpandCard,
    handleEditChange: editing.handleEditChange,
    handleSaveEdit: editing.handleSaveEdit,
    handleDelete: editing.handleDelete,
    totalPages,
    currentPage,
    setCurrentPage,
    itemsPerPage,
    setItemsPerPage,
    handleExport,
  };
}
