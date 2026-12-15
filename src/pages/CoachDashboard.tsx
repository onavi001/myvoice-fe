import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../store";
import { fetchClients, fetchCoachProfile, fetchCoachRequests, clearClientData } from "../store/coachSlice";
import CoachInbox, { type CoachInboxLoadFailures } from "../components/coach/CoachInbox";
import Loader from "../components/Loader";

const NO_FAILURES: CoachInboxLoadFailures = { clients: false, requests: false };

export default function CoachDashboard() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { token, user, loading: userLoading } = useSelector((state: RootState) => state.user);
  const { clients, requests } = useSelector((state: RootState) => state.coach);
  const { role } = user || {};
  // Estado propio: el `loading` del slice se apaga en cuanto termina la primera de las dos cargas.
  const [loadingLists, setLoadingLists] = useState(true);
  const [loadFailures, setLoadFailures] = useState<CoachInboxLoadFailures>(NO_FAILURES);

  const loadLists = useCallback(async () => {
    setLoadingLists(true);
    setLoadFailures(NO_FAILURES);
    const [clientsResult, requestsResult] = await Promise.allSettled([
      dispatch(fetchClients()).unwrap(),
      dispatch(fetchCoachRequests()).unwrap(),
    ]);
    setLoadFailures({
      clients: clientsResult.status === "rejected",
      requests: requestsResult.status === "rejected",
    });
    setLoadingLists(false);
  }, [dispatch]);

  useEffect(() => {
    if (!token) {
      navigate("/login");
    } else if (role !== "coach") {
      navigate("/coaches");
    } else {
      void loadLists();
      dispatch(fetchCoachProfile());
    }
    return () => {
      dispatch(clearClientData());
    };
  }, [token, role, dispatch, navigate, loadLists]);

  // Solo mientras no hay nada que enseñar: aceptar o rechazar no deben tapar el panel.
  if ((userLoading && !user) || (loadingLists && clients.length === 0 && requests.length === 0)) {
    return (
      <div className="min-h-screen bg-[#1A1A1A] text-white flex flex-col items-center justify-center">
        <Loader />
        <p className="text-[#D1D1D1] text-sm mt-4">Cargando datos...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white flex flex-col">
      <CoachInbox loadFailures={loadFailures} onRetry={() => void loadLists()} retrying={loadingLists} />
    </div>
  );
}
