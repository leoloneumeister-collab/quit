import { codeStimmt } from "@/lib/server";

export async function POST(req: Request) {
  const { code } = await req.json().catch(() => ({}));
  return codeStimmt(code, "STEMPEL_CODE")
    ? Response.json({ ok: true })
    : Response.json({ fehler: "Der Stempelcode stimmt nicht. Den kennt nur die Organisation." }, { status: 401 });
}
