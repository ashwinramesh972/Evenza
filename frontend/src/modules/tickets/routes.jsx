import { lazy } from "react";

const MyTicketsPage = lazy(() => import("./pages/MyTicketsPage"));

// any logged-in user
export const ticketRoutes = [{ path: "tickets", element: <MyTicketsPage /> }];
