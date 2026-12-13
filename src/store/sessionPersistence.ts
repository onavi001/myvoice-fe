import { createListenerMiddleware } from "@reduxjs/toolkit";
import { clearAuthToken, saveAuthToken } from "../utils/tokenStorage";
import { clearAccountLocalData } from "../utils/accountStorage";
import { persistUserCache } from "./userSlice";
import type { IUser } from "../models/Users";

type SessionState = { user: { token: string | null; user: IUser | null } };

/**
 * Sincroniza la sesión con el almacenamiento fuera de los reducers (que deben ser puros):
 * token → localStorage (tokenStorage) y usuario → sessionStorage. Solo escribe cuando cambió.
 */
export const sessionPersistence = createListenerMiddleware();

sessionPersistence.startListening({
  predicate: (_action, current, previous) => {
    const now = (current as SessionState).user;
    const before = (previous as SessionState).user;
    return now.token !== before.token || now.user !== before.user;
  },
  effect: (_action, api) => {
    const now = (api.getState() as SessionState).user;
    const before = (api.getOriginalState() as SessionState).user;
    if (now.token !== before.token) {
      if (now.token) saveAuthToken(now.token);
      else {
        // El token pasó a null: se cerró sesión.
        clearAuthToken();
        clearAccountLocalData();
      }
    }
    if (now.user !== before.user) persistUserCache(now.user);
  },
});
