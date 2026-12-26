import { useId, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../Button";
import Input from "../Input";
import GoogleSignInButton from "../GoogleSignInButton";
import { googleSignInAvailable } from "../../utils/googleIdentity";
import { PASSWORD_HINT, passwordRuleError } from "../../utils/passwordRule";
import { TEXT_LIMITS } from "../../utils/textLimits";

export type TrialSignupData = { username: string; email: string; password: string };

type Props = {
  busy: boolean;
  error: string | null;
  onSubmit: (data: TrialSignupData) => void;
  /** ID token de "Continuar con Google" (solo web con client ID configurado). */
  onGoogle: (idToken: string) => void;
};

const FIELD =
  "w-full min-h-12 bg-[#2D2D2D] border border-[#4A4A4A] text-white placeholder-[#888] rounded-xl px-4 text-base focus:ring-2 focus:ring-[#34C759] focus:border-transparent";

/** Crear la cuenta para guardar la rutina que ya generó. */
export default function TrialSignupForm({ busy, error, onSubmit, onGoogle }: Props) {
  const ids = { name: useId(), email: useId(), password: useId(), hint: useId() };
  const [data, setData] = useState<TrialSignupData>({ username: "", email: "", password: "" });
  const [ruleError, setRuleError] = useState<string | null>(null);

  const change = (e: React.ChangeEvent<HTMLInputElement>) => setData({ ...data, [e.target.name]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordRuleError(data.password);
    setRuleError(problem);
    if (!problem) onSubmit({ ...data, username: data.username.trim(), email: data.email.trim() });
  };

  const shownError = ruleError ?? error;

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <p className="text-sm text-[#D1D1D1]">Crea tu cuenta gratis para guardarla y llevar tu progreso.</p>
      {googleSignInAvailable() && (
        <div className="space-y-2">
          <GoogleSignInButton onCredential={onGoogle} />
          <p className="text-center text-xs text-[#888]">o con tu correo</p>
        </div>
      )}
      <div>
        <label htmlFor={ids.name} className="mb-1 block text-sm text-[#E0E0E0]">
          Nombre
        </label>
        <Input
          id={ids.name}
          name="username"
          value={data.username}
          onChange={change}
          autoComplete="nickname"
          maxLength={TEXT_LIMITS.username}
          className={FIELD}
          required
        />
      </div>
      <div>
        <label htmlFor={ids.email} className="mb-1 block text-sm text-[#E0E0E0]">
          Correo electrónico
        </label>
        <Input
          id={ids.email}
          name="email"
          type="email"
          value={data.email}
          onChange={change}
          autoComplete="email"
          inputMode="email"
          className={FIELD}
          required
        />
      </div>
      <div>
        <label htmlFor={ids.password} className="mb-1 block text-sm text-[#E0E0E0]">
          Contraseña
        </label>
        <Input
          id={ids.password}
          name="password"
          type="password"
          value={data.password}
          onChange={change}
          autoComplete="new-password"
          describedBy={ids.hint}
          className={FIELD}
          required
        />
        <p id={ids.hint} className="mt-1 text-xs text-[#B0B0B0]">
          {PASSWORD_HINT}
        </p>
      </div>
      {shownError && (
        <p role="alert" className="text-sm text-[#FF8A80]">
          {shownError}
        </p>
      )}
      <Button
        type="submit"
        disabled={busy || !data.username.trim() || !data.email.trim() || !data.password}
        className="w-full min-h-14 rounded-xl bg-[#34C759] text-base font-semibold text-black border border-[#34C759] disabled:opacity-50 touch-manipulation"
      >
        {busy ? "Guardando…" : "Crear cuenta y guardar"}
      </Button>
      <p className="text-center text-sm text-[#B0B0B0]">
        ¿Ya tienes cuenta?{" "}
        <Link to="/login" state={{ from: "/empezar" }} className="font-semibold text-[#34C759]">
          Inicia sesión
        </Link>{" "}
        y la guardamos.
      </p>
    </form>
  );
}
