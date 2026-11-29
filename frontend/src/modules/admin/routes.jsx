import { lazy } from "react";

const AdminUsersPage = lazy(() => import("./pages/AdminUsersPage"));

export const adminRoutes = [{ path: "admin/users", element: <AdminUsersPage /> }];
