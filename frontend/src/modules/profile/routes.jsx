import { lazy } from "react";

const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const HostProfilePage = lazy(() => import("./pages/HostProfilePage"));

export const profileRoutes = [
  { path: "profile", element: <ProfilePage /> },
  { path: "hosts/:id", element: <HostProfilePage /> },
];
