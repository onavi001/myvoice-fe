import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../store";
import { fetchClients, fetchCoachProfile, fetchCoachRequests, clearClientData } from "../store/coachSlice";
import CoachInbox from "../components/coach/CoachInbox";
import Loader from "../components/Loader";

export default function CoachDashboard() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { token, user, loading: userLoading } = useSelector((state: RootState) => state.user);
  const { loading: coachLoading, clients, requests } = useSelector((state: RootState) => state.coach);
  const { role } = user || {};

  useEffect(() => {
    if (!token) {
      navigate("/login");
    } else if (role !== "coach") {
      navigate("/coaches");
    } else {
      dispatch(fetchClients());
      dispatch(fetchCoachRequests());
      dispatch(fetchCoachProfile());
    }
    return () => {
      dispatch(clearClientData());
    };
  }, [token, role, dispatch, navigate]);

  // Solo en la primera carga: aceptar o rechazar también activan `loading` y no deben tapar el panel.
  if ((userLoading && !user) || (coachLoading && clients.length === 0 && requests.length === 0)) {
    return (
      <div className="min-h-screen bg-[#1A1A1A] text-white flex flex-col items-center justify-center">
        <Loader />
        <p className="text-[#D1D1D1] text-sm mt-4">Cargando datos...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white flex flex-col">
      <CoachInbox />
    </div>
  );
}
