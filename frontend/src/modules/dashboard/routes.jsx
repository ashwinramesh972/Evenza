import { lazy } from "react";

const AdminHome = lazy(() => import("./pages/AdminHome"));
const CreatorHome = lazy(() => import("./pages/CreatorHome"));
const JoinerHome = lazy(() => import("./pages/JoinerHome"));

export const joinerRoutes = [{ path: "home", element: <JoinerHome /> }];
export const creatorRoutes = [{ path: "host", element: <CreatorHome /> }];
export const adminDashboardRoutes = [{ path: "admin", element: <AdminHome /> }];
