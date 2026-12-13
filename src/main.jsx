import React from "react";
import ReactDOM from "react-dom/client";
import { installStorageShim } from "./services/storageShim.js";
import App from "./App.jsx";
import ErrorBoundary from "./components/common/ErrorBoundary.jsx";
import "./styles/base.css";
import "./styles/animations.css";
import "./styles/density.css";
import "./styles/selection.css";
import "./styles/profile.css";
import "./styles/lyria.css";
import "./lyria-ai/lyria-ai.css";

installStorageShim();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
