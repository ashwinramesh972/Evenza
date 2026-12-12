import { createTheme } from "@mui/material/styles";

/*
 * Evenza design tokens — see documentation/evenza/design/DESIGN.md.
 * Calm grey canvas + white cards (light) / near-black canvas + raised cards (dark),
 * orange accent only where the user needs to act, blue for charts and focus.
 */

export const brand = {
  orange600: "#E76F2B",
  orange700: "#C95A1B",
  blue600: "#186DDE",
  blue200: "#B7D3FD",
  warning: "#F4A220",
  danger: "#E5484D",
  coral: "#FA686C",
  success: "#1F9D6B",
};

/** Gauge arcs, like the reference: good -> warning -> bad. */
export const GAUGE_COLORS = { good: brand.blue600, mid: brand.warning, bad: brand.coral };

const light = {
  canvas: "#EAEBF0",
  surface: "#FFFFFF",
  sunken: "#F1F2F5",
  border: "#E3E5EA",
  borderStrong: "#D2D5DC",
  ink: "#111318",
  text: "#2B2E36",
  muted: "#6E727D",
  faint: "#A3A7B0",
  orangeTint: "#FDF6F1",
  orangeSoft: "#FBE6D8",
  blueTint: "#E8F0FD",
  successTint: "#E3F4EC",
  warningTint: "#FDF1DC",
  dangerTint: "#FDE8E9",
};

const dark = {
  canvas: "#0E0F12",
  surface: "#17181D",
  sunken: "#1F2127",
  border: "#2A2D35",
  borderStrong: "#3A3E48",
  ink: "#F2F3F5",
  text: "#D9DBE0",
  muted: "#9A9EA8",
  faint: "#6A6E78",
  orangeTint: "#2A1D15",
  orangeSoft: "#3D2618",
  blueTint: "#15243A",
  successTint: "#132A21",
  warningTint: "#2E2412",
  dangerTint: "#331A1C",
};

const palette = (t, mode) => ({
  mode,
  primary: { main: t.ink, contrastText: mode === "light" ? "#FFFFFF" : "#111318" },
  secondary: { main: brand.orange600, dark: brand.orange700, contrastText: "#FFFFFF" },
  info: { main: brand.blue600 },
  success: { main: brand.success },
  warning: { main: brand.warning },
  error: { main: brand.danger },
  background: { default: t.canvas, paper: t.surface },
  text: { primary: t.text, secondary: t.muted, disabled: t.faint },
  divider: t.border,
  // custom tokens, available as theme.palette.ev.*
  ev: t,
});

const sans = '"Geist Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
export const mono = '"Geist Mono", ui-monospace, "SFMono-Regular", Menlo, monospace';

