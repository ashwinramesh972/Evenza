import { lazy } from "react";

const CommunityPage = lazy(() => import("./pages/CommunityPage"));

// any logged-in user
export const communityRoutes = [{ path: "community", element: <CommunityPage /> }];
