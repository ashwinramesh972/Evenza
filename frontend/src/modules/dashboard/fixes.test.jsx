import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/renderWithProviders";
import CommunityPage from "../community/pages/CommunityPage";
import { formatMoney, formatPrice } from "../events/data/eventOptions";
import JoinerHome from "./pages/JoinerHome";

vi.mock("../tickets/services/ticketsService", async (orig) => ({ ...(await orig()), myTickets: vi.fn() }));
vi.mock("../community/services/communityService", async (orig) => ({
  ...(await orig()), getFeed: vi.fn(), getComments: vi.fn(), addComment: vi.fn(), createPost: vi.fn(),
}));
vi.mock("../events/services/eventsService", async (orig) => ({ ...(await orig()), browseEvents: vi.fn() }));
vi.mock("../../services/api", async (orig) => ({ ...(await orig()), refreshAccessToken: vi.fn() }));

const tickets = await import("../tickets/services/ticketsService");
const community = await import("../community/services/communityService");
const events = await import("../events/services/eventsService");
const api = await import("../../services/api");
const auth = await import("../auth/services/authService");

const ME = { auth: { user: { id: "me", fullName: "Neha Joseph", roles: ["joiner"] } } };
const event = (title) => ({ id: title, title, startsAt: "2026-12-20T13:30:00Z", venue: "Kashi Art Cafe", city: "Kochi" });

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe("money", () => {
  it("keeps paise only when there are some", () => {
    expect(formatMoney(262.5)).toBe("₹262.50");
    expect(formatMoney(350)).toBe("₹350");
    expect(formatPrice({ isPaid: true, price: 499 })).toBe("₹499");
    expect(formatPrice({ isPaid: false })).toBe("Free");
  });
});

describe("attendee home", () => {
  it("shows real tickets and waitlist spots", async () => {
    tickets.myTickets.mockResolvedValue({ tickets: [
      { id: "t1", status: "confirmed", event: event("Fort Kochi Jazz Night") },
      { id: "t2", status: "waitlisted", waitlistPosition: 3, event: event("Sunrise Yoga") },
    ] });
    renderWithProviders(<JoinerHome />, ME);
    expect(await screen.findByText("Fort Kochi Jazz Night")).toBeInTheDocument();
    expect(screen.getByText("Waitlist #3")).toBeInTheDocument();
    expect(screen.getByText("1 upcoming event · 1 on a waitlist")).toBeInTheDocument();
    expect(tickets.myTickets).toHaveBeenCalledWith(expect.objectContaining({ status: ["confirmed", "pending_payment", "waitlisted"] }));
  });

  it("links to browsing when there's nothing yet", async () => {
    tickets.myTickets.mockResolvedValue({ tickets: [] });
    renderWithProviders(<JoinerHome />, ME);
    expect(await screen.findByRole("link", { name: "Browse events" })).toHaveAttribute("href", "/events");
  });
});

describe("community thread", () => {
  it("stays open after you comment", async () => {
    const post = { id: "p1", userId: "u2", userName: "Arjun", body: "Ride from Edappally?", event: null,
      createdAt: new Date().toISOString(), editedAt: null, likes: 0, liked: false };
    community.getFeed
      .mockResolvedValueOnce({ posts: [{ ...post, comments: 0 }], pagination: { total_pages: 1 } })
      .mockResolvedValue({ posts: [{ ...post, comments: 1 }], pagination: { total_pages: 1 } });
    community.getComments.mockResolvedValueOnce([])
      .mockResolvedValue([{ id: "c1", userId: "me", userName: "Neha", body: "I can drive", createdAt: new Date().toISOString() }]);
    community.addComment.mockResolvedValue({});
    events.browseEvents.mockResolvedValue({ events: [] });
    renderWithProviders(<CommunityPage />, ME);

    await userEvent.click(await screen.findByRole("button", { name: "0 comments" }));
    await userEvent.type(screen.getByLabelText("Write a comment"), "I can drive");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("I can drive", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "1 comment" })).toHaveAttribute("aria-expanded", "true");
  });
});

describe("session restore", () => {
  it("doesn't call refresh when this browser never logged in", async () => {
    await expect(auth.restoreSession()).rejects.toThrow();
    expect(api.refreshAccessToken).not.toHaveBeenCalled();
  });

  it("tries refresh after a login, and forgets the hint when it fails", async () => {
    localStorage.setItem("evenza.session", "1");
    api.refreshAccessToken.mockRejectedValueOnce(new Error("401"));
    await expect(auth.restoreSession()).rejects.toThrow();
    expect(api.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("evenza.session")).toBeNull();
  });
});
