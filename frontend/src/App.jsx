import FullPageLoader from "./components/FullPageLoader";
import SessionExpiredDialog from "./components/SessionExpiredDialog";
import { useAuth } from "./context/useAuth";
import AppRoutes from "./routes/AppRoutes";

export default function App() {
  const { status } = useAuth();

  // wait for the refresh-cookie check so we don't flash the login page
  if (status === "loading") return <FullPageLoader />;

  return (
    <>
      <AppRoutes />
      <SessionExpiredDialog />
    </>
  );
}
