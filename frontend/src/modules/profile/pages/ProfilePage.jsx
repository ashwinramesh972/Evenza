import { Box, Button, Card, CardContent, Stack, TextField, Typography } from "@mui/material";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import { errorMessage, fieldErrors } from "../../../services/api";
import PageHeader from "../../../shared/components/PageHeader";
import PasswordField from "../../../shared/components/PasswordField";
import { ROLE_LABELS } from "../../../shared/utils/roles";
import { required, validateNewPassword } from "../../../shared/utils/validation";
import { changePassword, updateMe } from "../../auth/services/authService";
import AboutForm from "../components/AboutForm";

function Section({ title, description, children }) {
  return (
    <Card>
      <CardContent sx={{ p: { xs: 2.5, sm: 3.5 }, display: "grid", gap: 3, gridTemplateColumns: { md: "260px 1fr" } }}>
        <Box>
          <Typography variant="h6" component="h2">{title}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{description}</Typography>
        </Box>
        <Box sx={{ maxWidth: 440 }}>{children}</Box>
      </CardContent>
    </Card>
  );
}

function ProfileForm() {
  const { user, updateUser } = useAuth();
  const [fullName, setFullName] = useState(user.fullName);
  const [error, setError] = useState("");

  const save = useMutation({
    mutationFn: updateMe,
    onSuccess: (u) => {
      updateUser(u);
      toast.success("Profile saved");
    },
    onError: (err) => setError(fieldErrors(err).full_name || errorMessage(err)),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const problem = required(fullName, "Enter your name.");
    setError(problem);
    if (!problem) save.mutate({ fullName: fullName.trim() });
  };

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate>
      <Stack spacing={2.5}>
        <TextField label="Email" value={user.email} disabled helperText="Email can't be changed yet." />
        <TextField label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)}
          error={!!error} helperText={error} />
        <Typography variant="body2" color="text.secondary">
          Account type: {user.roles.map((r) => ROLE_LABELS[r] || r).join(", ")}
        </Typography>
        <Box>
          <Button type="submit" variant="contained" disabled={save.isPending || fullName.trim() === user.fullName}>
            {save.isPending ? "Saving…" : "Save changes"}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}

function PasswordForm() {
  const empty = { currentPassword: "", newPassword: "", confirm: "" };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});

  const change = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      setForm(empty);
      toast.success("Password changed. Other devices were logged out.");
    },
    onError: (err) => {
      const fe = fieldErrors(err);
      setErrors(fe.new_password ? { newPassword: fe.new_password } : { currentPassword: errorMessage(err) });
    },
  });

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const found = {};
    if (!form.currentPassword) found.currentPassword = "Enter your current password.";
    const pw = validateNewPassword(form.newPassword);
    if (pw) found.newPassword = pw;
    if (form.confirm !== form.newPassword) found.confirm = "Passwords don't match.";
    setErrors(found);
    if (!Object.keys(found).length) change.mutate(form);
  };

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate>
      <Stack spacing={2.5}>
        <PasswordField label="Current password" autoComplete="current-password" value={form.currentPassword}
          onChange={update("currentPassword")} error={!!errors.currentPassword} helperText={errors.currentPassword} />
        <PasswordField label="New password" autoComplete="new-password" value={form.newPassword}
          onChange={update("newPassword")} error={!!errors.newPassword} helperText={errors.newPassword} />
        <PasswordField label="Confirm new password" autoComplete="new-password" value={form.confirm}
          onChange={update("confirm")} error={!!errors.confirm} helperText={errors.confirm} />
        <Box>
          <Button type="submit" variant="contained" disabled={change.isPending}>
            {change.isPending ? "Changing…" : "Change password"}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}

function SessionsSection() {
  const { logoutEverywhere } = useAuth();
  const navigate = useNavigate();
  const logoutAll = useMutation({
    mutationFn: logoutEverywhere,
    onSuccess: () => {
      toast.success("Logged out of all devices");
      navigate("/login");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Lost a phone or used a shared computer? This ends every session, including this one.
      </Typography>
      <Button variant="outlined" color="error" onClick={() => logoutAll.mutate()} disabled={logoutAll.isPending}>
        Log out of all devices
      </Button>
    </>
  );
}

export default function ProfilePage() {
  return (
    <>
      <PageHeader title="Profile and security" />
      <Stack spacing={3}>
        <Section title="Profile" description="How you appear to hosts and other guests.">
          <ProfileForm />
        </Section>
        <Section title="About you" description="A short bio and your city, shown on your host page.">
          <AboutForm />
        </Section>
        <Section title="Password" description="Changing it logs you out everywhere else.">
          <PasswordForm />
        </Section>
        <Section title="Sessions" description="Devices where you're logged in.">
          <SessionsSection />
        </Section>
      </Stack>
    </>
  );
}
