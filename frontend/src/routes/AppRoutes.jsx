import { Suspense } from "react";
import { Navigate, useRoutes } from "react-router-dom";

import AppLayout from "../components/AppLayout";
import FullPageLoader from "../components/FullPageLoader";
import NotFoundPage from "../components/NotFoundPage";
import { PublicOnly, RequireAuth } from "../components/RouteGuards";
import { useAuth } from "../context/useAuth";
import { adminRoutes } from "../modules/admin/routes";
import { guestRoutes, openRoutes } from "../modules/auth/routes";
import { adminDashboardRoutes, creatorRoutes, joinerRoutes } from "../modules/dashboard/routes";
import { browseRoutes, hostEventRoutes } from "../modules/events/routes";
import { communityRoutes } from "../modules/community/routes";
import { profileRoutes } from "../modules/profile/routes";
import { ticketRoutes } from "../modules/tickets/routes";
import { homePathFor, ROLES } from "../shared/utils/roles";

function Home() {
  const { user } = useAuth();
  return <Navigate to={user ? homePathFor(user) : "/login"} replace />;
}

export default function AppRoutes() {
  const routes = useRoutes([
    { index: true, element: <Home /> },
    { element: <PublicOnly />, children: guestRoutes },
    ...openRoutes,
    {
      element: <RequireAuth />,
      children: [
        {
          element: <AppLayout />,
          children: [
            ...profileRoutes,
            ...browseRoutes,
            ...ticketRoutes,
            ...communityRoutes,
            { element: <RequireAuth roles={[ROLES.JOINER]} />, children: joinerRoutes },
            { element: <RequireAuth roles={[ROLES.CREATOR]} />, children: [...creatorRoutes, ...hostEventRoutes] },
            { element: <RequireAuth roles={[ROLES.ADMIN]} />, children: [...adminDashboardRoutes, ...adminRoutes] },
          ],
        },
      ],
    },
    { path: "*", element: <NotFoundPage /> },
  ]);
  // module pages are lazy-loaded; show a spinner while a page's code downloads
  return <Suspense fallback={<FullPageLoader />}>{routes}</Suspense>;
}
