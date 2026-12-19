import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "../../shared/session";
import { AdminApp } from "./App";
import "../../../packages/ui/src/styles.css";
import "./admin.css";
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15_000 } },
});
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter basename="/admin">
        <SessionProvider>
          <AdminApp />
        </SessionProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
