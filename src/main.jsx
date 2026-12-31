import React from "react";
import { createRoot } from "react-dom/client";
import VesperBrowser from "./components/VesperBrowser.jsx";

const root = document.getElementById("root");
if (!root) throw new Error("Vesper root mount element is missing.");

createRoot(root).render(
  <React.StrictMode>
    <VesperBrowser initialWorkspace="personal" />
  </React.StrictMode>
);
