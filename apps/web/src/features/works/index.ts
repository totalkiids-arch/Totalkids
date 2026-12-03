// API pública de la feature "works". app/ y otras features importan solo desde aquí.
export { listHomeWorks } from "./container";
export type { StoreWork } from "./domain/work";
export { WorkEditorScreen } from "./ui/work-editor-screen";
export { WorkSlide } from "./ui/work-slide";
export { WorksScreen } from "./ui/works-screen";
