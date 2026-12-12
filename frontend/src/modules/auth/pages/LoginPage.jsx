import { Alert, Box, Button, Link, Stack, TextField, Typography } from "@mui/material";
import { useState } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import { errorMessage } from "../../../services/api";
import PasswordField from "../../../shared/components/PasswordField";
import { homePathFor } from "../../../shared/utils/roles";
import { collectErrors, required, validateEmail } from "../../../shared/utils/validation";
import AppealDialog from "../components/AppealDialog";
import AuthLayout from "../components/AuthLayout";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [banned, setBanned] = useState(false);
  const [appealing, setAppealing] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = collectErrors({
      email: validateEmail(form.email),
      password: required(form.password, "Enter your password."),
    });
    setErrors(found);
    setFormError("");
    setBanned(false);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const user = await login(form);
      navigate(location.state?.from || homePathFor(user), { replace: true });
    } catch (err) {
      const reason = err.response?.data?.data?.reason;
      setBanned(err.response?.status === 403);
      setFormError(reason ? `${errorMessage(err)}. Reason: ${reason}` : errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Log in" subtitle="Welcome back. Your events are waiting.">
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack spacing={2.5}>
          {formError && (
            <Alert severity="error" action={banned && <Button color="inherit" size="small" onClick={() => setAppealing(true)}>Appeal</Button>}>
              {formError}
            </Alert>
          )}
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            autoFocus
            value={form.email}
            onChange={update("email")}
            error={!!errors.email}
            helperText={errors.email}
          />
          <Box>
            <PasswordField
              label="Password"
              autoComplete="current-password"
              value={form.password}
              onChange={update("password")}
              error={!!errors.password}
              helperText={errors.password}
            />
            <Box sx={{ textAlign: "right", mt: 1 }}>
              <Link component={RouterLink} to="/forgot-password">Forgot password?</Link>
            </Box>
          </Box>
          <Button type="submit" variant="contained" size="large" disabled={submitting}>
            {submitting ? "Logging in…" : "Log in"}
          </Button>
          <Typography color="text.secondary" textAlign="center">
            New to Evenza?{" "}
            <Link component={RouterLink} to="/register">Create an account</Link>
          </Typography>
        </Stack>
      </Box>
      {banned && <AppealDialog open={appealing} onClose={() => setAppealing(false)} email={form.email} password={form.password} />}
    </AuthLayout>
  );
}
