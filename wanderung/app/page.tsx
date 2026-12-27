import Seite from "@/components/Seite";
import { hochgeladeneFotos } from "@/lib/server";

export default async function Page() {
  const fotos = await hochgeladeneFotos().catch((e) => {
    console.error("Fotoliste nicht lesbar", e);
    return [];
  });
  return <Seite hochgeladen={fotos} />;
}
export const dynamic = "force-dynamic";
