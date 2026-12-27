"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Ich } from "@/lib/daten";
import { api, lesen } from "@/lib/browser";

export type Modus = "registrieren" | "anmelden" | "neuespasswort" | "konto";
type Antwort = { ich: Ich | null };

export default function Konto({ start, ich, setIch, zu, danach }: {
  start: Modus; ich: Ich | null; setIch: (i: Ich | null) => void; zu: () => void; danach?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [modus, setModus] = useState(start);
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [sehen, setSehen] = useState(false);
  const [code, setCode] = useState("");
  const [codeFeld, setCodeFeld] = useState(false);
  const [bereich, setBereich] = useState<"" | "orga" | "loeschen">("");

  useEffect(() => {
    ref.current?.showModal();
    const c = new URLSearchParams(location.search).get("code") || lesen("code", "");
    setCode(c);
    setCodeFeld(!c);
  }, []);

  async function senden(e: React.FormEvent<HTMLFormElement>, methode: string, extra: object) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setLaeuft(true);
    setMeldung("");
    try {
      const a = await api<Antwort>(methode, "/api/konto", { ...d, ...extra });
      if (modus === "neuespasswort") history.replaceState(null, "", location.pathname);
      setIch(a.ich);
      ref.current?.close();
    } catch (x) {
      const f = x as Error & { feld?: string };
      if (f.feld === "code") setCodeFeld(true);
      setMeldung(f.message);
    }
    setLaeuft(false);
  }

  const passwort = (neu: boolean) => (
    <label>{neu ? "Passwort (mindestens 8 Zeichen)" : "Passwort"}
      <span className="mit-auge">
        <input name="passwort" type={sehen ? "text" : "password"} minLength={neu ? 8 : undefined} maxLength={200} autoComplete={neu ? "new-password" : "current-password"} required />
        <button type="button" onClick={() => setSehen(!sehen)} aria-pressed={sehen}>{sehen ? "Verbergen" : "Zeigen"}</button>
      </span>
    </label>
  );
  const mail = <label>E-Mail<input name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" maxLength={200} required /></label>;
  const wechsel = (m: Modus) => { setModus(m); setMeldung(""); };

  return (
    <dialog ref={ref} className="blatt" onClose={zu} aria-labelledby="k-titel">
      <h2 id="k-titel">{{ registrieren: "Mitmachen", anmelden: "Anmelden", neuespasswort: "Neues Passwort", konto: "Dein Konto" }[modus]}</h2>

      {modus === "registrieren" && (
        <form key="r" onSubmit={(e) => senden(e, "POST", { aktion: "registrieren", ...(codeFeld ? {} : { code }) })}>
          <p>{danach ?? "Ein Konto, dann sind Fotos und Tourenpass auf jedem Gerät da."}</p>
          <label>Dein Name<input name="name" maxLength={24} autoComplete="name" required /></label>
          {mail}
          {passwort(true)}
          {codeFeld && <label>Wandercode aus der Gruppe<input name="code" defaultValue={code} autoCapitalize="none" autoComplete="off" required /></label>}
          <p className="meldung" role="alert">{meldung}</p>
          <button className="knopf" disabled={laeuft}>{laeuft ? "Moment" : "Konto anlegen"}</button>
          <p className="klein">
            Wir speichern Name, E-Mail, Passwort (verschlüsselt), Stempel, Passbild und deine Fotos auf Servern in Frankfurt.
            Dein Name steht unter deinen Fotos, deine E-Mail sieht nur die Organisation. Du kannst alles jederzeit löschen.
          </p>
          <button type="button" className="textlink" onClick={() => wechsel("anmelden")}>Ich habe schon ein Konto</button>
        </form>
      )}

      {modus === "anmelden" && (
        <form key="a" onSubmit={(e) => senden(e, "POST", { aktion: "anmelden" })}>
          {mail}
          {passwort(false)}
          <p className="meldung" role="alert">{meldung}</p>
          <button className="knopf" disabled={laeuft}>{laeuft ? "Moment" : "Anmelden"}</button>
          <p className="klein">Passwort vergessen? Die Organisation schickt dir einen Link für ein neues.</p>
          <button type="button" className="textlink" onClick={() => wechsel("registrieren")}>Ich bin neu hier</button>
        </form>
      )}

      {modus === "neuespasswort" && (
        <form key="n" onSubmit={(e) => senden(e, "POST", { aktion: "neuespasswort", schluessel: new URLSearchParams(location.search).get("neu") })}>
          {passwort(true)}
          <p className="meldung" role="alert">{meldung}</p>
          <button className="knopf" disabled={laeuft}>{laeuft ? "Moment" : "Passwort speichern"}</button>
        </form>
      )}

      {modus === "konto" && ich && (
        <div className="stapelweise">
          <p><b>{ich.name}</b><br />{ich.email}{ich.orga && <><br />Du gehörst zur Organisation.</>}</p>
          {ich.chef && <Link className="knopf" href="/admin">Zum Dashboard</Link>}
          <form onSubmit={(e) => senden(e, "POST", { aktion: "abmelden" })}><button className="knopf leise" disabled={laeuft}>Abmelden</button></form>
          {!ich.orga && bereich !== "orga" && <button className="textlink" onClick={() => { setBereich("orga"); setMeldung(""); }}>Ich gehöre zur Organisation</button>}
          {!ich.orga && bereich === "orga" && (
            <form onSubmit={(e) => senden(e, "POST", { aktion: "orga" })}>
              <label>Code der Organisation<input name="code" type="password" autoComplete="off" required /></label>
              <button className="knopf" disabled={laeuft}>Freischalten</button>
            </form>
          )}
          {bereich !== "loeschen" && <button className="textlink" onClick={() => { setBereich("loeschen"); setMeldung(""); }}>Konto löschen</button>}
          {bereich === "loeschen" && (
            <form onSubmit={(e) => senden(e, "DELETE", {})}>
              <p>Damit verschwinden dein Konto, deine Stempel und alle {ich.fotos.length ? `${ich.fotos.length} Fotos` : "Fotos"} von dir. Das geht nicht rückgängig.</p>
              {passwort(false)}
              <button className="knopf gefahr" disabled={laeuft}>Alles löschen</button>
            </form>
          )}
          <p className="meldung" role="alert">{meldung}</p>
        </div>
      )}
      <button className="knopf leise zu" onClick={() => ref.current?.close()}>Schließen</button>
    </dialog>
  );
}
