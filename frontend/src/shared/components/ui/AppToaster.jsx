import { Toaster } from "react-hot-toast";

/** Dark pill toasts, bottom-centre (design: ref 1 "Sent to Sophia · Undo"). */
export default function AppToaster() {
  return (
    <Toaster
      position="bottom-center"
      toastOptions={{
        duration: 5000,
        style: {
          background: "var(--mui-palette-ev-ink)",
          color: "var(--mui-palette-ev-surface)",
          borderRadius: 999,
          padding: "8px 16px",
          fontSize: 13,
          fontWeight: 500,
          boxShadow: "0 12px 32px -8px rgba(17,19,24,.35)",
        },
        success: { iconTheme: { primary: "#E76F2B", secondary: "#fff" } },
      }}
    />
  );
}
