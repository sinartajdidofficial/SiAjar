import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import Landing from "./pages/Landing";
import "./index.css";

registerSW({ immediate: true });

createRoot(document.getElementById("root")!).render(<Landing />);
