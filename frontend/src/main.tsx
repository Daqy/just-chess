import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <div className="">
      <h1 className="text-7xl">Hello World</h1>
    </div>
  </StrictMode>,
);
