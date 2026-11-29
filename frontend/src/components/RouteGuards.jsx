import { Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../context/useAuth";
import { hasRole, homePathFor } from "../shared/utils/roles";

/** Logged-in users only. With `roles`, the user needs at least one of them. */
export function RequireAuth({ roles }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !hasRole(user, ...roles)) return <Navigate to={homePathFor(user)} replace />;
  return <Outlet />;
}

/** Login / register pages: logged-in users get sent to their home. */
export function PublicOnly() {
  const { user } = useAuth();
  return user ? <Navigate to={homePathFor(user)} replace /> : <Outlet />;
}
