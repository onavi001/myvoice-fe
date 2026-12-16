import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { AppDispatch, RootState } from "../store";
import {
  assignRoutine,
  clearClientData,
  fetchClientProfile,
  fetchClientProgress,
  fetchClientRoutines,
  removeClient,
  updateClientData,
} from "../store/coachSlice";
import Button from "../components/Button";
import RetryButton from "../components/RetryButton";
import { SmallLoader } from "../components/Loader";
import { ArrowLeftIcon, PlusIcon } from "@heroicons/react/20/solid";
import AssignRoutineSheet from "../components/coach/AssignRoutineSheet";
import ClientProgressDashboard from "../components/coach/ClientProgressDashboard";
import ClientNotesEditor from "../components/coach/ClientNotesEditor";
import CoachPrivateNotesEditor from "../components/coach/CoachPrivateNotesEditor";
import { fetchRoutines } from "../store/routineSlice";
import { selectCoachTemplates } from "../store/selectors";

/** Las acciones rechazadas traen `{ message }` del servidor; si no, un texto genérico. */
const messageOf = (err: unknown, fallback: string): string =>
  typeof err === "object" && err && "message" in err && typeof err.message === "string" && err.message
    ? err.message
    : fallback;

export default function ClientProfile() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { clientId } = useParams<{ clientId: string }>();
  const { selectedClient, clientRoutines, clientProgress, clientProgressLoading } = useSelector(
    (state: RootState) => state.coach
  );
  const coachTemplates = useSelector(selectCoachTemplates);
  const [assignSheetOpen, setAssignSheetOpen] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [savingPrivateNotes, setSavingPrivateNotes] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [routinesError, setRoutinesError] = useState<string | null>(null);
  const [progressError, setProgressError] = useState<string | null>(null);

  const loadProfile = useCallback(
    (id: string) => {
      setLoadError(null);
      dispatch(fetchClientProfile(id))
        .unwrap()
        .catch((err: unknown) => setLoadError(messageOf(err, "No se pudo cargar el cliente")));
    },
    [dispatch]
  );

  const loadRoutines = useCallback(
    (id: string) => {
      setRoutinesError(null);
      dispatch(fetchClientRoutines(id))
        .unwrap()
        .catch(() => setRoutinesError("No se pudieron cargar las rutinas del cliente."));
    },
    [dispatch]
  );

  const loadProgress = useCallback(
    (id: string) => {
      setProgressError(null);
      dispatch(fetchClientProgress(id))
        .unwrap()
        .catch(() => setProgressError("No se pudo cargar el progreso del cliente."));
    },
    [dispatch]
  );

  useEffect(() => {
    if (!clientId) return;
    // Sin esto, al pasar de un cliente a otro se verían las rutinas y el progreso del anterior mientras carga.
    dispatch(clearClientData());
    loadProfile(clientId);
    loadRoutines(clientId);
    loadProgress(clientId);
  }, [clientId, dispatch, loadProfile, loadRoutines, loadProgress]);

  useEffect(() => {
    if (!assignSheetOpen || coachTemplates.length > 0) return;
    void dispatch(fetchRoutines({ force: true }));
  }, [assignSheetOpen, coachTemplates.length, dispatch]);

  const handleAssignRoutine = async (routineId: string, name: string, message?: string) => {
    if (!clientId) return;
    setAssigning(true);
    try {
      await dispatch(assignRoutine({ clientId, routineId, name, message })).unwrap();
    } catch (err: unknown) {
      // La ventana muestra el motivo y sigue abierta para reintentar.
      throw new Error(messageOf(err, "No se pudo asignar la rutina"));
    } finally {
      setAssigning(false);
    }
    // La rutina ya está asignada (el slice la añade); refrescar es solo para traerla como la guarda el servidor.
    void dispatch(fetchClientRoutines(clientId));
  };

  const handleSaveNotes = async (payload: { goals: string; notes: string }) => {
    if (!clientId) return;
    setSavingNotes(true);
    try {
      await dispatch(updateClientData({ clientId, ...payload })).unwrap();
    } finally {
      setSavingNotes(false);
    }
  };

  const handleSavePrivateNotes = async (coachNotes: string) => {
    if (!clientId) return;
    setSavingPrivateNotes(true);
    try {
      await dispatch(updateClientData({ clientId, coachNotes })).unwrap();
    } catch (err: unknown) {
      throw new Error(messageOf(err, "No se pudieron guardar las notas privadas"));
    } finally {
      setSavingPrivateNotes(false);
    }
  };

  const handleRemoveClient = async () => {
    if (!clientId || !selectedClient) return;
    const confirmed = window.confirm(
      `¿Eliminar a ${selectedClient.username} de tu lista de clientes? El cliente conserva sus rutinas, pero ya no podrás ver su progreso ni asignarle planes.`
    );
    if (!confirmed) return;

    setRemoving(true);
    setRemoveError(null);
    try {
      await dispatch(removeClient(clientId)).unwrap();
      navigate("/coach");
    } catch (err: unknown) {
      setRemoveError(messageOf(err, "No se pudo eliminar al cliente"));
    } finally {
      setRemoving(false);
    }
  };

  const backButton = (
    <button
      type="button"
      onClick={() => navigate("/coach")}
      className="mb-4 flex items-center gap-1.5 text-sm text-[#B0B0B0] touch-manipulation min-h-10"
    >
      <ArrowLeftIcon className="w-5 h-5" aria-hidden /> Clientes
    </button>
  );

  // Hasta tener la ficha de este cliente. Asignar o guardar también activan `loading` en el slice,
  // pero no deben desmontar la página (ni la ventana de asignar).
  const clientReady = selectedClient && selectedClient._id === clientId;

  if (loadError && !clientReady) {
    return (
      <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0]">
        <div className="p-4 max-w-lg mx-auto w-full">
          {backButton}
          <p className="text-sm text-[#FF8A80] text-center pt-8 pb-3" role="alert">
            {loadError}
          </p>
          <div className="flex justify-center">
            <RetryButton onClick={() => clientId && loadProfile(clientId)} />
          </div>
        </div>
      </div>
    );
  }

  if (!clientReady) {
    return (
      <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col items-center justify-center space-y-3">
        <SmallLoader />
        <p className="text-base">Cargando perfil…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col">
      <div className="p-4 max-w-lg mx-auto w-full flex-1 pb-8">
        {backButton}

        <header className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#34C759]">Cliente</p>
          <h1 className="text-xl font-bold truncate">{selectedClient.username}</h1>
        </header>

        <ClientProgressDashboard
          progress={clientProgress}
          routines={clientRoutines}
          loading={clientProgressLoading}
          error={progressError}
          onRetry={() => clientId && loadProgress(clientId)}
        />

        <ClientNotesEditor client={selectedClient} saving={savingNotes} onSave={handleSaveNotes} />

        <CoachPrivateNotesEditor
          clientName={selectedClient.username}
          notes={selectedClient.coachNotes ?? ""}
          saving={savingPrivateNotes}
          onSave={handleSavePrivateNotes}
        />

        <div className="flex flex-col gap-2 mb-5">
          <Button
            type="button"
            onClick={() => setAssignSheetOpen(true)}
            className="w-full min-h-12 rounded-xl font-semibold flex items-center justify-center gap-2"
          >
            <PlusIcon className="w-5 h-5" aria-hidden />
            Asignar rutina
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/routine-form")}
            className="w-full min-h-11 rounded-xl text-sm"
          >
            Crear plantilla nueva
          </Button>
        </div>

        <section>
          <h2 className="text-sm font-semibold text-[#E0E0E0] mb-2">
            Rutinas asignadas ({clientRoutines?.length ?? 0})
          </h2>
          {routinesError && !clientRoutines?.length ? (
            <div className="py-6 flex flex-col items-center gap-3">
              <p role="alert" className="text-sm text-[#FF8A80] text-center">
                {routinesError}
              </p>
              <RetryButton
                onClick={() => clientId && loadRoutines(clientId)}
                aria-label="Reintentar cargar las rutinas"
              />
            </div>
          ) : !clientRoutines?.length ? (
            <p className="text-sm text-[#888] text-center py-6">Aún no hay rutinas para este cliente.</p>
          ) : (
            <ul className="space-y-2">
              {clientRoutines.map((routine) => (
                <li
                  key={routine._id}
                  className="rounded-xl border border-[#3A3A3A] bg-[#252525] px-4 py-3 flex items-center justify-between gap-2"
                >
                  <p className="text-sm font-semibold truncate">{routine.name}</p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate(`/routine-edit/${routine._id}`)}
                    className="shrink-0 text-xs min-h-9 px-3 rounded-lg"
                  >
                    Editar
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8 rounded-2xl border border-[#EF5350]/25 bg-[#252525] p-4">
          <p className="text-sm font-semibold text-[#E0E0E0] mb-1">Eliminar cliente</p>
          <p className="text-xs text-[#888] mb-3">
            El cliente mantiene sus rutinas y progreso. Solo se rompe el vínculo contigo.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={handleRemoveClient}
            disabled={removing}
            className="w-full min-h-11 rounded-xl text-sm text-[#FF8A80] border-[#EF5350]/40 hover:bg-[#EF5350]/10"
          >
            {removing ? "Eliminando…" : "Eliminar de mi lista"}
          </Button>
          {removeError && (
            <p className="text-xs text-[#FF8A80] mt-2 text-center" role="alert">
              {removeError}
            </p>
          )}
        </section>
      </div>

      <AssignRoutineSheet
        open={assignSheetOpen}
        onClose={() => setAssignSheetOpen(false)}
        routines={coachTemplates}
        assigning={assigning}
        onAssign={handleAssignRoutine}
      />
    </div>
  );
}
