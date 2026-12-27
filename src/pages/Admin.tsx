import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { AppDispatch, RootState } from "../store";
import {
  fetchUsers,
  updateUser,
  fetchCoachRequests,
  approveCoachRequest,
  rejectCoachRequest,
  selectUsers,
  selectCoachRequests,
} from "../store/userManagementSlice";
import Button from "../components/Button";
import Input from "../components/Input";
import PageNumberInput from "../components/PageNumberInput";
import Select from "../components/Select";
import Loader from "../components/Loader";
import Toast from "../components/Toast";
import { m } from "framer-motion";
import { ArrowLeftIcon, CheckIcon, XMarkIcon, ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import { ThunkError } from "../store/userManagementSlice";
import { setUser } from "../store/userSlice";
import AdminAiUsageSection from "../components/admin/AdminAiUsageSection";
import AdminHandsFreeSection from "../components/admin/AdminHandsFreeSection";
import AdminClientErrorsSection from "../components/admin/AdminClientErrorsSection";
import AdminFeedbackSection from "../components/admin/AdminFeedbackSection";
import AdminGrowthSection from "../components/admin/AdminGrowthSection";

/** Una solicitud puede quedar sin usuario si la cuenta se borró después de enviarla. */
const requesterName = (request: { userId: { username: string } | null }) =>
  request.userId?.username ?? "Usuario eliminado";

const PAGE_SIZES = [5, 10, 20];

type LoadFailures = { users: boolean; requests: boolean };
const NO_FAILURES: LoadFailures = { users: false, requests: false };

interface UserEditData {
  userName: string;
  email: string;
  role: "user" | "coach" | "admin";
}

const Admin: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const users = useSelector(selectUsers);
  const requests = useSelector(selectCoachRequests);
  const loading = useSelector((state: RootState) => state.userManagement.loading);
  const { token, user } = useSelector((state: RootState) => state.user);

  const [searchQuery, setSearchQuery] = useState("");
  const [editData, setEditData] = useState<Record<string, UserEditData>>({});
  const [savingUser, setSavingUser] = useState<Record<string, boolean>>({});
  const [processingRequest, setProcessingRequest] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<{ message: string; variant: "success" | "error" } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [loadingLists, setLoadingLists] = useState(true);
  const [loadFailures, setLoadFailures] = useState<LoadFailures>(NO_FAILURES);

  const loadLists = useCallback(async () => {
    setLoadingLists(true);
    setLoadFailures(NO_FAILURES);
    const [usersResult, requestsResult] = await Promise.allSettled([
      dispatch(fetchUsers()).unwrap(),
      dispatch(fetchCoachRequests()).unwrap(),
    ]);
    setLoadFailures({ users: usersResult.status === "rejected", requests: requestsResult.status === "rejected" });
    setLoadingLists(false);
  }, [dispatch]);

  // Solo admins: sin sesión se pide login; con sesión pero sin rol admin (o tras quitárselo) se va al inicio.
  useEffect(() => {
    if (!token) {
      navigate("/login");
    } else if (user?.role !== "admin") {
      navigate("/home");
    } else {
      void loadLists();
    }
  }, [token, user, navigate, loadLists]);

  const handleBack = () => navigate("/routine");
  const handleUnauthorized = useCallback(() => navigate("/login"), [navigate]);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  };

  const handleEditChange = useCallback((userId: string, field: keyof UserEditData, value: string) => {
    setEditData((prev) => ({
      ...prev,
      [userId]: { ...prev[userId], [field]: value },
    }));
  }, []);

  const handleSaveUser = async (userId: string) => {
    const target = users.find((u) => u._id === userId);
    const edits = editData[userId];
    if (!target || !edits) return;

    const role = edits.role ?? target.role;
    // Quitarse el rol de admin deja sin acceso a esta pantalla y solo otro admin puede devolverlo.
    const removesOwnAdmin = userId === user?._id && role !== "admin";
    if (
      removesOwnAdmin &&
      !window.confirm(
        "Vas a quitarte el rol de administrador. Perderás el acceso a esta pantalla y solo otro administrador podrá devolvértelo. ¿Continuar?"
      )
    ) {
      return;
    }
    // El backend desvincula a sus clientes y rechaza sus solicitudes pendientes: no se deshace volviendo a darle el rol.
    const removesCoach = target.role === "coach" && role !== "coach";
    if (
      removesCoach &&
      !window.confirm(
        `${target.username} dejará de ser coach: sus clientes quedarán sin coach y se rechazarán sus solicitudes pendientes. ¿Continuar?`
      )
    ) {
      return;
    }

    setSavingUser((prev) => ({ ...prev, [userId]: true }));
    try {
      await dispatch(
        updateUser({
          userId,
          updatedUser: {
            name: edits.userName ?? target.username,
            email: edits.email ?? target.email,
            role,
          },
        })
      ).unwrap();
      if (removesOwnAdmin && user && token) {
        // La sesión guardaba el rol anterior: se actualiza para que la app deje de mostrar opciones de admin.
        dispatch(setUser({ user: { ...user, role }, token }));
        navigate("/home");
        return;
      }
      setToast({ message: "Usuario actualizado correctamente", variant: "success" });
      setEditData((prev) => {
        const newData = { ...prev };
        delete newData[userId];
        return newData;
      });
    } catch (err) {
      const error = err as ThunkError;
      if (error.status === 401) {
        navigate("/login");
      } else {
        setToast({ message: error.message || "Error al actualizar usuario", variant: "error" });
      }
    } finally {
      setSavingUser((prev) => ({ ...prev, [userId]: false }));
    }
  };

  const handleApproveRequest = async (requestId: string) => {
    setProcessingRequest((prev) => ({ ...prev, [requestId]: true }));
    try {
      await dispatch(approveCoachRequest(requestId)).unwrap();
      setToast({ message: "Solicitud de coach aprobada", variant: "success" });
    } catch (err) {
      const error = err as ThunkError;
      if (error.status === 401) {
        navigate("/login");
      } else {
        setToast({ message: error.message || "Error al aprobar solicitud", variant: "error" });
      }
    } finally {
      setProcessingRequest((prev) => ({ ...prev, [requestId]: false }));
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    setProcessingRequest((prev) => ({ ...prev, [requestId]: true }));
    try {
      await dispatch(rejectCoachRequest(requestId)).unwrap();
      setToast({ message: "Solicitud de coach rechazada", variant: "success" });
    } catch (err) {
      const error = err as ThunkError;
      if (error.status === 401) {
        navigate("/login");
      } else {
        setToast({ message: error.message || "Error al rechazar solicitud", variant: "error" });
      }
    } finally {
      setProcessingRequest((prev) => ({ ...prev, [requestId]: false }));
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter(
      (user) =>
        user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [users, searchQuery]);

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => req.status === "pending");
  }, [requests]);

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const paginatedUsers = filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col">
      <div className="p-3 sm:p-6 max-w-full flex-1">
        <div className="flex items-center justify-between mb-4 gap-2">
          <div className="flex items-center gap-2">
            <Button
              onClick={handleBack}
              className="bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] p-1.5 sm:p-2 rounded-lg min-h-10 sm:min-h-12 transition-colors flex items-center justify-center gap-2"
              aria-label="Volver"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Button>
            <h1 className="text-base sm:text-xl text-[#E0E0E0]">Administración</h1>
          </div>
        </div>

        <AdminGrowthSection onUnauthorized={handleUnauthorized} />

        <Input
          name="search"
          type="text"
          placeholder="Buscar usuario por nombre o email..."
          value={searchQuery}
          onChange={handleSearch}
          className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] placeholder-[#B0B0B0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all mb-4"
        />

        {loading && (
          <div className="flex justify-center">
            <Loader />
          </div>
        )}

        {(loadFailures.users || loadFailures.requests) && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-[#EF5350]/30 bg-[#3d2a2a] px-3 py-3 text-center space-y-2"
          >
            {loadFailures.users && <p className="text-sm text-[#FF8A80]">No se pudieron cargar los usuarios.</p>}
            {loadFailures.requests && <p className="text-sm text-[#FF8A80]">No se pudieron cargar las solicitudes.</p>}
            <button
              type="button"
              onClick={() => void loadLists()}
              disabled={loadingLists}
              className="min-h-10 px-4 rounded-lg border border-[#3A3A3A] text-sm text-[#E0E0E0] disabled:opacity-60 touch-manipulation"
            >
              {loadingLists ? "Reintentando…" : "Reintentar"}
            </button>
          </div>
        )}

        <div className="space-y-4">
          <h2 className="text-base sm:text-lg text-[#E0E0E0]">Usuarios</h2>
          {filteredUsers.length === 0 ? (
            !loadingLists &&
            !loadFailures.users && (
              <p className="text-[#B0B0B0] text-xs sm:text-sm text-center">No se encontraron usuarios.</p>
            )
          ) : (
            <>
              <div className="space-y-2">
                {paginatedUsers.map((user) => (
                  <m.div
                    key={user._id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                    className="bg-[#252525] border border-[#3A3A3A] rounded-lg p-2 sm:p-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                      <div>
                        <label htmlFor={`admin-name-${user._id}`} className="block text-xs sm:text-sm text-[#E0E0E0]">
                          Nombre <span className="sr-only">de {user.username}</span>
                        </label>
                        <Input
                          name="name"
                          id={`admin-name-${user._id}`}
                          type="text"
                          value={editData[user._id]?.userName ?? user.username}
                          onChange={(e) => handleEditChange(user._id, "userName", e.target.value)}
                          className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                        />
                      </div>
                      <div>
                        <label htmlFor={`admin-email-${user._id}`} className="block text-xs sm:text-sm text-[#E0E0E0]">
                          Email <span className="sr-only">de {user.username}</span>
                        </label>
                        <Input
                          name="email"
                          id={`admin-email-${user._id}`}
                          type="email"
                          // Es el correo de otra cuenta: el navegador no debe proponer el del admin.
                          autoComplete="off"
                          value={editData[user._id]?.email ?? user.email}
                          onChange={(e) => handleEditChange(user._id, "email", e.target.value)}
                          className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                        />
                      </div>
                      <div>
                        <label htmlFor={`admin-role-${user._id}`} className="block text-xs sm:text-sm text-[#E0E0E0]">
                          Rol <span className="sr-only">de {user.username}</span>
                        </label>
                        <Select
                          id={`admin-role-${user._id}`}
                          value={editData[user._id]?.role ?? user.role}
                          onChange={(e) => handleEditChange(user._id, "role", e.target.value)}
                          className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto"
                        >
                          <option value="user">Usuario</option>
                          <option value="coach">Coach</option>
                          <option value="admin">Admin</option>
                        </Select>
                      </div>
                    </div>
                    <Button
                      onClick={() => handleSaveUser(user._id)}
                      disabled={savingUser[user._id] || !editData[user._id]}
                      className="mt-2 w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] hover:bg-[#3A3A3A] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm min-h-10 sm:min-h-12 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                      aria-label={`Guardar cambios de ${user.username}`}
                    >
                      {savingUser[user._id] ? (
                        <Loader />
                      ) : (
                        <>
                          <CheckIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          Guardar
                        </>
                      )}
                    </Button>
                  </m.div>
                ))}
              </div>

              {/* El selector sigue visible con una sola página para poder volver a mostrar menos. */}
              {filteredUsers.length > PAGE_SIZES[0] && (
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <select
                      value={itemsPerPage}
                      onChange={(e) => {
                        setItemsPerPage(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                      aria-label="Usuarios por página"
                    >
                      {PAGE_SIZES.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs sm:text-sm text-[#B0B0B0]">por página</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="p-1.5 sm:p-2 bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg disabled:opacity-50 text-xs sm:text-sm min-h-10 sm:min-h-12 transition-colors flex items-center justify-center gap-2"
                      aria-label="Página anterior"
                    >
                      <ChevronLeftIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </Button>
                    <label htmlFor="admin-page" className="sr-only">
                      Ir a la página
                    </label>
                    <PageNumberInput
                      id="admin-page"
                      currentPage={currentPage}
                      totalPages={totalPages}
                      onPageChange={setCurrentPage}
                      className="w-16 bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm text-center h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                    />
                    <span className="text-xs sm:text-sm text-[#B0B0B0]">de {totalPages}</span>
                    <Button
                      onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className="p-1.5 sm:p-2 bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg disabled:opacity-50 text-xs sm:text-sm min-h-10 sm:min-h-12 transition-colors flex items-center justify-center gap-2"
                      aria-label="Página siguiente"
                    >
                      <ChevronRightIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}

          <h2 className="text-base sm:text-lg text-[#E0E0E0] mt-6">Solicitudes de Coach</h2>
          {filteredRequests.length === 0 ? (
            !loadingLists &&
            !loadFailures.requests && (
              <p className="text-[#B0B0B0] text-xs sm:text-sm text-center">No hay solicitudes pendientes.</p>
            )
          ) : (
            <div className="space-y-2">
              {filteredRequests.map((request) => (
                <m.div
                  key={request._id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="bg-[#252525] border border-[#3A3A3A] rounded-lg p-2 sm:p-3"
                >
                  <div className="space-y-2">
                    <div>
                      <span className="text-xs sm:text-sm text-[#E0E0E0]">
                        Usuario: {requesterName(request)}
                        {request.userId?.email ? ` (${request.userId.email})` : ""}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm text-[#E0E0E0]">
                        Fecha: {new Date(request.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div>
                      <label className="block text-xs sm:text-sm text-[#E0E0E0]">Mensaje</label>
                      <textarea
                        value={request.message}
                        readOnly
                        className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-16 resize-none"
                        aria-label={`Mensaje de ${requesterName(request)}`}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => handleApproveRequest(request._id)}
                        disabled={processingRequest[request._id]}
                        className="flex-1 bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] hover:bg-[#3A3A3A] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm min-h-10 sm:min-h-12 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                        aria-label={`Aprobar solicitud de ${requesterName(request)}`}
                      >
                        {processingRequest[request._id] ? (
                          <Loader />
                        ) : (
                          <>
                            <CheckIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            Aprobar
                          </>
                        )}
                      </Button>
                      <Button
                        onClick={() => handleRejectRequest(request._id)}
                        disabled={processingRequest[request._id]}
                        className="flex-1 bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] hover:bg-[#3A3A3A] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm min-h-10 sm:min-h-12 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                        aria-label={`Rechazar solicitud de ${requesterName(request)}`}
                      >
                        {processingRequest[request._id] ? (
                          <Loader />
                        ) : (
                          <>
                            <XMarkIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            Rechazar
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </m.div>
              ))}
            </div>
          )}

          <AdminClientErrorsSection onUnauthorized={handleUnauthorized} />

          <AdminAiUsageSection onUnauthorized={handleUnauthorized} />

          <AdminHandsFreeSection onUnauthorized={handleUnauthorized} />

          <AdminFeedbackSection onUnauthorized={handleUnauthorized} />

          {toast && <Toast type={toast.variant} message={toast.message} onClose={() => setToast(null)} />}
        </div>
      </div>
    </div>
  );
};

export default Admin;
