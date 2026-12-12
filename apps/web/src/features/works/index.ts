// API pública de la feature "works". app/ y otras features importan solo desde aquí.
export { listAboutWorks, listHomeWorks } from "./container";
export type { StoreWork } from "./domain/work";
export { WorkCard } from "./ui/work-card";
export { WorkEditorScreen } from "./ui/work-editor-screen";
export { WorkPhotosDialog } from "./ui/work-photos-dialog";
export { WorkSlide } from "./ui/work-slide";
export { WorksScreen } from "./ui/works-screen";
export { uploadWorkMedia } from "./ui/work-media-upload";
