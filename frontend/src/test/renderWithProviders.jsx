import { ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { AuthContext } from "../context/authContextObject";
import theme from "../theme";

/**
 * Renders `ui` at `path` with a fake auth context.
 * `routes` lets a test add destination pages to assert redirects.
 */
export function renderWithProviders(ui, { auth = {}, path = "/", routes = [] } = {}) {
  const authValue = {
    user: null,
    status: "anonymous",
    sessionExpired: false,
    login: async () => {},
    register: async () => {},
    logout: async () => {},
    dismissSessionExpired: () => {},
    ...auth,
  };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path={path.split("?")[0]} element={ui} />
              {routes.map(([p, el]) => <Route key={p} path={p} element={el} />)}
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}
