import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { list } from "@vercel/blob";
import { unstable_cache } from "next/cache";
import type { Foto } from "./daten";

const hash = (s: string) => createHash("sha256").update(s).digest();

export function codeStimmt(eingabe: unknown, env: "WANDER_CODE" | "STEMPEL_CODE" | "ADMIN_CODE") {
  const soll = process.env[env];
  if (!soll || typeof eingabe !== "string") return false;
  return timingSafeEqual(hash(eingabe.trim().toLowerCase()), hash(soll.toLowerCase()));
}

/** Damit kann, wer ein Foto hochgeladen hat, genau dieses wieder löschen. */
export const loeschSchluessel = (pfad: string) =>
  createHmac("sha256", process.env.ADMIN_CODE!).update(pfad).digest("base64url");

type Meta = Pick<Foto, "name" | "text" | "typ" | "w" | "h">;

// Name und Text stecken im Dateinamen, dadurch braucht es keine Datenbank.
export function pfadBauen(jahr: number, m: Meta) {
  const id = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const meta = Buffer.from(JSON.stringify([m.name, m.text, m.typ, m.w, m.h])).toString("base64url");
  return `fotos/${jahr}/${id}~${meta}.jpg`;
}

export function pfadLesen(pfad: string, url: string): Foto | null {
  const t = pfad.match(/^fotos\/(\d{4})\/[\w-]+~([\w-]+)\.jpg$/);
  if (!t) return null;
  try {
    const [name, text, typ, w, h] = JSON.parse(Buffer.from(t[2], "base64url").toString());
    return { id: pfad, url, jahr: +t[1], name, text, typ, w, h };
  } catch {
    return null;
  }
}

export const hochgeladeneFotos = unstable_cache(
  async (): Promise<Foto[]> => {
    if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return [];
    const alle: Foto[] = [];
    let cursor: string | undefined;
    do {
      const seite = await list({ prefix: "fotos/", limit: 1000, cursor });
      for (const b of seite.blobs) {
        const f = pfadLesen(b.pathname, b.url);
        if (f) alle.push(f);
      }
      cursor = seite.hasMore ? seite.cursor : undefined;
    } while (cursor);
    return alle.sort((a, b) => b.id.localeCompare(a.id));
  },
  ["fotos"],
  { tags: ["fotos"], revalidate: 86400 },
);
