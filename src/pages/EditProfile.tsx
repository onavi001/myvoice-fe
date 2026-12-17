import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { AppDispatch, RootState } from "../store";
import { ProfileUpdateData, updateProfile } from "../store/userSlice";
import Card from "../components/Card";
import Button from "../components/Button";
import Input from "../components/Input";
import Textarea from "../components/Textarea";
import Loader, { SmallLoader } from "../components/Loader";
import { ArrowLeftIcon, CheckIcon } from "@heroicons/react/20/solid";
import { PASSWORD_HINT, passwordRuleError } from "../utils/passwordRule";
import DeleteAccountSection from "../components/profile/DeleteAccountSection";
import { TEXT_LIMITS } from "../utils/textLimits";

interface FormData {
  username: string;
  email: string;
  password: string;
  oldPassword: string;
  bio: string;
  goals: string;
  notes: string;
}

interface FormErrors {
  username?: string;
  email?: string;
  password?: string;
  oldPassword?: string;
  goals?: string;
  bio?: string;
  notes?: string;
}

export default function EditProfile() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { user, loading: userLoading } = useSelector((state: RootState) => state.user);
  const [formData, setFormData] = useState<FormData>({
    username: "",
    email: "",
    password: "",
    oldPassword: "",
    bio: "",
    goals: "",
    notes: "",
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState<boolean>(false);
  /** Motivo del servidor al guardar; se muestra una vez arriba, no como error de un campo. */
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFormData({
        username: user.username || "",
        email: user.email || "",
        password: "",
        oldPassword: "",
        bio: user.bio || "",
        goals: user.goals?.join(", ") || "",
        notes: user.notes || "",
      });
    }
  }, [user]);

  if (!user) {
    navigate("/login");
    return null;
  }

  // El correo sirve para restablecer la contraseña, así que cambiarlo pide la contraseña actual (el servidor
  // también la exige). Mayúsculas y espacios no cuentan: el servidor guarda el correo normalizado.
  const emailChanged = formData.email.trim().toLowerCase() !== (user.email || "").trim().toLowerCase();
  const needsCurrentPassword = Boolean(formData.password) || emailChanged;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validateForm = (): boolean => {
    const errors: FormErrors = {};

    // Nombre: las mismas reglas que el registro (obligatorio, hasta 80). Admite tildes, ñ y cualquier
    // carácter, para no bloquear la edición de cuentas que ya se crearon con ese nombre.
    if (!formData.username.trim()) {
      errors.username = "El nombre es obligatorio";
    } else if (formData.username.trim().length > 80) {
      errors.username = "El nombre no puede exceder 80 caracteres";
    }

    // Correo: formato válido, máximo 100 caracteres
    if (!formData.email.trim()) {
      errors.email = "El correo es obligatorio";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = "Ingresa un correo válido";
    } else if (formData.email.length > 100) {
      errors.email = "El correo no puede exceder 100 caracteres";
    }

    // Contraseña: opcional; si se cambia, la regla común (mínimo 8 caracteres de cualquier tipo).
    if (formData.password) {
      const passwordError = passwordRuleError(formData.password);
      if (passwordError) errors.password = passwordError;
    }

    // Contraseña actual: requerida para cambiar la contraseña o el correo. Sin reglas de formato: la verifica el
    // servidor, y puede ser de antes de las reglas actuales (el registro no las exige).
    if (needsCurrentPassword && !formData.oldPassword) {
      errors.oldPassword = formData.password
        ? "Escribe tu contraseña actual para cambiar la contraseña"
        : "Escribe tu contraseña actual para cambiar el correo";
    }

    // Bio: opcional, máximo 500 caracteres
    if (formData.bio.length > 500) {
      errors.bio = "La bio no puede exceder 500 caracteres";
    }

    // Objetivos (solo user): opcional, 2-50 caracteres por objetivo, máximo 10
    if (user.role === "user" && formData.goals) {
      const goalsArray = formData.goals
        .split(",")
        .map((g) => g.trim())
        .filter((g) => g);
      if (goalsArray.length > 10) {
        errors.goals = "No puedes tener más de 10 objetivos";
      } else if (goalsArray.some((g) => g.length < 2 || g.length > 50)) {
        errors.goals = "Cada objetivo debe tener entre 2 y 50 caracteres";
      }
    }

    // Notas (solo user): opcional, máximo 500 caracteres
    if (user.role === "user" && formData.notes.length > 500) {
      errors.notes = "Las notas no pueden exceder 500 caracteres";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    setSubmitError(null);
    setSaving(true);
    try {
      const payload: ProfileUpdateData = {
        username: formData.username,
        email: formData.email,
      };
      if (formData.password) payload.password = formData.password;
      if (needsCurrentPassword) payload.oldPassword = formData.oldPassword;
      if (user.role === "user") {
        payload.bio = formData.bio;
        payload.goals = formData.goals;
        payload.notes = formData.notes;
      } else {
        payload.bio = formData.bio;
      }
      await dispatch(updateProfile(payload)).unwrap();
    } catch (error: unknown) {
      // updateProfile rechaza con { message, status }: el mensaje del servidor ya viene en español.
      setSubmitError((error as { message?: string } | null)?.message || "Error al guardar los cambios");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col">
      {userLoading && <Loader />}
      <div className="p-3 sm:p-6 w-full mx-2 sm:max-w-3xl sm:mx-auto flex-1">
        <Button
          variant="secondary"
          onClick={() => navigate(user.role === "coach" ? "/coach" : "/")}
          className="mb-6 bg-[#4A4A4A] text-[#E0E0E0] active:bg-[#5A5A5A]/80 rounded-lg px-5 py-3 text-base font-semibold border border-[#4A4A4A] shadow-md transition-colors flex items-center gap-2 min-h-12"
        >
          <ArrowLeftIcon className="w-6 h-6" /> Volver
        </Button>
        <h1 className="text-3xl sm:text-4xl font-bold mb-6">Editar Perfil</h1>

        <Card className="p-3 sm:p-6 bg-[#252525] border-2 border-[#4A4A4A] rounded-lg shadow-md mb-6">
          <h2 className="text-lg sm:text-xl font-semibold text-[#FFD700] mb-4">Información Personal</h2>
          {submitError && (
            <p role="alert" className="text-red-500 text-sm mb-4 text-center">
              {submitError}
            </p>
          )}
          <div className="space-y-4">
            <div>
              <label htmlFor="profile-username" className="block text-[#E0E0E0] text-base font-medium mb-1">
                Nombre
              </label>
              <Input
                id="profile-username"
                name="username"
                maxLength={TEXT_LIMITS.username}
                value={formData.username}
                onChange={handleChange}
                placeholder="Tu nombre"
                className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-4 text-base focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-colors"
              />
              {formErrors.username && (
                <p role="alert" className="text-red-500 text-sm mt-1">
                  {formErrors.username}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="profile-email" className="block text-[#E0E0E0] text-base font-medium mb-1">
                Correo
              </label>
              <Input
                id="profile-email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="tu@correo.com"
                autoComplete="email"
                className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-4 text-base focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-colors"
              />
              {formErrors.email && (
                <p role="alert" className="text-red-500 text-sm mt-1">
                  {formErrors.email}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="profile-password" className="block text-[#E0E0E0] text-base font-medium mb-1">
                Nueva Contraseña (opcional)
              </label>
              <Input
                id="profile-password"
                name="password"
                type="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Nueva contraseña"
                autoComplete="new-password"
                className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-4 text-base focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-colors"
              />
              <p className="text-xs text-[#B0B0B0] mt-1">{PASSWORD_HINT}</p>
              {formErrors.password && (
                <p role="alert" className="text-red-500 text-sm mt-1">
                  {formErrors.password}
                </p>
              )}
            </div>
            {needsCurrentPassword && (
              <div className="transition-all duration-300">
                <label htmlFor="profile-oldPassword" className="block text-[#E0E0E0] text-base font-medium mb-1">
                  Contraseña actual
                </label>
                <Input
                  id="profile-oldPassword"
                  name="oldPassword"
                  type="password"
                  value={formData.oldPassword}
                  onChange={handleChange}
                  placeholder="Contraseña actual"
                  autoComplete="current-password"
                  className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-4 text-base focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-colors"
                />
                {formErrors.oldPassword && (
                  <p role="alert" className="text-red-500 text-sm mt-1">
                    {formErrors.oldPassword}
                  </p>
                )}
              </div>
            )}
            <div>
              <label htmlFor="profile-bio" className="block text-[#E0E0E0] text-base font-medium mb-1">
                Bio
              </label>
              <Textarea
                id="profile-bio"
                name="bio"
                maxLength={TEXT_LIMITS.bio}
                value={formData.bio}
                onChange={handleChange}
                placeholder="Cuéntanos sobre ti..."
                className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-4 text-base focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-colors h-28 resize-none"
              />
              {formErrors.bio && (
                <p role="alert" className="text-red-500 text-sm mt-1">
                  {formErrors.bio}
                </p>
              )}
            </div>
            {user.role === "user" && (
              <>
                {user.coachId && (
                  <p id="profile-shared-notice" className="text-xs text-[#B0B0B0]">
                    Tu coach también ve y puede editar tus objetivos y notas.
                  </p>
                )}
                <div>
                  <label htmlFor="profile-goals" className="block text-[#E0E0E0] text-base font-medium mb-1">
                    Objetivos
                  </label>
                  <Input
                    id="profile-goals"
                    name="goals"
                    maxLength={TEXT_LIMITS.goals}
                    value={formData.goals}
                    onChange={handleChange}
                    describedBy={user.coachId ? "profile-shared-notice" : undefined}
                    placeholder="Fuerza, Resistencia, etc."
                    className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-4 text-base focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-colors"
                  />
                  {formErrors.goals && (
                    <p role="alert" className="text-red-500 text-sm mt-1">
                      {formErrors.goals}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="profile-notes" className="block text-[#E0E0E0] text-base font-medium mb-1">
                    Notas
                  </label>
                  <Textarea
                    id="profile-notes"
                    name="notes"
                    maxLength={TEXT_LIMITS.long}
                    value={formData.notes}
                    onChange={handleChange}
                    describedBy={user.coachId ? "profile-shared-notice" : undefined}
                    placeholder="Notas personales..."
                    className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-4 text-base focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-colors h-28 resize-none"
                  />
                  {formErrors.notes && (
                    <p role="alert" className="text-red-500 text-sm mt-1">
                      {formErrors.notes}
                    </p>
                  )}
                </div>
              </>
            )}
            <Button
              onClick={handleSubmit}
              disabled={saving}
              className="w-full bg-[#66BB6A] text-black active:bg-[#4CAF50]/80 rounded-lg py-3 px-5 text-base font-semibold border border-[#4CAF50] shadow-md disabled:bg-[#4CAF50]/90 disabled:opacity-80 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 min-h-12"
            >
              {saving ? (
                <SmallLoader />
              ) : (
                <>
                  <CheckIcon className="w-6 h-6" /> Guardar Cambios
                </>
              )}
            </Button>
          </div>
        </Card>

        {user.role === "user" && (
          <Card className="p-4 bg-[#252525] border-2 border-[#5DD4F7]/25 rounded-lg shadow-md mb-6">
            <h2 className="text-base font-semibold text-[#5DD4F7] mb-2">Programa coach</h2>
            <p className="text-sm text-[#B0B0B0] mb-4">
              ¿Quieres entrenar a otros? Envía tu solicitud y el equipo la revisará.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/become-coach")}
              className="w-full min-h-11 rounded-xl text-sm"
            >
              Solicitar ser coach
            </Button>
          </Card>
        )}

        <DeleteAccountSection isCoach={user.role === "coach"} />
      </div>
    </div>
  );
}
