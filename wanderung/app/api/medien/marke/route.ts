import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { MAX_MB } from "@/lib/daten";
import { angemeldet, fehler, route } from "@/lib/server";

/** Erlaubt einem angemeldeten Browser, genau eine Datei direkt in den Speicher zu legen. */
export const POST = route(async (req) => {
  const n = await angemeldet();
  if (!n) return fehler("Bitte melde dich an, dann kannst du etwas hochladen.", 401);
  const body = (await req.json().catch(() => null)) as HandleUploadBody | null;
  if (body?.type !== "blob.generate-client-token" || !/^roh\/[0-9a-f-]{36}$/.test(body.payload.pathname)) return fehler("Unbekannte Anfrage.", 400);
  return Response.json(await handleUpload({
    body, request: req,
    onBeforeGenerateToken: async () => ({
      allowedContentTypes: ["application/octet-stream"], maximumSizeInBytes: MAX_MB * 1024 * 1024,
      addRandomSuffix: true, validUntil: Date.now() + 3 * 3600_000,
    }),
  }));
});
