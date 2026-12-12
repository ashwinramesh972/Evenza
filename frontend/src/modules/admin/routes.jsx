import { lazy } from "react";

const AdminUsersPage = lazy(() => import("./pages/AdminUsersPage"));
const ApprovalsPage = lazy(() => import("./pages/ApprovalsPage"));
const HostFlagsPage = lazy(() => import("./pages/HostFlagsPage"));
const AppealsPage = lazy(() => import("./pages/AppealsPage"));

export const adminRoutes = [
  { path: "admin/users", element: <AdminUsersPage /> },
  { path: "admin/approvals", element: <ApprovalsPage /> },
  { path: "admin/host-flags", element: <HostFlagsPage /> },
  { path: "admin/appeals", element: <AppealsPage /> },
];
