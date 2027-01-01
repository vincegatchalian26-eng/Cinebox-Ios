import { handleCineboxApi } from "@/lib/api";

// Because-you-watched recommendations (feature 8).
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleCineboxApi(request);
}