const theme = createTheme({
  cssVariables: { colorSchemeSelector: "data" },
  colorSchemes: {
    light: { palette: palette(light, "light") },
    dark: { palette: palette(dark, "dark") },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: sans,
    fontSize: 14,
    display: { fontSize: "2.5rem", lineHeight: 1.1, fontWeight: 500, letterSpacing: "-0.02em" },
    metricXl: { fontSize: "3rem", lineHeight: 1.08, fontWeight: 400, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" },
    metric: { fontSize: "2rem", lineHeight: 1.12, fontWeight: 400, letterSpacing: "-0.01em", fontVariantNumeric: "tabular-nums" },
    h1: { fontSize: "1.75rem", lineHeight: 1.2, fontWeight: 600, letterSpacing: "-0.01em" },
    h2: { fontSize: "1.375rem", lineHeight: 1.27, fontWeight: 600 },
    h3: { fontSize: "1rem", lineHeight: 1.37, fontWeight: 600 },
    h4: { fontSize: "1rem", lineHeight: 1.37, fontWeight: 600 },
    h5: { fontSize: "1rem", lineHeight: 1.37, fontWeight: 600 },
    h6: { fontSize: "0.9375rem", lineHeight: 1.4, fontWeight: 600 },
    body1: { fontSize: "0.875rem", lineHeight: 1.43 },
    body2: { fontSize: "0.8125rem", lineHeight: 1.38 },
    caption: { fontSize: "0.75rem", lineHeight: 1.33, fontWeight: 500 },
    // section labels: sentence case, normal tracking (no shouty uppercase)
    overline: { fontSize: "0.75rem", lineHeight: 1.45, fontWeight: 500, letterSpacing: 0, textTransform: "none" },
    button: { textTransform: "none", fontWeight: 500, fontSize: "0.8125rem", letterSpacing: 0 },
  },
  components: {
    MuiTypography: {
      defaultProps: {
        variantMapping: { display: "h1", metricXl: "p", metric: "p" },
      },
    },
    MuiCssBaseline: {
      styleOverrides: (theme) => ({
        body: { fontVariantNumeric: "tabular-nums" },
        "*:focus-visible": { outline: `2px solid ${brand.blue600}`, outlineOffset: 2 },
        "@media (prefers-reduced-motion: reduce)": {
          "*, *::before, *::after": { animationDuration: "0.01ms !important", transitionDuration: "0.01ms !important" },
        },
        "::selection": { background: theme.vars.palette.ev.blueTint },
      }),
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 999, paddingInline: 16, minHeight: 36 },
        sizeLarge: { minHeight: 44, paddingInline: 20, fontSize: "0.875rem" },
        sizeSmall: { minHeight: 30, paddingInline: 12 },
        outlined: ({ theme }) => ({
          borderColor: theme.vars.palette.ev.borderStrong,
          color: theme.vars.palette.ev.text,
          backgroundColor: theme.vars.palette.ev.surface,
          "&:hover": { backgroundColor: theme.vars.palette.ev.sunken, borderColor: theme.vars.palette.ev.borderStrong },
        }),
        text: ({ theme }) => ({ color: theme.vars.palette.ev.text }),
      },
    },
    MuiIconButton: {
      styleOverrides: { root: ({ theme }) => ({ color: theme.vars.palette.ev.text }) },
    },
    MuiCard: {
      defaultProps: { variant: "outlined" },
      styleOverrides: {
        root: ({ theme }) => ({ borderRadius: 20, borderColor: theme.vars.palette.ev.border, backgroundColor: theme.vars.palette.ev.surface }),
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: "none" },
        outlined: ({ theme }) => ({ borderColor: theme.vars.palette.ev.border }),
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: ({ theme }) => ({
          borderRadius: 14,
          border: `1px solid ${theme.vars.palette.ev.border}`,
          boxShadow: "0 12px 32px -8px rgba(17,19,24,.18)",
        }),
      },
    },
    MuiPopover: {
      styleOverrides: { paper: { borderRadius: 14 } },
    },
    MuiDialog: {
      styleOverrides: { paper: { borderRadius: 20 } },
    },
    MuiTextField: { defaultProps: { fullWidth: true } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme }) => ({
          borderRadius: 12,
          backgroundColor: theme.vars.palette.ev.sunken,
          "& .MuiOutlinedInput-notchedOutline": { borderColor: "transparent" },
          "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: theme.vars.palette.ev.borderStrong },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: brand.blue600, borderWidth: 2 },
          "&.Mui-error .MuiOutlinedInput-notchedOutline": { borderColor: brand.danger },
        }),
      },
    },
    MuiInputLabel: {
      styleOverrides: { root: { fontSize: "0.875rem" } },
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundColor: theme.vars.palette.ev.sunken,
          borderRadius: 999,
          padding: 3,
          gap: 2,
          // segmented-control look: every button is a pill (MUI squares the inner corners by default)
          "& .MuiToggleButtonGroup-grouped, & .MuiToggleButtonGroup-grouped:not(:first-of-type), & .MuiToggleButtonGroup-grouped:not(:last-of-type)": {
            border: 0,
            borderRadius: 999,
            marginLeft: 0,
          },
        }),
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: ({ theme }) => ({
          textTransform: "none",
          fontWeight: 500,
          fontSize: "0.8125rem",
          paddingBlock: 5,
          paddingInline: 12,
          color: theme.vars.palette.ev.muted,
          "&.Mui-selected": {
            backgroundColor: theme.vars.palette.ev.surface,
            color: theme.vars.palette.ev.ink,
            boxShadow: "0 1px 2px rgba(17,19,24,.12)",
            "&:hover": { backgroundColor: theme.vars.palette.ev.surface },
          },
        }),
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: ({ theme }) => ({ backgroundColor: theme.vars.palette.ev.ink, color: theme.vars.palette.ev.surface, fontSize: 12, borderRadius: 8 }),
      },
    },
    MuiChip: {
      styleOverrides: { root: { borderRadius: 999, fontWeight: 500 } },
    },
    MuiLink: { defaultProps: { underline: "hover" } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 12 } } },
    MuiTablePagination: {
      styleOverrides: { root: { borderTop: 0 } },
    },
  },
});

export default theme;
