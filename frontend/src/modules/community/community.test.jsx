import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/renderWithProviders";
import AboutForm from "../profile/components/AboutForm";
import HostProfilePage from "../profile/pages/HostProfilePage";
import ReviewsSection from "../reviews/components/ReviewsSection";
import PostCard from "./components/PostCard";
import CommunityPage from "./pages/CommunityPage";

vi.mock("./services/communityService", async (orig) => ({
  ...(await orig()), getFeed: vi.fn(), createPost: vi.fn(), setLike: vi.fn(), getComments: vi.fn(), addComment: vi.fn(),
  deletePost: vi.fn(), editPost: vi.fn(), deleteComment: vi.fn(),
}));
vi.mock("../reviews/services/reviewsService", () => ({
  listReviews: vi.fn(), createReview: vi.fn(), updateReview: vi.fn(), deleteReview: vi.fn(),
}));
vi.mock("../profile/services/profileService", () => ({
  getMyProfile: vi.fn(), updateMyProfile: vi.fn(), getPublicProfile: vi.fn(),
}));
vi.mock("../events/services/eventsService", async (orig) => ({ ...(await orig()), browseEvents: vi.fn() }));

const community = await import("./services/communityService");
const reviews = await import("../reviews/services/reviewsService");
const profiles = await import("../profile/services/profileService");
const events = await import("../events/services/eventsService");

const ME = { auth: { user: { id: "me", fullName: "Neha Joseph", roles: ["joiner"] } } };
const POST = { id: "p1", userId: "u2", userName: "Arjun Pillai", body: "Who's going to the jazz night?", event: null,
  createdAt: new Date().toISOString(), editedAt: null, likes: 2, comments: 1, liked: false };
const emptySummary = { average: null, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };

beforeEach(() => vi.clearAllMocks());

describe("PostCard", () => {
  it("likes straight away and keeps the server's count", async () => {
    community.setLike.mockResolvedValue({ likes: 3, liked: true });
    renderWithProviders(<PostCard post={POST} />, ME);
    await userEvent.click(screen.getByRole("button", { name: "Like" }));
    expect(community.setLike).toHaveBeenCalledWith("p1", true);
    expect(await screen.findByRole("button", { name: "Unlike" })).toHaveTextContent("3");
  });

  it("opens comments and adds one", async () => {
    community.getComments.mockResolvedValue([{ id: "c1", userId: "u3", userName: "Sara", body: "Me!", createdAt: new Date().toISOString() }]);
    community.addComment.mockResolvedValue({});
    renderWithProviders(<PostCard post={POST} />, ME);
    await userEvent.click(screen.getByRole("button", { name: "1 comment" }));
    expect(await screen.findByText("Me!")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Write a comment"), "Count me in");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(community.addComment).toHaveBeenCalledWith("p1", "Count me in"));
  });

  it("shows edit and delete only on your own posts", async () => {
    const { unmount } = renderWithProviders(<PostCard post={POST} />, ME);
    expect(screen.queryByRole("button", { name: "Post options" })).not.toBeInTheDocument();
    unmount();
    renderWithProviders(<PostCard post={{ ...POST, userId: "me" }} />, ME);
    await userEvent.click(screen.getByRole("button", { name: "Post options" }));
    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
  });
});

describe("CommunityPage", () => {
  it("posts from the composer", async () => {
    community.getFeed.mockResolvedValue({ posts: [POST], pagination: { total_pages: 1 } });
    community.createPost.mockResolvedValue({});
    events.browseEvents.mockResolvedValue({ events: [] });
    renderWithProviders(<CommunityPage />, ME);
    expect(await screen.findByText("Who's going to the jazz night?")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("New post"), "Great yoga session today");
    await userEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(community.createPost).toHaveBeenCalledWith({ body: "Great yoga session today", eventId: undefined }));
  });
});

describe("ReviewsSection", () => {
  it("lets an attendee rate the event", async () => {
    reviews.listReviews.mockResolvedValue({ summary: emptySummary, reviews: [], myReview: null, cannotReview: null });
    reviews.createReview.mockResolvedValue({});
    renderWithProviders(<ReviewsSection eventId="e1" />, ME);
    expect(await screen.findByText("How was it?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "4 Stars" })); // MUI hides the star inputs from pointer events
    await userEvent.click(screen.getByRole("button", { name: "Post review" }));
    await waitFor(() => expect(reviews.createReview).toHaveBeenCalledWith("e1", { rating: 4, comment: "" }));
  });

  it("says why you can't review, and shows the summary", async () => {
    reviews.listReviews.mockResolvedValue({
      summary: { average: 4.5, count: 2, distribution: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 } },
      reviews: [{ id: "r1", userId: "u2", userName: "Arjun", rating: 5, comment: "Loved it", createdAt: "2026-12-10T10:00:00Z" }],
      myReview: null, cannotReview: "Only people who went can review",
    });
    renderWithProviders(<ReviewsSection eventId="e1" />, ME);
    expect(await screen.findByText("4.5")).toBeInTheDocument();
    expect(screen.getByText("Loved it")).toBeInTheDocument();
    expect(screen.queryByText("How was it?")).not.toBeInTheDocument();
  });
});

describe("profiles", () => {
  it("saves bio and city", async () => {
    profiles.getMyProfile.mockResolvedValue({ bio: "", city: "" });
    profiles.updateMyProfile.mockResolvedValue({ bio: "Jazz fan", city: "Kochi" });
    renderWithProviders(<AboutForm />, ME);
    await userEvent.type(await screen.findByLabelText("Bio"), "Jazz fan");
    await userEvent.type(screen.getByLabelText("City"), "Kochi");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(profiles.updateMyProfile).toHaveBeenCalledWith({ bio: "Jazz fan", city: "Kochi" });
  });

  it("shows a host's page with rating and events", async () => {
    profiles.getPublicProfile.mockResolvedValue({ displayName: "Maya Nair", bio: "I run jazz nights", city: "Kochi",
      memberSince: "2026-11-01T00:00:00Z", eventsHosted: 4, rating: { average: 4.3, count: 12 },
      upcoming: [{ id: "e1", title: "Fort Kochi Jazz Night", startsAt: "2026-12-20T13:30:00Z", city: "Kochi", isPaid: false }], past: [] });
    renderWithProviders(<HostProfilePage />, { ...ME, path: "/hosts/h1", pattern: "/hosts/:id" });
    expect(await screen.findByRole("heading", { name: "Maya Nair" })).toBeInTheDocument();
    expect(screen.getByText("4.3")).toBeInTheDocument();
    expect(screen.getByText("Fort Kochi Jazz Night")).toBeInTheDocument();
    expect(screen.getByText("4 events hosted")).toBeInTheDocument();
  });
});
