import { useAppearance } from "../settings/appearance";

/** Atributos del estante según Configuración → Estante (madera y pared se pintan en CSS). */
export function useShelfLook() {
  const { wood, wall, bookends, decor } = useAppearance((s) => s.furniture);
  return { attrs: { "data-wood": wood, "data-wall": wall }, bookends, decor };
}

/** Sujetalibros: una escuadra de metal a cada lado de los libros. Solo decorativo. */
export function Bookend({ side }: { side: "start" | "end" }) {
  return <li className={`bookend is-${side}`} aria-hidden />;
}

/**
 * Adornos en el hueco que sobra a la derecha. Ocupan el espacio libre y, si no entran, pasan a una
 * segunda fila que queda oculta: nunca empujan a los libros ni agregan scroll.
 */
export function Decor() {
  return (
    <li className="shelf-decor" aria-hidden>
      <Plant />
      <Mug />
      <LyingBooks />
    </li>
  );
}

function Plant() {
  return (
    <svg className="decor-item" viewBox="0 0 80 120" width="80" height="120">
      <path d="M40 70 C20 60 8 40 14 22 C30 30 38 48 40 70 Z" fill="#3f8a55" />
      <path d="M40 70 C58 58 72 42 66 20 C50 30 42 48 40 70 Z" fill="#2f7346" />
      <path d="M40 72 C36 50 40 28 50 8 C56 30 50 52 40 72 Z" fill="#4c9c63" />
      <path d="M18 72 H62 L56 116 H24 Z" fill="#c0643f" />
      <rect x="15" y="68" width="50" height="9" rx="2" fill="#a8532f" />
    </svg>
  );
}

function Mug() {
  return (
    <svg className="decor-item" viewBox="0 0 70 70" width="70" height="70">
      <path d="M30 10 C26 4 34 2 30 -4 M40 12 C36 6 44 4 40 -2" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <rect x="10" y="18" width="40" height="50" rx="6" fill="#e8e2d6" />
      <rect x="10" y="30" width="40" height="8" fill="var(--c-audio)" />
      <path d="M50 30 H58 A8 8 0 0 1 58 56 H50" stroke="#e8e2d6" strokeWidth="6" fill="none" />
    </svg>
  );
}

function LyingBooks() {
  return (
    <svg className="decor-item" viewBox="0 0 120 54" width="120" height="54">
      <rect x="4" y="36" width="112" height="16" rx="2" fill="var(--c-video)" />
      <rect x="12" y="20" width="96" height="16" rx="2" fill="var(--c-libre)" />
      <rect x="8" y="4" width="100" height="16" rx="2" fill="var(--c-pdf)" />
      <path d="M14 44 H100 M20 28 H96 M18 12 H90" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" />
    </svg>
  );
}
