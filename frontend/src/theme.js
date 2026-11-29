import { createTheme } from "@mui/material/styles";

// Evenza palette: night-event indigo + marigold (used only for primary actions).
export const colors = {
  indigo: "#23264D",
  indigoSoft: "#3A3E70",
  marigold: "#E3A21A",
  marigoldDark: "#B9800C",
  paper: "#F4F5F9",
  ink: "#2C2F45",
  muted: "#6A6E86",
  leaf: "#2E8A68",
  line: "#DADCE6",
};

const display = '"Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
const body = '"DM Sans", system-ui, sans-serif';

const theme = createTheme({
  palette: {
    primary: { main: colors.indigo, light: colors.indigoSoft, contrastText: "#fff" },
    secondary: { main: colors.marigold, dark: colors.marigoldDark, contrastText: colors.indigo },
    success: { main: colors.leaf },
    background: { default: colors.paper, paper: "#fff" },
    text: { primary: colors.ink, secondary: colors.muted },
    divider: colors.line,
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: body,
    // a modular scale (1.25) from a 16px base
    h1: { fontFamily: display, fontWeight: 700, fontSize: "3.05rem", lineHeight: 1.05, letterSpacing: "-0.02em" },
    h2: { fontFamily: display, fontWeight: 700, fontSize: "2.44rem", lineHeight: 1.1, letterSpacing: "-0.015em" },
    h3: { fontFamily: display, fontWeight: 600, fontSize: "1.95rem", lineHeight: 1.15 },
    h4: { fontFamily: display, fontWeight: 600, fontSize: "1.56rem", lineHeight: 1.2 },
    h5: { fontFamily: display, fontWeight: 600, fontSize: "1.25rem", lineHeight: 1.3 },
    h6: { fontFamily: display, fontWeight: 600, fontSize: "1.05rem", lineHeight: 1.35 },
    body1: { lineHeight: 1.6 },
    body2: { lineHeight: 1.55 },
    button: { textTransform: "none", fontWeight: 600, letterSpacing: 0 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 8, paddingInline: 18 }, sizeLarge: { paddingBlock: 11 } },
    },
    MuiTextField: { defaultProps: { fullWidth: true } },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiCard: {
      defaultProps: { variant: "outlined" },
      styleOverrides: { root: { borderColor: colors.line } },
    },
    MuiAppBar: { defaultProps: { elevation: 0 } },
    MuiLink: { defaultProps: { underline: "hover" } },
    MuiCssBaseline: {
      styleOverrides: {
        "*:focus-visible": { outline: `3px solid ${colors.marigold}`, outlineOffset: 2 },
        "@media (prefers-reduced-motion: reduce)": {
          "*, *::before, *::after": { animationDuration: "0.01ms !important", transitionDuration: "0.01ms !important" },
        },
      },
    },
  },
});

export default theme;
