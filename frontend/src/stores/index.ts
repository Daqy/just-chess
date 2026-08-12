import { configureStore, combineReducers } from "@reduxjs/toolkit";
import user from "./user";
import alert from "./alert";

import storageModule from "redux-persist/lib/storage";

const storage = storageModule?.default;

import {
  persistReducer,
  persistStore,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from "redux-persist";
// import thunk from "redux-thunk";

const persistConfig = {
  key: "root",
  storage,
};

const rootReducer = combineReducers({
  user: persistReducer(persistConfig, user),
  alerts: persistReducer(persistConfig, alert),
});

export type RootState = ReturnType<typeof rootReducer>;

// const persistedReducer = persistReducer(persistConfig, user);

export const store = configureStore({
  reducer: rootReducer,
  devTools: true,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

export const persistor = persistStore(store);
