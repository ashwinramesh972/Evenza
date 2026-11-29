export const ROLES = {
  JOINER: "joiner",
  CREATOR: "creator",
  ADMIN: "admin",
};

export const ROLE_LABELS = {
  joiner: "Attendee",
  creator: "Host",
  admin: "Admin",
};

export const hasRole = (user, ...roles) => !!user && roles.some((r) => user.roles.includes(r));

/** Where a user lands after logging in. */
export function homePathFor(user) {
  if (hasRole(user, ROLES.ADMIN)) return "/admin";
  if (hasRole(user, ROLES.CREATOR)) return "/host";
  return "/home";
}
