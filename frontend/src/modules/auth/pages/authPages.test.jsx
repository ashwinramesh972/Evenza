import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../../test/renderWithProviders";
import LoginPage from "./LoginPage";
import RegisterPage from "./RegisterPage";

describe("LoginPage", () => {
  it("shows field errors without calling the API", async () => {
    const login = vi.fn();
    renderWithProviders(<LoginPage />, { auth: { login }, path: "/login" });

    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(screen.getByText("Enter your email.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it("logs in and sends a creator to their dashboard", async () => {
    const login = vi.fn().mockResolvedValue({ roles: ["creator"] });
    renderWithProviders(<LoginPage />, {
      auth: { login },
      path: "/login",
      routes: [["/host", <p key="h">host dashboard</p>]],
    });

    await userEvent.type(screen.getByLabelText("Email"), "maya@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "pass1234");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(login).toHaveBeenCalledWith({ email: "maya@example.com", password: "pass1234" });
    expect(await screen.findByText("host dashboard")).toBeInTheDocument();
  });

  it("shows the server's message and ban reason", async () => {
    const login = vi.fn().mockRejectedValue({
      response: { status: 403, data: { message: "This account has been banned", data: { reason: "spam" } } },
    });
    renderWithProviders(<LoginPage />, { auth: { login }, path: "/login" });

    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Password"), "whatever1");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText(/banned. Reason: spam/)).toBeInTheDocument();
  });
});

describe("RegisterPage", () => {
  it("registers as a host when that option is picked", async () => {
    const register = vi.fn().mockResolvedValue({ roles: ["creator"] });
    renderWithProviders(<RegisterPage />, {
      auth: { register },
      path: "/register",
      routes: [["/host", <p key="h">host dashboard</p>]],
    });

    await userEvent.click(screen.getByRole("button", { name: /host events/i }));
    await userEvent.type(screen.getByLabelText("Full name"), "Maya Nair");
    await userEvent.type(screen.getByLabelText("Email"), "maya@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "pass1234");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(register).toHaveBeenCalledWith({
      fullName: "Maya Nair", email: "maya@example.com", password: "pass1234", role: "creator",
    });
    expect(await screen.findByText("host dashboard")).toBeInTheDocument();
  });

  it("puts server-side field errors on the right fields", async () => {
    const register = vi.fn().mockRejectedValue({
      response: { status: 422, data: { message: "Validation failed", data: { email: ["Not a valid email address."] } } },
    });
    renderWithProviders(<RegisterPage />, { auth: { register }, path: "/register" });

    await userEvent.type(screen.getByLabelText("Full name"), "Maya");
    await userEvent.type(screen.getByLabelText("Email"), "maya@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "pass1234");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Not a valid email address.")).toBeInTheDocument();
  });

  it("rejects a weak password before sending", async () => {
    const register = vi.fn();
    renderWithProviders(<RegisterPage />, { auth: { register }, path: "/register" });

    await userEvent.type(screen.getByLabelText("Full name"), "Maya");
    await userEvent.type(screen.getByLabelText("Email"), "maya@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "12345678");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByText("Mix letters with numbers or symbols.")).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });
});
