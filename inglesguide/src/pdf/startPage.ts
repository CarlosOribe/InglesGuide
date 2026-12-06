export const startPage = (page: "last" | number, lastPosition: number, numPages: number) =>
  Math.min(Math.max(1, Math.round(page === "last" ? lastPosition : page)), numPages);
