import { Alert, Box, Button, Link, Stack } from "@mui/material";
import { useState } from "react";
import toast from "react-hot-toast";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";

import { errorMessage } from "../../../services/api";
import PasswordField from "../../../shared/components/PasswordField";
import { validateNewPassword } from "../../../shared/utils/validation";
import AuthLayout from "../components/AuthLayout";
import { resetPassword } from "../services/authService";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const navigate = useNavigate();

  const [form, setForm] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!token) {
    return (
      <AuthLayout title="Link not valid">
        <Stack spacing={3}>
          <Alert severity="error">This reset link is incomplete. Open the link from your email again, or ask for a new one.</Alert>
          <Link component={RouterLink} to="/forgot-password">Get a new reset link</Link>
        </Stack>
      </AuthLayout>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = {};
    const pw = validateNewPassword(form.password);
    if (pw) found.password = pw;
    if (form.confirm !== form.password) found.confirm = "Passwords don't match.";
    setErrors(found);
    setFormError("");
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      await resetPassword({ token, password: form.password });
      toast.success("Password updated. Log in with your new password.");
      navigate("/login", { replace: true });
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Choose a new password" subtitle="You'll be logged out of every other device.">
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack spacing={2.5}>
          {formError && (
            <Alert severity="error" action={<Button component={RouterLink} to="/forgot-password" size="small">New link</Button>}>
              {formError}
            </Alert>
          )}
          <PasswordField label="New password" autoComplete="new-password" autoFocus value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            error={!!errors.password} helperText={errors.password || "At least 8 characters, with a number or symbol."} />
          <PasswordField label="Confirm new password" autoComplete="new-password" value={form.confirm}
            onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))}
            error={!!errors.confirm} helperText={errors.confirm} />
          <Button type="submit" variant="contained" color="secondary" size="large" disabled={submitting}>
            {submitting ? "Saving…" : "Set new password"}
          </Button>
        </Stack>
      </Box>
    </AuthLayout>
  );
}
