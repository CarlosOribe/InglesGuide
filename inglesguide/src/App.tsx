import "./App.css";
import { useNav, type View } from "./nav/navStore";
import { TimerDisplay } from "./timer/TimerDisplay";
import { TodayView } from "./today/TodayView";
import { RoutineView } from "./routine/RoutineView";
import { LibraryView } from "./library/LibraryView";
import { PdfReader } from "./pdf/PdfReader";
import { PlayerView } from "./player/PlayerView";

const TABS: { label: string; view: View }[] = [
  { label: "Hoy", view: { name: "today" } },
  { label: "Rutina", view: { name: "routine" } },
  { label: "Biblioteca", view: { name: "library" } },
];

function Unavailable({ reason }: { reason: string }) {
  return (
    <section>
      <p role="alert">{reason}</p>
      <button onClick={() => useNav.getState().go({ name: "today" })}>Volver a Hoy</button>
    </section>
  );
}

function CurrentView() {
  const view = useNav((s) => s.view);
  switch (view.name) {
    case "today":
      return <TodayView />;
    case "routine":
      return <RoutineView />;
    case "library":
      return <LibraryView key={view.kind ?? "all"} kind={view.kind} />;
    case "pdf":
      return <PdfReader key={view.mediaId} mediaId={view.mediaId} page={view.page} />;
    case "player":
      return <PlayerView mediaId={view.mediaId} collectionId={view.collectionId} />;
    case "unavailable":
      return <Unavailable reason={view.reason} />;
  }
}

export default function App() {
  const current = useNav((s) => s.view.name);
  return (
    <div className="app">
      <header>
        <strong>InglesGuide</strong>
        <nav>
          {TABS.map((t) => (
            <button key={t.label} aria-current={current === t.view.name ? "page" : undefined} onClick={() => useNav.getState().go(t.view)}>
              {t.label}
            </button>
          ))}
        </nav>
        <TimerDisplay />
      </header>
      <main>
        <CurrentView />
      </main>
    </div>
  );
}
