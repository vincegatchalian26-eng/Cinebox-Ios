interface PagesContext {
  request: Request;
  params: {
    mediaType: string;
    id: string;
  };
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const target = new URL("/watch", context.request.url);
  target.search = context.request.url.includes("?")
    ? new URL(context.request.url).search
    : "";
  target.searchParams.set("mediaType", context.params.mediaType);
  target.searchParams.set("id", context.params.id);
  return Response.redirect(target.toString(), 301);
}
