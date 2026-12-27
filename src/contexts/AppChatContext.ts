import { createContext, useContext } from "react";

export type AppChatValue = { open: boolean; setOpen: (open: boolean) => void };

/** Si el chat con el Coach IA está abierto: lo abre la pestaña y lo muestra el layout. */
export const AppChatContext = createContext<AppChatValue>({ open: false, setOpen: () => {} });

export function useAppChat(): AppChatValue {
  return useContext(AppChatContext);
}
