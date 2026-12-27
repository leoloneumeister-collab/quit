// Läuft vor jedem Build. Mehrfach ausführbar, löscht nichts.
import { readFile } from "node:fs/promises";
import pg from "pg";
import { list } from "@vercel/blob";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.log("Keine DATABASE_URL, Migration übersprungen.");
  process.exit(0);
}
const db = new pg.Client({ connectionString: url });
await db.connect();
await db.query(await readFile(new URL("schema.sql", import.meta.url), "utf8"));

// Fotos aus der Zeit vor der Datenbank übernehmen: Name und Text steckten im Dateinamen.
let neu = 0;
if (process.env.BLOB_READ_WRITE_TOKEN) {
  let cursor;
  do {
    const seite = await list({ prefix: "fotos/", limit: 1000, cursor });
    for (const b of seite.blobs) {
      const t = b.pathname.match(/^fotos\/(\d{4})\/[\w-]+~([\w-]+)\.jpg$/);
      if (!t) continue;
      const [name, text, typ, w, h] = JSON.parse(Buffer.from(t[2], "base64url").toString());
      const r = await db.query(
        `insert into foto (id, url, jahr, name, text, typ, w, h, erstellt) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict do nothing`,
        [b.pathname, b.url, +t[1], name, text, typ, w, h, b.uploadedAt],
      );
      neu += r.rowCount;
    }
    cursor = seite.hasMore ? seite.cursor : undefined;
  } while (cursor);
}
const { rows } = await db.query("select count(*)::int as n from foto");
console.log(`Datenbank bereit. ${rows[0].n} Fotos, davon ${neu} neu übernommen.`);
await db.end();
