import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App";
import "./styles/main.css";

const container = document.getElementById("root")!;
if (container.hasChildNodes()) {
  hydrateRoot(
    container,
    <StrictMode>
      <App snapshot />
    </StrictMode>,
  );
} else {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  if (import.meta.env.DEV) {
    void import("./interactions");
    void import("./robot/start").then(({ startCharacter }) => {
      const mount = () => {
        if (document.querySelector(".companion")) startCharacter();
        else requestAnimationFrame(mount);
      };
      mount();
    });
  }
}
