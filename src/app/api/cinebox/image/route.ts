import { handleCineboxApi } from "@/lib/api";

export async function GET(request: Request) {
  return handleCineboxApi(request);
}
