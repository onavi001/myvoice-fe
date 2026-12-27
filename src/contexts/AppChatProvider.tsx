import { useMemo, useState, type ReactNode } from "react";
import { AppChatContext } from "./AppChatContext";

export function AppChatProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const value = useMemo(() => ({ open, setOpen }), [open]);
  return <AppChatContext.Provider value={value}>{children}</AppChatContext.Provider>;
}
