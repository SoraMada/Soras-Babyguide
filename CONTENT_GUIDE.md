# Inhalte pflegen

Einträge liegen in `src/data/foods.json`, `groups.json`, `ingredients.json`, `dishes.json`, `health.json` und `care.json`. Das genaue Format steht in `src/data/schema.ts`. `npm test` prüft es und dazu die wichtigsten Sicherheitsregeln.

## Neuer Eintrag

1. Einen ähnlichen Eintrag kopieren und eine neue `id` vergeben (Kleinbuchstaben und Bindestriche).
2. Quellen **zuerst** öffnen und lesen, dann den Text in eigenen Worten schreiben.
3. `synonyms` füllen: so, wie müde Eltern tippen („roter Po“, „vom Wickeltisch gefallen“). Tippfehler fängt die Suche selbst ab.
4. `npm test` und `npm run check:links` ausführen.

## Lebensmittelgruppen

`groups.json` fasst Lebensmittel zusammen, für die dasselbe gilt. Aus jedem Mitglied (`members`) wird in der App ein eigener Eintrag, der alles von der Gruppe erbt. Ein weiteres Lebensmittel braucht deshalb oft nur eine Zeile:

```json
{ "name": "Semola", "synonyms": ["Hartweizenmehl"], "note": "Italienisch für Grieß oder Mehl aus Hartweizen …" }
```

Weicht es bei einem Alter ab, dort `ages` angeben, zum Beispiel `{ "m12_23": { "status": "avoid", "note": "…" } }`. Gilt für ein Lebensmittel deutlich mehr als die Gruppe sagt, einen eigenen Eintrag in `foods.json` anlegen.

Die Einträge `grundregeln-essen` und `grundregeln-beschwerden` erscheinen, wenn die Suche nichts findet. Ihre `id` nicht ändern.

## Zutaten und Zusatzstoffe

`ingredients.json` ist genauso aufgebaut wie `groups.json` und enthält, was hinten auf der Packung steht. Bei Zusatzstoffen gehört die E-Nummer in den Namen, verwandte Nummern und andere Schreibweisen in die `synonyms`:

```json
{ "name": "Lecithin E 322", "synonyms": ["Sojalecithin", "Lecithine"], "note": "Natürlicher Emulgator …" }
```

- Beim Foto werden Zutaten nur über Name und Synonyme zugeordnet, ohne Fehlertoleranz. Fehlt eine Schreibweise von einer echten Packung, sie als Synonym ergänzen. Ein Synonym muss wirklich denselben Stoff meinen, weil dessen Ampel dann als geprüft erscheint.
- Gibt es das Lebensmittel schon mit anderer Bewertung (roher Teig: „Mehl“), die Zutat „… als Zutat“ nennen.
- Keine Höchstmengen (ADI-Werte) nennen.

## Gerichte

`dishes.json` enthält ein Gericht pro Zeile. Es gibt nur Grundzutaten an, keine Mengen und keine Rezepte:

```json
{ "name": "Bruschetta", "note": "Geröstetes Brot mit Tomaten …", "tip": "Brot nur ganz leicht rösten …", "ingredients": [{ "name": "Tomaten", "entry": "tomate" }, { "name": "Salz", "entry": "salz", "skip": true }] }
```

- `entry` ist die `id` des Lebensmittels. Daraus leitet die App Ampel und Allergene ab, deshalb keine Bewertung von Hand eintragen. Rohes Ei immer als `rohes-ei` angeben, Wein als `wein`.
- `skip`: lässt sich für Kinder weglassen und zählt nicht für die Ampel. Nur setzen, wenn das Gericht ohne die Zutat wirklich gelingt.
- `rare`: meist salzig, süß oder fettig, also höchstens gelb.
- Steckt in einem neuen Lebensmittel ein Allergen, die Liste `ALLERGENS` in `src/data/dishes.ts` ergänzen.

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
