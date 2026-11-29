import { Alert, Box, Button, Link, Stack, TextField } from "@mui/material";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";

import { errorMessage } from "../../../services/api";
import { validateEmail } from "../../../shared/utils/validation";
import AuthLayout from "../components/AuthLayout";
import { forgotPassword } from "../services/authService";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problem = validateEmail(email);
    setError(problem);
    if (problem) return;

    setSubmitting(true);
    try {
      await forgotPassword(email.trim());
      setSentTo(email.trim());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Reset your password" subtitle="Enter your email and we'll send you a link to set a new one.">
      {sentTo ? (
        <Stack spacing={3}>
          <Alert severity="success">
            If {sentTo} has an Evenza account, a reset link is on its way. It works for 30 minutes.
          </Alert>
          <Link component={RouterLink} to="/login">Back to log in</Link>
        </Stack>
      ) : (
        <Box component="form" onSubmit={handleSubmit} noValidate>
          <Stack spacing={2.5}>
            <TextField label="Email" type="email" autoComplete="email" autoFocus value={email}
              onChange={(e) => setEmail(e.target.value)} error={!!error} helperText={error} />
            <Button type="submit" variant="contained" color="secondary" size="large" disabled={submitting}>
              {submitting ? "Sending…" : "Send reset link"}
            </Button>
            <Link component={RouterLink} to="/login" textAlign="center">Back to log in</Link>
          </Stack>
        </Box>
      )}
    </AuthLayout>
  );
}
