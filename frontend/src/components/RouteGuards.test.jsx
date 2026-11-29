import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { AuthContext } from "../context/authContextObject";
import { PublicOnly, RequireAuth } from "./RouteGuards";

function renderAt(path, user) {
  return render(
    <AuthContext.Provider value={{ user }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<p>login page</p>} />
          <Route path="/home" element={<p>joiner home</p>} />
          <Route element={<PublicOnly />}>
            <Route path="/register" element={<p>register page</p>} />
          </Route>
          <Route element={<RequireAuth roles={["admin"]} />}>
            <Route path="/admin" element={<p>admin area</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe("route guards", () => {
  it("sends logged-out users to login", () => {
    renderAt("/admin", null);
    expect(screen.getByText("login page")).toBeInTheDocument();
  });

  it("sends users without the role to their own home", () => {
    renderAt("/admin", { roles: ["joiner"] });
    expect(screen.getByText("joiner home")).toBeInTheDocument();
  });

  it("lets admins in", () => {
    renderAt("/admin", { roles: ["admin"] });
    expect(screen.getByText("admin area")).toBeInTheDocument();
  });

  it("keeps logged-in users off the register page", () => {
    renderAt("/register", { roles: ["joiner"] });
    expect(screen.getByText("joiner home")).toBeInTheDocument();
  });
});
