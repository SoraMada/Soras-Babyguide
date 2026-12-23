# Inhalte pflegen

Einträge liegen in `src/data/foods.json`, `health.json` und `care.json`. Das genaue Format steht in `src/data/schema.ts`. `npm test` prüft es und dazu die wichtigsten Sicherheitsregeln.

## Neuer Eintrag

1. Einen ähnlichen Eintrag kopieren und eine neue `id` vergeben (Kleinbuchstaben und Bindestriche).
2. Quellen **zuerst** öffnen und lesen, dann den Text in eigenen Worten schreiben.
3. `synonyms` füllen: so, wie müde Eltern tippen („roter Po“, „vom Wickeltisch gefallen“). Tippfehler fängt die Suche selbst ab.
4. `npm test` und `npm run check:links` ausführen.

## Quellen

- Nur Links eintragen, die du selbst geöffnet hast. **Niemals eine Adresse raten.**
- Bevorzugt: kindergesundheit-info.de, gesund-ins-leben.de, gesundheitsinformation.de, RKI, BfR, Fachgesellschaften und Leitlinien.
- `lastChecked` ist der Tag, an dem du den Inhalt gelesen hast. Ein funktionierender Link allein ist keine Prüfung.
- `evidenceType`:
  - `evidenzbasiert`: Behörde, Fachgesellschaft, Leitlinie
  - `erfahrungsheilkunde`: bewährtes Hausmittel ohne belastbare Studien
  - `homoeopathie`: traditionelle Zuordnung, kein Wirknachweis
- Steht eine Aussage in keiner der Quellen: `needsVerification: true` setzen und in `verificationNote` sagen, **welche**. Fehlt der genaue Link, die Hauptseite der Organisation angeben und ebenfalls so markieren.

## Sicherheitsregeln

- **Keine Dosierungen**, auch nicht für rezeptfreie Mittel. Stattdessen auf Packungsbeilage oder Kinderarztpraxis verweisen.
- Warnzeichen (`redFlags`) kommen zuerst und sind konkret: was man sieht, nicht was es bedeutet.
- Jeder Gesundheitseintrag nennt Tabus, vor allem ätherische Öle mit Menthol, Kampfer oder Eukalyptus und Honig vor dem ersten Geburtstag.
- Widersprechen sich Quellen, gilt der vorsichtigere Rat. Den Widerspruch in `verificationNote` festhalten.
- Homöopathie steht nur in `homeopathy`, nie unter Hausmitteln, und nie bei lebensbedrohlichen Notfällen.

## Alter

Lebensmittel haben eine Ampel je Altersgruppe: `m0_3`, `m4_11`, `m12_23`, `m24_35`. Ein einzelner Punkt lässt sich auf ein Alter begrenzen. `maxMonths` ist dabei ausgeschlossen:

```json
{ "text": "Etwas Honig in lauwarmem Tee …", "minMonths": 12 }
```

## Regelmäßig prüfen

Etwa halbjährlich alle Einträge mit den Quellen vergleichen und `lastChecked` aktualisieren. Die Giftnotruf-Nummern stehen in `src/data/poison.ts`.
