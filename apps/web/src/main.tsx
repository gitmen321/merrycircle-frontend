import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "../../shared/session";
import { App } from "./App";
import "../../../packages/ui/src/styles.css";
import "./mobile.css";
import "./user-auth.css";
import { registerPwa } from "./pwa";
import "./installPrompt";
registerPwa();
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 20_000 } },
});
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <SessionProvider>
          <App />
        </SessionProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
