import { handleCineboxApi } from "@/lib/api";

// Trailer lookup (feature 7): official YouTube trailer for a title.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleCineboxApi(request);
}
