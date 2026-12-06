/** Editores de notas montados con cambios sin guardar; se vacían al cerrar la ventana. */
const flushers = new Set<() => Promise<void>>();

export function registerFlusher(f: () => Promise<void>): () => void {
  flushers.add(f);
  return () => void flushers.delete(f);
}

export async function flushAllNotes(): Promise<void> {
  await Promise.all([...flushers].map((f) => f()));
}
