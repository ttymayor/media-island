import { Island } from "./components/Island";
import { SettingsDashboard } from "./settings/SettingsDashboard";

export default function App() {
  const isSettings =
    new URLSearchParams(window.location.search).get("page") === "settings";

  return isSettings ? <SettingsDashboard /> : <Island />;
}
