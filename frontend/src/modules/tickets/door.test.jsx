import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/renderWithProviders";
import { googleCalendarUrl } from "../events/data/calendar";
import NotificationBell from "../notifications/components/NotificationBell";
import { timeAgo } from "../notifications/data/timeAgo";
import TicketQrDialog from "./components/TicketQrDialog";
import CheckInPage from "./pages/CheckInPage";

// fake camera: keep the scan callback so a test can "show" a QR code
let fireScan;
vi.mock("qr-scanner", () => ({
  default: class {
    constructor(_video, onDecode) { fireScan = (data) => onDecode({ data }); }
    start() { return Promise.resolve(); }
    destroy() {}
  },
}));
vi.mock("./services/ticketsService", async (orig) => ({ ...(await orig()), checkIn: vi.fn(), doorSummary: vi.fn() }));
vi.mock("../events/services/eventsService", async (orig) => ({ ...(await orig()), getEvent: vi.fn() }));
vi.mock("../notifications/services/notificationsService", () => ({
  unreadCount: vi.fn(), listNotifications: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn(),
}));

const tickets = await import("./services/ticketsService");
const events = await import("../events/services/eventsService");
const notes = await import("../notifications/services/notificationsService");

const EVENT = { id: "e1", title: "Jazz Night", venue: "Kashi Art Cafe", city: "Kochi", description: "Live jazz",
  startsAt: "2026-12-14T13:30:00Z", endsAt: null };

beforeEach(() => vi.clearAllMocks());

describe("helpers", () => {
  it("builds a Google Calendar link with a 2 h default length", () => {
    const url = new URL(googleCalendarUrl(EVENT));
    expect(url.searchParams.get("dates")).toBe("20261214T133000Z/20261214T153000Z");
    expect(url.searchParams.get("location")).toBe("Kashi Art Cafe, Kochi");
  });

  it("formats time ago", () => {
    const now = new Date("2026-12-12T10:00:00Z").getTime();
    expect(timeAgo("2026-12-12T09:57:00Z", now)).toBe("3 min ago");
    expect(timeAgo("2026-12-12T07:00:00Z", now)).toBe("3 h ago");
    expect(timeAgo("2026-12-11T08:00:00Z", now)).toBe("Yesterday");
  });
});

describe("TicketQrDialog", () => {
  it("shows a QR code for the ticket", () => {
    renderWithProviders(<TicketQrDialog open ticket={{ qrToken: "signed-token-123" }} event={EVENT} holder="Neha Joseph" onClose={() => {}} />);
    expect(screen.getByTitle("Ticket QR code for Jazz Night")).toBeInTheDocument();
    expect(screen.getByText("Neha Joseph")).toBeInTheDocument();
  });
});

describe("CheckInPage", () => {
  const renderPage = () => renderWithProviders(<CheckInPage />,
    { path: "/host/events/e1/check-in", pattern: "/host/events/:id/check-in" });

  beforeEach(() => {
    events.getEvent.mockResolvedValue(EVENT);
    tickets.doorSummary.mockResolvedValue({ summary: { confirmed: 40, checkedIn: 12, notArrived: 28, noShows: null, started: false },
      recent: [{ id: "t9", name: "Arjun Pillai", checkedInAt: "2026-12-14T12:50:00Z" }] });
  });

  it("checks a guest in when a code is scanned, and ignores the same code straight after", async () => {
    tickets.checkIn.mockResolvedValue({ result: "checked_in", message: "Welcome, Neha Joseph", guest: { checkedInAt: "x" } });
    renderPage();
    expect(await screen.findByText("12 / 40")).toBeInTheDocument();
    expect(screen.getByText("Arjun Pillai")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Start scanning" }));
    fireScan("token-abc");
    expect(await screen.findByText("Welcome, Neha Joseph")).toBeInTheDocument();
    fireScan("token-abc");
    await waitFor(() => expect(tickets.checkIn).toHaveBeenCalledTimes(1));
    expect(tickets.checkIn).toHaveBeenCalledWith("e1", { token: "token-abc" });
  });

  it("tells the door when a ticket was already used or is invalid", async () => {
    tickets.checkIn
      .mockResolvedValueOnce({ result: "already_checked_in", message: "Neha Joseph is already checked in",
        guest: { checkedInAt: "2026-12-14T12:40:00Z" } })
      .mockRejectedValueOnce({ response: { data: { message: "That isn't an Evenza ticket" } } });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Start scanning" }));

    fireScan("used");
    expect(await screen.findByText("Neha Joseph is already checked in")).toBeInTheDocument();
    expect(screen.getByText(/Came in at/)).toBeInTheDocument();

    fireScan("forged");
    expect(await screen.findByText("That isn't an Evenza ticket")).toBeInTheDocument();
  });
});

describe("NotificationBell", () => {
  it("shows the unread count, lists notifications and marks all read", async () => {
    notes.unreadCount.mockResolvedValue(2);
    notes.listNotifications.mockResolvedValue({ unread: 2, notifications: [
      { id: 1, title: "A seat opened up at Jazz Night", body: "Pay by Sat 14 Dec", link: "/events/e1", readAt: null,
        createdAt: new Date().toISOString() },
      { id: 2, title: "You're going to Yoga", body: "", link: "/events/e2", readAt: "2026-12-01T00:00:00Z",
        createdAt: new Date().toISOString() },
    ] });
    notes.markAllRead.mockResolvedValue(2);
    renderWithProviders(<NotificationBell />);

    await userEvent.click(await screen.findByRole("button", { name: "Notifications, 2 unread" }));
    expect(await screen.findByText("A seat opened up at Jazz Night")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    expect(notes.markAllRead).toHaveBeenCalled();
  });
});
