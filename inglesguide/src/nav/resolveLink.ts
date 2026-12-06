import type { StudyLink } from "../routine/parseRoutine";
import type { View } from "./navStore";

const invalid = (link: StudyLink): View => ({
  name: "unavailable",
  reason: `Enlace no válido: @${link.kind}:${link.target ?? ""}${link.anchor ? "#" + link.anchor : ""}`,
});

const toId = (s: string | null) => (s !== null && /^\d+$/.test(s) ? Number(s) : null);

export function resolveLink(link: StudyLink): View | null {
  const id = toId(link.target);
  switch (link.kind) {
    case "libre":
      return null;
    case "anki":
      return { name: "unavailable", reason: "La integración con Anki llega en la fase 3" };
    case "seccion":
      if (link.target === "pdfs") return { name: "library", kind: "pdf" };
      if (link.target === "videos") return { name: "library", kind: "av" };
      return invalid(link);
    case "pdf": {
      if (id === null) return invalid(link);
      if (!link.anchor || link.anchor === "last") return { name: "pdf", mediaId: id, page: "last" };
      const page = /^p(\d+)$/.exec(link.anchor);
      return page ? { name: "pdf", mediaId: id, page: Number(page[1]) } : invalid(link);
    }
    case "video":
    case "audio":
      return id === null ? invalid(link) : { name: "player", mediaId: id };
    case "playlist":
      return id === null ? invalid(link) : { name: "player", collectionId: id };
  }
}
