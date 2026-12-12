import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/renderWithProviders";
import AppealDialog from "../auth/components/AppealDialog";
import AppealsPage from "./pages/AppealsPage";

vi.mock("./services/appealsService", () => ({ listAppeals: vi.fn(), decideAppeal: vi.fn() }));
vi.mock("../auth/services/authService", async (orig) => ({ ...(await orig()), appealStatus: vi.fn(), submitAppeal: vi.fn() }));

const admin = await import("./services/appealsService");
const auth = await import("../auth/services/authService");

beforeEach(() => vi.clearAllMocks());

describe("AppealDialog", () => {
  it("sends an appeal with the typed email and password", async () => {
    auth.appealStatus.mockResolvedValue({ banReason: "Cancelled too many events", appeal: null });
    auth.submitAppeal.mockResolvedValue({ status: "open" });
    renderWithProviders(<AppealDialog open email="vivek@evenza.dev" password="pw" onClose={() => {}} />);

    expect(await screen.findByText("Reason given: Cancelled too many events")).toBeInTheDocument();
    const send = screen.getByRole("button", { name: "Send appeal" });
    await userEvent.type(screen.getByLabelText("Why should the ban be lifted?"), "too short");
    expect(send).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Why should the ban be lifted?"), " — the venue flooded twice.");
    await userEvent.click(send);
    await waitFor(() => expect(auth.submitAppeal).toHaveBeenCalledWith({ email: "vivek@evenza.dev", password: "pw",
      message: "too short — the venue flooded twice." }));
    expect(await screen.findByText(/Appeal sent/)).toBeInTheDocument();
  });

  it("doesn't offer a second appeal while one is waiting", async () => {
    auth.appealStatus.mockResolvedValue({ banReason: "Spam", appeal: { status: "open", adminNote: null } });
    renderWithProviders(<AppealDialog open email="a@b.c" password="pw" onClose={() => {}} />);
    expect(await screen.findByText(/waiting for review/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send appeal" })).not.toBeInTheDocument();
  });
});

describe("AppealsPage", () => {
  it("unbans with a note", async () => {
    admin.listAppeals.mockResolvedValue({ open: 1, appeals: [{ id: "a1", userName: "Vivek Das", userEmail: "vivek@evenza.dev",
      banReason: "Cancelled too many events", status: "open", message: "The venue flooded twice.", createdAt: "2026-12-10T10:00:00Z" }] });
    admin.decideAppeal.mockResolvedValue({});
    renderWithProviders(<AppealsPage />, { auth: { user: { id: "adm", roles: ["admin"] } } });

    expect(await screen.findByText("The venue flooded twice.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Unban" }));
    await userEvent.type(screen.getByLabelText("Note to the user (optional)"), "Fair enough");
    await userEvent.click(screen.getAllByRole("button", { name: "Unban" }).at(-1));
    await waitFor(() => expect(admin.decideAppeal).toHaveBeenCalledWith("a1", true, "Fair enough"));
  });
});
