// Quick client-side checks so users get instant feedback.
// The backend validates again — these are for UX only.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateEmail = (value) => {
  if (!value.trim()) return "Enter your email.";
  if (!EMAIL_RE.test(value.trim())) return "Enter a valid email, like name@example.com.";
  return "";
};

export const validateNewPassword = (value) => {
  if (value.length < 8) return "Use at least 8 characters.";
  if (/^\d+$/.test(value) || /^[a-zA-Z]+$/.test(value)) return "Mix letters with numbers or symbols.";
  return "";
};

export const required = (value, message) => (value.trim() ? "" : message);

/** Returns only the fields that have an error. */
export const collectErrors = (checks) =>
  Object.fromEntries(Object.entries(checks).filter(([, msg]) => msg));
