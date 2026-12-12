import { lazy } from "react";

const BrowseEventsPage = lazy(() => import("./pages/BrowseEventsPage"));
const EventDetailPage = lazy(() => import("./pages/EventDetailPage"));
const CheckInPage = lazy(() => import("../tickets/pages/CheckInPage"));
const EventFormPage = lazy(() => import("./pages/EventFormPage"));
const MyEventsPage = lazy(() => import("./pages/MyEventsPage"));

// any logged-in user
export const browseRoutes = [
  { path: "events", element: <BrowseEventsPage /> },
  { path: "events/:id", element: <EventDetailPage /> },
];

// hosts
export const hostEventRoutes = [
  { path: "host/events", element: <MyEventsPage /> },
  { path: "host/events/new", element: <EventFormPage /> },
  { path: "host/events/:id", element: <EventFormPage /> },
  { path: "host/events/:id/check-in", element: <CheckInPage /> },
];
