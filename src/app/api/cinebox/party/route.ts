import { handleCineboxApi } from "@/lib/api";

// Watch party rooms: POST create/beat, GET poll.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleCineboxApi(request);
}

export async function POST(request: Request) {
  return handleCineboxApi(request);
}
