import "./styles/app.css";
import "./styles/salidas.css";
import "./styles/casete.css";
import "./styles/fichero.css";
import "./styles/pizarra.css";
import { CalendarCheck, Flame, Library, NotebookPen, NotebookText, Settings } from "lucide-react";
import { useNav, type View } from "./nav/navStore";
import { TimerDisplay } from "./timer/TimerDisplay";
import { TodayView } from "./today/TodayView";
import { RoutineView } from "./routine/RoutineView";
import { LibraryView } from "./library/LibraryView";
import { PdfReader } from "./pdf/PdfReader";
import { PlayerView } from "./player/PlayerView";
import { NotebookView } from "./notes/NotebookView";
import { ProgressView } from "./progress/ProgressView";
import { SettingsView } from "./settings/SettingsView";
import { Logo } from "./ui/Logo";
import { Unavailable } from "./ui/Unavailable";
import { ThemeToggle } from "./ui/ThemeToggle";
import { DownloadIndicator } from "./youtube/DownloadIndicator";
import { SubsIndicator } from "./player/SubsIndicator";

const TABS = [
  { label: "Hoy", view: { name: "today" }, Icon: CalendarCheck },
  { label: "Rutina", view: { name: "routine" }, Icon: NotebookPen },
  { label: "Biblioteca", view: { name: "library" }, Icon: Library },
  { label: "Cuaderno", view: { name: "notebook" }, Icon: NotebookText },
  { label: "Progreso", view: { name: "progress" }, Icon: Flame },
  { label: "Configuración", view: { name: "settings" }, Icon: Settings },
] satisfies { label: string; view: View; Icon: typeof Library }[];

function CurrentView() {
  const view = useNav((s) => s.view);
  switch (view.name) {
    case "today":
      return <TodayView />;
    case "routine":
      return <RoutineView />;
    case "library":
      return <LibraryView key={`${view.kind ?? "all"}:${view.folder ?? ""}`} kind={view.kind} folder={view.folder} />;
    case "pdf":
      return <PdfReader key={view.mediaId} mediaId={view.mediaId} page={view.page} />;
    case "player":
      return <PlayerView mediaId={view.mediaId} collectionId={view.collectionId} at={view.at} />;
    case "notebook":
      return <NotebookView initialKey={view.key} />;
    case "progress":
      return <ProgressView />;
    case "settings":
      return <SettingsView />;
    case "unavailable":
      return <Unavailable reason={view.reason} />;
  }
}

export default function App() {
  const current = useNav((s) => s.view.name);
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <Logo />
          <span>InglesGuide</span>
        </div>
        <nav className="mainnav" aria-label="Secciones">
          {TABS.map(({ label, view, Icon }) => (
            <button key={label} aria-current={current === view.name ? "page" : undefined} onClick={() => useNav.getState().go(view)}>
              <Icon aria-hidden /> {label}
            </button>
          ))}
        </nav>
        <div className="topbar-end">
          <DownloadIndicator />
          <SubsIndicator />
          <TimerDisplay />
          <ThemeToggle />
        </div>
      </header>
      <main className="view">
        <CurrentView />
      </main>
    </div>
  );
}
