import { uploadWorkMedia } from "@/features/works";

// Subida de videos (y fotos) de trabajos realizados: ver features/works/ui/work-media-upload.ts.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  return uploadWorkMedia(request, id);
}
