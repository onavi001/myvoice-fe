import { combineReducers, configureStore } from "@reduxjs/toolkit";
import routineReducer from "./routineSlice";
import progressReducer from "./progressSlice";
import userReducer from "./userSlice";
import coachReducer from "./coachSlice";
import userManagementReducer from "./userManagementSlice";
import trainingProfileReducer from "./trainingProfileSlice";
import { sessionPersistence } from "./sessionPersistence";

const rootReducer = combineReducers({
  routine: routineReducer,
  progress: progressReducer,
  user: userReducer,
  coach: coachReducer,
  userManagement: userManagementReducer,
  trainingProfile: trainingProfileReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export const setupStore = (preloadedState?: Partial<RootState>) =>
  configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(sessionPersistence.middleware),
  });

export const store = setupStore();

export type AppDispatch = typeof store.dispatch;
