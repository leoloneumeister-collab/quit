import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import type { AddressInfo } from "node:net";
import ffmpegPfad from "ffmpeg-static";

/** Meldung, die man den Leuten zeigen darf */
export class Unlesbar extends Error {}

/** Echte Größe aus den JPEG-Daten. Alles, was kein JPEG ist, ergibt null. */
export function jpegGroesse(b: Buffer) {
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m))
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

// Nur echte Mediendateien. Abspiellisten könnten sonst andere Adressen oder Dateien nachladen.
const FORMATE = "mov,matroska,avi,asf,mpegts,mpeg,mpegvideo,flv,ogg,dv,rm,h264,hevc,gif,mxf,wtv,ivf,tiff_pipe,bmp_pipe,psd_pipe,jpeg_pipe,png_pipe,webp_pipe,j2k_pipe,jpegxl_pipe,jpegls_pipe,jpegxl_anim,exr_pipe,hdr_pipe,dds_pipe,ppm_pipe,pgm_pipe,pbm_pipe,pcx_pipe,qoi_pipe,sgi_pipe,sunrast_pipe";

function ffmpeg(args: string[], cwd: string, sekunden: number) {
  return new Promise<{ ok: boolean; text: string; zeitAus: boolean }>((fertig, schief) => {
    // Keine Zugangsdaten weitergeben: das Programm verarbeitet fremde Dateien.
    // GCONV_PATH ins Leere, sonst stürzt der statische Build bei Camcorder-Videos (.mts) ab
    const env = { GCONV_PATH: "/nichts" } as unknown as NodeJS.ProcessEnv;
    const p = spawn(ffmpegPfad!, ["-hide_banner", "-nostdin", "-y", ...args], { cwd, env, stdio: ["ignore", "ignore", "pipe"] });
    let text = "", zeitAus = false;
    const uhr = setTimeout(() => { zeitAus = true; p.kill("SIGKILL"); }, sekunden * 1000);
    p.stderr.on("data", (d) => { text = (text + d).slice(-20_000); });
    p.on("error", (e) => { clearTimeout(uhr); schief(e); });
    p.on("close", (c) => { clearTimeout(uhr); fertig({ ok: c === 0, text, zeitAus }); });
  });
}

export type Ergebnis = { ordner: string; bild: Buffer; video?: string; dauer?: number; w: number; h: number };

/**
 * Macht aus einer beliebigen Datei ein JPEG und bei Videos dazu ein MP4 (H.264), das überall läuft.
 * Alle Zusatzdaten wie der GPS-Standort fallen weg. Der Aufrufer löscht `ordner`.
 */
export async function umwandeln(quelle: string, art: "bild" | "video", maxSekunden = 720): Promise<Ergebnis> {
  const ordner = await mkdtemp(join(tmpdir(), "medien-"));
  // ffmpeg liest über diese Durchreiche und kann darin springen, ohne dass die Datei auf die Platte muss
  const durch = createServer(async (req, res) => {
    try {
      const a = await fetch(quelle, { headers: req.headers.range ? { range: req.headers.range } : {} });
      const kopf: Record<string, string> = { "accept-ranges": "bytes" };
      for (const k of ["content-length", "content-range"]) if (a.headers.get(k)) kopf[k] = a.headers.get(k)!;
      res.writeHead(a.status, kopf);
      if (!a.body) return res.end();
      const s = Readable.fromWeb(a.body as import("node:stream/web").ReadableStream);
      s.on("error", () => res.destroy());
      res.on("close", () => s.destroy());
      s.pipe(res);
    } catch { res.destroy(); }
  });
  await new Promise<void>((ok) => durch.listen(0, "127.0.0.1", ok));
  const ein = ["-protocol_whitelist", "http,tcp", "-format_whitelist", FORMATE, "-i", `http://127.0.0.1:${(durch.address() as AddressInfo).port}/datei`];
  try {
    const info = (await ffmpeg(ein, ordner, 60)).text;
    if (!/Stream #0.*Video:/.test(info)) throw new Unlesbar("In dieser Datei steckt kein Foto oder Video, das wir lesen können.");
    const d = info.match(/Duration: (\d+):(\d+):([\d.]+)/);
    const dauer = d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0;
    const mass = (n: number) => `scale=w='if(gte(iw,ih),trunc(min(${n},iw)/2)*2,-2)':h='if(gte(iw,ih),-2,trunc(min(${n},ih)/2)*2)'`;
    const lesen = async (extra: Omit<Partial<Ergebnis>, "bild">) => {
      const bild = await readFile(join(ordner, "bild.jpg"));
      const g = jpegGroesse(bild);
      if (!g) throw new Unlesbar("Diese Datei konnten wir nicht lesen.");
      return { ordner, bild, ...g, ...extra };
    };

    if (art === "bild" || (d && dauer < 0.15)) {
      const r = await ffmpeg([...ein, "-frames:v", "1", "-vf", mass(1800), "-map_metadata", "-1", "-q:v", "3", "bild.jpg"], ordner, 90);
      if (!r.ok) { console.error("Bild nicht umwandelbar", r.text.slice(-800)); throw new Unlesbar("Dieses Bildformat können wir nicht lesen. Speichere es als JPG und versuch es nochmal."); }
      return await lesen({});
    }

    // HDR vom iPhone in normale Farben umrechnen, sonst sieht es blass aus
    const hdr = /smpte2084|arib-std-b67/.test(info)
      ? ",zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv" : "";
    const r = await ffmpeg([
      ...ein, "-map", "0:v:0", "-map", "0:a:0?", "-map_metadata", "-1", "-map_chapters", "-1",
      "-vf", `${mass(1280)}${hdr},format=yuv420p`, "-fpsmax", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-maxrate", "5M", "-bufsize", "10M",
      "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-movflags", "+faststart", "video.mp4",
    ], ordner, maxSekunden);
    if (r.zeitAus) throw new Unlesbar("Das Video ist zu lang. Bitte schneide es kürzer und lade es nochmal hoch.");
    if (!r.ok) { console.error("Video nicht umwandelbar", r.text.slice(-800)); throw new Unlesbar("Dieses Video können wir nicht lesen. Vielleicht ist die Datei beschädigt."); }
    const p = await ffmpeg(["-ss", String(Math.min(1, dauer / 2)), "-i", "video.mp4", "-frames:v", "1", "-q:v", "3", "bild.jpg"], ordner, 60);
    if (!p.ok) throw new Error("Vorschaubild fehlgeschlagen: " + p.text.slice(-400));
    return await lesen({ video: join(ordner, "video.mp4"), dauer: Math.max(1, Math.round(dauer)) });
  } catch (e) {
    await rm(ordner, { recursive: true, force: true });
    throw e;
  } finally {
    durch.close();
    durch.closeAllConnections();
  }
}
