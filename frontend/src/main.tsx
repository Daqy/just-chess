import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { Provider } from "react-redux";
import { persistor, store } from "./stores";
import { PersistGate } from "redux-persist/integration/react";
import Router from "./router";
import Layout from "@components/layout";
// import Game from "./game";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <Router defaultLayout={<Layout />} />
      </PersistGate>
    </Provider>
  </StrictMode>,
);
