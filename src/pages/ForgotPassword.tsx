import { useEffect, useRef, useState } from "react";
import Input from "../components/Input";
import Button from "../components/Button";
import { useNavigate } from "react-router-dom";
import { apiClient, type ApiError } from "../utils/apiClient";

const BACK_TO_LOGIN_MS = 3000;

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const navigate = useNavigate();
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Si el usuario sale antes de tiempo, no se le devuelve al login desde otra pantalla.
  useEffect(() => () => clearTimeout(redirectTimer.current ?? undefined), []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || message) return;
    setError("");
    if (!email.trim()) {
      setError("Escribe tu correo electrónico");
      return;
    }

    setSending(true);
    try {
      await apiClient<null>("/api/auth/forgot-password", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email: email.trim() }),
      });
      setMessage("Si el correo existe, recibirás un enlace para restablecer tu contraseña");
      redirectTimer.current = setTimeout(() => navigate("/login"), BACK_TO_LOGIN_MS);
    } catch (err) {
      setError((err as ApiError).message || "Error al enviar la solicitud");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white flex items-center justify-center">
      <div className="p-6 max-w-md w-full bg-[#2D2D2D] rounded-lg shadow-md">
        <h1 className="text-xl font-semibold mb-4">Olvidé mi contraseña</h1>
        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-4 space-y-4">
            <label htmlFor="forgot-email" className="block text-sm font-medium">
              Correo electrónico
            </label>
            <Input
              type="email"
              name="email"
              id="forgot-email"
              autoComplete="email"
              placeholder="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 p-2 w-full border rounded"
            />
          </div>
          {/* Tras enviar queda desactivado: cada envío manda un correo nuevo. */}
          <Button type="submit" disabled={sending || Boolean(message)}>
            {sending ? "Enviando…" : "Enviar enlace de restablecimiento"}
          </Button>
        </form>
        {message && (
          <p className="mt-4 text-green-500" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="mt-4 text-red-500" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
