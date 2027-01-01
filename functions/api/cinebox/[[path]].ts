import { handleCineboxApi } from "../../../src/lib/api";
import { loadCrushFromModule } from "../../../src/lib/cinejoy";
// @ts-expect-error wasm module import, bundled by Pages/Workers tooling
import crushWasmMod from "./wasm/crush.wasm";
const crushWasm = crushWasmMod as unknown as WebAssembly.Module;

interface PagesContext {
  request: Request;
  env: {
    LOCAL_API_ORIGIN?: string;
  };
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const localOrigin = context.env.LOCAL_API_ORIGIN;
  if (localOrigin) {
    const incoming = new URL(context.request.url);
    const target = new URL(`${incoming.pathname}${incoming.search}`, localOrigin);
    return fetch(target, {
      method: "GET",
      headers: context.request.headers,
    });
  }

  loadCrushFromModule(crushWasm);
  return handleCineboxApi(context.request);
}
