import Seite from "@/components/Seite";
import { alleFotos, ichDaten } from "@/lib/server";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [fotos, ich] = await Promise.all([
    alleFotos().catch((e) => { console.error("Fotoliste nicht lesbar", e); return []; }),
    ichDaten().catch((e) => { console.error("Konto nicht lesbar", e); return null; }),
  ]);
  return <Seite hochgeladen={fotos} start={ich} />;
}
