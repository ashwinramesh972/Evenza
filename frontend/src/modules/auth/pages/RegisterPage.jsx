import ConfirmationNumberOutlined from "@mui/icons-material/ConfirmationNumberOutlined";
import EventOutlined from "@mui/icons-material/EventOutlined";
import {
  Alert,
  Box,
  Button,
  FormHelperText,
  Link,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import { errorMessage, fieldErrors } from "../../../services/api";
import PasswordField from "../../../shared/components/PasswordField";
import { homePathFor, ROLES } from "../../../shared/utils/roles";
import { collectErrors, required, validateEmail, validateNewPassword } from "../../../shared/utils/validation";
import { brand } from "../../../theme";
import AuthLayout from "../components/AuthLayout";

const ROLE_CHOICES = [
  { value: ROLES.JOINER, title: "Attend events", body: "Find events, get tickets, join waitlists.", icon: <ConfirmationNumberOutlined /> },
  { value: ROLES.CREATOR, title: "Host events", body: "Create events, sell tickets, manage guests.", icon: <EventOutlined /> },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ fullName: "", email: "", password: "", role: ROLES.JOINER });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = collectErrors({
      fullName: required(form.fullName, "Enter your name."),
      email: validateEmail(form.email),
      password: validateNewPassword(form.password),
    });
    setErrors(found);
    setFormError("");
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const user = await register(form);
      navigate(homePathFor(user), { replace: true });
    } catch (err) {
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) {
        setErrors({ fullName: fe.full_name, email: fe.email, password: fe.password, role: fe.role });
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="It takes less than a minute.">
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack spacing={2.5}>
          {formError && <Alert severity="error">{formError}</Alert>}

          <Box>
            <Typography component="p" fontWeight={600} sx={{ mb: 1 }} id="role-label">
              What do you want to do?
            </Typography>
            <ToggleButtonGroup
              exclusive
              value={form.role}
              onChange={(_e, value) => value && setForm((f) => ({ ...f, role: value }))}
              aria-labelledby="role-label"
              sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5, bgcolor: "transparent", p: 0 }}
            >
              {ROLE_CHOICES.map((choice) => (
                <ToggleButton
                  key={choice.value}
                  value={choice.value}
                  sx={{
                    display: "block",
                    textAlign: "left",
                    p: 1.75,
                    "&&&&": { borderRadius: "14px", border: "1px solid", borderColor: "ev.border" }, // cards, not the theme's pills
                    color: "text.primary",
                    "&.Mui-selected": {
                      bgcolor: "ev.orangeTint",
                      "&&&&": { borderColor: brand.orange600 },
                      boxShadow: `inset 0 0 0 1px ${brand.orange600}`,
                    },
                  }}
                >
                  <Box sx={{ color: brand.orange600, mb: 0.5 }}>{choice.icon}</Box>
                  <Typography fontWeight={600} sx={{ color: "ev.ink" }}>{choice.title}</Typography>
                  <Typography variant="body2" color="text.secondary">{choice.body}</Typography>
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            {errors.role && <FormHelperText error>{errors.role}</FormHelperText>}
            <FormHelperText>You can host and attend either way — this sets up your dashboard.</FormHelperText>
          </Box>

          <TextField label="Full name" autoComplete="name" value={form.fullName} onChange={update("fullName")}
            error={!!errors.fullName} helperText={errors.fullName} />
          <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={update("email")}
            error={!!errors.email} helperText={errors.email} />
          <PasswordField label="Password" autoComplete="new-password" value={form.password} onChange={update("password")}
            error={!!errors.password} helperText={errors.password || "At least 8 characters, with a number or symbol."} />

          <Button type="submit" variant="contained" size="large" disabled={submitting}>
            {submitting ? "Creating account…" : "Create account"}
          </Button>
          <Typography color="text.secondary" textAlign="center">
            Already have an account? <Link component={RouterLink} to="/login">Log in</Link>
          </Typography>
        </Stack>
      </Box>
    </AuthLayout>
  );
}
