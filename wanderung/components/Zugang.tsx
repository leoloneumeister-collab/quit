"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/browser";

/** Erst anmelden, dann einmalig den Betreiber-Code eingeben. */
export function Zugang({ drin }: { drin: boolean }) {
  const router = useRouter();
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState(false);

  async function senden(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setLaeuft(true);
    setMeldung("");
    try {
      if (drin) await api("POST", "/api/admin", d);
      else await api("POST", "/api/konto", { ...d, aktion: "anmelden" });
      router.refresh();
    } catch (x) {
      setMeldung((x as Error).message);
    }
    setLaeuft(false);
  }

  return (
    <form key={String(drin)} onSubmit={senden}>
      {drin ? (
        <>
          <p>Gib einmal deinen Admin-Code ein. Danach ist dieses Konto dauerhaft freigeschaltet.</p>
          <label>Admin-Code<input name="code" type="password" autoComplete="off" required /></label>
        </>
      ) : (
        <>
          <p>Melde dich mit deinem normalen Konto an. Noch keins? <Link href="/">Leg es auf der Startseite an</Link>.</p>
          <label>E-Mail<input name="email" type="email" autoComplete="email" autoCapitalize="none" required /></label>
          <label>Passwort<input name="passwort" type="password" autoComplete="current-password" required /></label>
        </>
      )}
      <p className="meldung" role="alert">{meldung}</p>
      <button className="knopf" disabled={laeuft}>{laeuft ? "Moment" : drin ? "Freischalten" : "Anmelden"}</button>
    </form>
  );
}

/** Holt alle 30 Sekunden neue Zahlen, solange die Seite sichtbar ist. */
export function Auffrischen() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) router.refresh(); }, 30_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
