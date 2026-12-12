import { useEffect, useRef, useState } from "react";
import Input from "../components/Input";
import Button from "../components/Button";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiClient, type ApiError } from "../utils/apiClient";
import { PASSWORD_HINT, passwordRuleError } from "../utils/passwordRule";

const BACK_TO_LOGIN_MS = 3000;
const MISSING_TOKEN = "Este enlace no es válido. Pide uno nuevo desde «Olvidé mi contraseña».";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const token = new URLSearchParams(location.search).get("token");
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => clearTimeout(redirectTimer.current ?? undefined), []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || sending || message) return;
    setError("");

    const ruleError = passwordRuleError(password);
    if (ruleError) {
      setError(ruleError);
      return;
    }
    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }

    setSending(true);
    try {
      await apiClient<null>("/api/auth/reset-password", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ token, password }),
      });
      setMessage("Contraseña actualizada correctamente");
      redirectTimer.current = setTimeout(() => navigate("/login"), BACK_TO_LOGIN_MS);
    } catch (err) {
      setError((err as ApiError).message || "Error al restablecer la contraseña");
    } finally {
      setSending(false);
    }
  };

  const shownError = token ? error : MISSING_TOKEN;

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white flex items-center justify-center">
      <div className="p-6 max-w-md w-full bg-[#2D2D2D] rounded-lg shadow-md">
        <h1 className="text-xl font-semibold mb-4">Restablecer contraseña</h1>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label htmlFor="reset-password" className="block text-sm font-medium">
              Nueva contraseña
            </label>
            <Input
              type="password"
              name="password"
              id="reset-password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 p-2 w-full border rounded"
            />
            <p className="text-xs text-[#B0B0B0] mt-1">{PASSWORD_HINT}</p>
          </div>
          <div className="mb-4">
            <label htmlFor="reset-confirm-password" className="block text-sm font-medium">
              Confirmar contraseña
            </label>
            <Input
              type="password"
              name="confirmPassword"
              id="reset-confirm-password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 p-2 w-full border rounded"
            />
          </div>
          {/* El enlace solo sirve una vez: tras cambiarla queda desactivado. */}
          <Button type="submit" disabled={!token || sending || Boolean(message)}>
            {sending ? "Guardando…" : "Restablecer contraseña"}
          </Button>
        </form>
        {message && (
          <p className="mt-4 text-green-500" role="status">
            {message}
          </p>
        )}
        {shownError && (
          <div className="mt-4 space-y-2">
            <p className="text-red-500" role="alert">
              {shownError}
            </p>
            {!message && (
              <Link to="/forgot-password" className="block text-sm text-[#34C759] underline">
                Pedir un enlace nuevo
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
