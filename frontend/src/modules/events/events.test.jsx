import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/renderWithProviders";
import theme from "../../theme";
import { ChecksReport } from "./components/EventBits";
import EventFormPage from "./pages/EventFormPage";
import { mapEvent } from "./services/eventsService";

vi.mock("./services/eventsService", async (orig) => ({
  ...(await orig()),
  createEvent: vi.fn(),
}));

describe("mapEvent", () => {
  it("turns the API shape into the UI shape", () => {
    const e = mapEvent({
      id: "1", title: "Jazz", starts_at: "2026-12-14T13:00:00Z", is_paid: true, price: "499.00", status: "pending",
      checks: [{ rule_code: "account_age", passed: false, message: "Account is 2 days old (needs 7)" }],
      checks_passed: 9, checks_total: 10,
    });
    expect(e.startsAt).toBe("2026-12-14T13:00:00Z");
    expect(e.price).toBe(499);
    expect(e.checks[0]).toMatchObject({ code: "account_age", passed: false });
    expect(e.checksPassed).toBe(9);
  });
});

describe("ChecksReport", () => {
  it("lists failed checks first with their reasons", () => {
    render(
      <ThemeProvider theme={theme}>
        <ChecksReport checks={[
          { code: "content", passed: true, message: "Text looks fine" },
          { code: "account_age", passed: false, message: "Account is 2 days old (needs 7)" },
        ]} />
      </ThemeProvider>,
    );
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Account age — Account is 2 days old (needs 7)");
    expect(items[1]).toHaveTextContent("Content — Text looks fine");
    expect(screen.getByRole("img", { name: "1 of 2 checks" })).toBeInTheDocument();
  });
});

describe("EventFormPage", () => {
  it("checks the form before saving", async () => {
    const { createEvent } = await import("./services/eventsService");
    renderWithProviders(<EventFormPage />, { path: "/host/events/new", auth: { user: { roles: ["creator"] } } });

    await userEvent.click(screen.getByRole("button", { name: "Save draft" }));
    expect(screen.getByText("Give it a title (at least 3 characters).")).toBeInTheDocument();
    expect(screen.getByText("Pick a start date and time.")).toBeInTheDocument();
    expect(screen.getByText("How many people can come?")).toBeInTheDocument();
    expect(createEvent).not.toHaveBeenCalled();
  });

  it("asks for a price only when the event is paid", async () => {
    renderWithProviders(<EventFormPage />, { path: "/host/events/new" });
    expect(screen.queryByLabelText(/ticket price/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("Paid event"));
    expect(screen.getByLabelText(/ticket price/i)).toBeInTheDocument();
  });
});
