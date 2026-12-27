import { combineReducers, configureStore } from "@reduxjs/toolkit";
import routineReducer from "./routineSlice";
import progressReducer from "./progressSlice";
import userReducer from "./userSlice";
import coachReducer from "./coachSlice";
import userManagementReducer from "./userManagementSlice";
import trainingProfileReducer from "./trainingProfileSlice";
import challengeReducer from "./challengeSlice";
import offlineReducer from "./offlineSlice";
import { sessionPersistence } from "./sessionPersistence";
import { setUnauthorizedHandler } from "../utils/apiClient";
import { logout } from "./userSlice";

const appReducer = combineReducers({
  routine: routineReducer,
  progress: progressReducer,
  user: userReducer,
  coach: coachReducer,
  userManagement: userManagementReducer,
  trainingProfile: trainingProfileReducer,
  challenge: challengeReducer,
  offline: offlineReducer,
});

export type RootState = ReturnType<typeof appReducer>;

// Al cerrar sesión se descartan los datos de la cuenta (rutinas, progreso, coach…) para que
// la siguiente cuenta que entre sin recargar no vea los del usuario anterior.
const rootReducer: typeof appReducer = (state, action) =>
  appReducer(logout.match(action) && state ? { user: state.user } : state, action);

export const setupStore = (preloadedState?: Partial<RootState>) =>
  configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(sessionPersistence.middleware),
  });

export const store = setupStore();

// Un 401 con token significa que la sesión ya no vale: se cierra y las rutas protegidas llevan al login.
setUnauthorizedHandler(() => {
  if (store.getState().user.token) store.dispatch(logout());
});

export type AppDispatch = typeof store.dispatch;
