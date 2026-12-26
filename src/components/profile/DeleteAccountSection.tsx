import { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { AppDispatch } from "../../store";
import { DeleteAccountConfirmation, deleteAccount, logout } from "../../store/userSlice";
import { googleSignInAvailable } from "../../utils/googleIdentity";
import Button from "../Button";
import GoogleSignInButton from "../GoogleSignInButton";
import Card from "../Card";
import Input from "../Input";
import Modal from "../Modal";
import { SmallLoader } from "../Loader";

type Props = {
  /** Un coach debe saber que sus clientes quedarán sin coach. */
  isCoach: boolean;
};

/**
 * Borrar la cuenta desde la app (Google Play lo exige), confirmando con la contraseña o, si la cuenta se creó con
 * Google y no tiene contraseña conocida, volviendo a elegir la cuenta de Google.
 */
export default function DeleteAccountSection({ isCoach }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const close = () => {
    if (deleting) return;
    setOpen(false);
    setPassword("");
    setError(null);
  };

  const confirm = async () => {
    if (!password) {
      setError("Escribe tu contraseña para confirmar");
      return;
    }
    await remove({ password });
  };

  const remove = async (confirmation: DeleteAccountConfirmation) => {
    if (deleting) return;
    setError(null);
    setDeleting(true);
    try {
      await dispatch(deleteAccount(confirmation)).unwrap();
      dispatch(logout());
      navigate("/login", { replace: true });
    } catch (err) {
      setError((err as { message?: string } | null)?.message || "No se pudo eliminar la cuenta");
      setDeleting(false);
    }
  };

  return (
    <Card className="p-4 bg-[#252525] border-2 border-[#EF5350]/40 rounded-lg shadow-md mb-6">
      <h2 className="text-base font-semibold text-[#FF8A80] mb-2">Eliminar cuenta</h2>
      <p className="text-sm text-[#B0B0B0] mb-4">
        Se borran tu cuenta, tus rutinas, tu progreso y el resto de tus datos. No se puede deshacer.
      </p>
      <Button
        type="button"
        variant="outlineDanger"
        onClick={() => setOpen(true)}
        className="w-full min-h-11 rounded-xl text-sm"
      >
        Eliminar mi cuenta
      </Button>

      <Modal isOpen={open} onClose={close} labelledBy="delete-account-title">
        <h3 id="delete-account-title" className="text-lg font-semibold text-[#FF8A80] mb-3">
          ¿Eliminar tu cuenta?
        </h3>
        <p className="text-sm text-[#D0D0D0] mb-2">
          Se borrarán para siempre tu cuenta, tus rutinas, tu progreso, tu uso de IA y tus comentarios.
        </p>
        {isCoach && (
          <p className="text-sm text-[#D0D0D0] mb-2">
            Tus clientes quedarán sin coach, pero conservarán las rutinas que les asignaste.
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void confirm();
          }}
        >
          <label htmlFor="delete-account-password" className="block text-sm font-medium text-[#E0E0E0] mt-3 mb-1">
            Contraseña actual
          </label>
          <Input
            id="delete-account-password"
            name="delete-account-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            disabled={deleting}
            className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] rounded-lg p-3 text-base"
          />
          {googleSignInAvailable() && (
            <div className="mt-4 space-y-2">
              <p className="text-center text-xs text-[#B0B0B0]">¿Entraste con Google? Confirma con Google:</p>
              <GoogleSignInButton onCredential={(googleIdToken) => void remove({ googleIdToken })} />
            </div>
          )}
          {error && (
            <p role="alert" className="text-red-500 text-sm mt-2">
              {error}
            </p>
          )}
          <div className="flex gap-2 mt-4">
            <Button type="button" variant="secondary" onClick={close} disabled={deleting} className="flex-1 min-h-11">
              Cancelar
            </Button>
            <Button type="submit" variant="danger" disabled={deleting} className="flex-1 min-h-11">
              {deleting ? <SmallLoader /> : "Eliminar definitivamente"}
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}
