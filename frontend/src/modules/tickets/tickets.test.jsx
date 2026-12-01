import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/renderWithProviders";
import CancelEventDialog from "../events/components/CancelEventDialog";
import JoinPanel from "./components/JoinPanel";
import { formatLeft } from "./data/ticketOptions";
import { mapTicket } from "./services/ticketsService";

vi.mock("./services/ticketsService", async (orig) => ({
  ...(await orig()),
  getAvailability: vi.fn(),
  joinEvent: vi.fn(),
  leaveEvent: vi.fn(),
  payTicket: vi.fn(),
}));
vi.mock("../events/services/eventsService", async (orig) => ({ ...(await orig()), cancelPreview: vi.fn() }));

const svc = await import("./services/ticketsService");
const eventsSvc = await import("../events/services/eventsService");

const inDays = (d) => new Date(Date.now() + d * 86400000).toISOString();
const EVENT = { id: "e1", title: "Jazz Night", status: "approved", startsAt: inDays(5), isPaid: false, price: null,
  currency: "INR", creatorId: "host-1" };
const seats = (over = {}) => ({ capacity: 10, taken: 4, left: 6, waitlist: 0, ...over });
const asJoiner = { auth: { user: { id: "me", roles: ["joiner"] } } };

beforeEach(() => vi.clearAllMocks());

describe("mapTicket", () => {
  it("maps the API shape and the nested event", () => {
    const t = mapTicket({ id: "t1", event_id: "e1", status: "waitlisted", waitlist_position: 3, refund_due: false,
      event: { id: "e1", title: "Jazz", is_paid: true, price: "499.00", starts_at: "2026-12-14T13:00:00Z" } });
    expect(t).toMatchObject({ id: "t1", status: "waitlisted", waitlistPosition: 3, refundDue: false });
    expect(t.event).toMatchObject({ title: "Jazz", price: 499 });
  });
});

describe("formatLeft", () => {
  it("reads naturally", () => {
    expect(formatLeft(9 * 60000)).toBe("9 min");
    expect(formatLeft(150 * 60000)).toBe("2 h 30 min");
    expect(formatLeft(24 * 3600000)).toBe("24 h");
  });
});

describe("JoinPanel", () => {
  it("joins a free event", async () => {
    svc.getAvailability.mockResolvedValue({ availability: seats(), myTicket: null });
    svc.joinEvent.mockResolvedValue({ ticket: {}, message: "You're going" });
    renderWithProviders(<JoinPanel event={EVENT} />, asJoiner);

    await userEvent.click(await screen.findByRole("button", { name: "Join event" }));
    expect(svc.joinEvent).toHaveBeenCalledWith("e1");
    expect(screen.getByText("6 seats left")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "4 of 10 seats taken" })).toBeInTheDocument();
  });

  it("offers the waitlist when the event is full", async () => {
    svc.getAvailability.mockResolvedValue({ availability: seats({ taken: 10, left: 0, waitlist: 2 }), myTicket: null });
    renderWithProviders(<JoinPanel event={EVENT} />, asJoiner);
    expect(await screen.findByRole("button", { name: "Join the waitlist" })).toBeInTheDocument();
    expect(screen.getByText("Full · 2 on the waitlist")).toBeInTheDocument();
  });

  it("shows the price on paid events and a pay button while the seat is held", async () => {
    const paid = { ...EVENT, isPaid: true, price: 499 };
    svc.getAvailability.mockResolvedValue({ availability: seats(), myTicket: {
      id: "t1", status: "pending_payment", heldUntil: new Date(Date.now() + 9 * 60000).toISOString() } });
    svc.payTicket.mockResolvedValue({ ticket: {}, message: "Payment received" });
    renderWithProviders(<JoinPanel event={paid} />, asJoiner);

    expect(await screen.findByText("Seat held for 9 min")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Pay ₹499/ }));
    expect(svc.payTicket).toHaveBeenCalledWith("t1");
  });

  it("shows the place in line and lets you leave with a reason", async () => {
    svc.getAvailability.mockResolvedValue({ availability: seats({ left: 0 }), myTicket: {
      id: "t1", status: "waitlisted", waitlistPosition: 2 } });
    svc.leaveEvent.mockResolvedValue({});
    renderWithProviders(<JoinPanel event={EVENT} />, asJoiner);

    expect(await screen.findByText(/You're #2 in line/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Leave the waitlist" }));
    await userEvent.type(screen.getByLabelText("Reason (optional)"), "Plans changed");
    await userEvent.click(screen.getByRole("button", { name: "Leave waitlist" }));
    await waitFor(() => expect(svc.leaveEvent).toHaveBeenCalledWith("e1", "Plans changed"));
  });

  it("doesn't offer joining to the host", async () => {
    svc.getAvailability.mockResolvedValue({ availability: seats(), myTicket: null });
    renderWithProviders(<JoinPanel event={EVENT} />, { auth: { user: { id: "host-1", roles: ["creator"] } } });
    expect(await screen.findByText("You're hosting this event.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Join event" })).not.toBeInTheDocument();
  });
});

describe("CancelEventDialog", () => {
  const terms = (over = {}) => ({ hoursLeft: 30.2, feePercent: 75, fee: 1125, currency: "INR", paidSeats: 3, attendees: 5,
    cancellations: 1, warning: null, flagged: false, ...over });

  it("shows the late fee before the host confirms", async () => {
    eventsSvc.cancelPreview.mockResolvedValue(terms());
    const onConfirm = vi.fn();
    renderWithProviders(<CancelEventDialog eventId="e1" open onClose={() => {}} onConfirm={onConfirm} />);

    expect(await screen.findByText(/75% of the ticket price × 3 paid tickets/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Reason/), "Venue flooded");
    await userEvent.click(screen.getByRole("button", { name: /Cancel and pay/ }));
    expect(onConfirm).toHaveBeenCalledWith("Venue flooded");
  });

  it("warns on the 2nd cancellation and has no fee when early", async () => {
    eventsSvc.cancelPreview.mockResolvedValue(terms({ hoursLeft: 200, feePercent: 0, fee: 0, paidSeats: 0, cancellations: 2,
      warning: "This is your 2nd cancellation in 90 days." }));
    renderWithProviders(<CancelEventDialog eventId="e1" open onClose={() => {}} onConfirm={() => {}} />);

    expect(await screen.findByText("This is your 2nd cancellation in 90 days.")).toBeInTheDocument();
    expect(screen.queryByText(/late cancellation fee/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel event" })).toBeEnabled();
  });
});
