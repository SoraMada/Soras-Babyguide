# Babyguide

Eine sehr schlichte Nachschlage-App für Eltern von Babys und Kleinkindern: Essen, Symptome, Hausmittel, Notfälle. Sie läuft als Website und als Android-App und funktioniert nach dem ersten Laden offline.

Die App ersetzt keine ärztliche Beratung. Im Notfall gilt die 112.

- Beim ersten Start fragt sie das Alter des Kindes ab. Es bleibt auf dem Gerät und zählt automatisch weiter.
- Die Suche kennt rund 1000 Lebensmittel, Gerichte, Zutaten, Beschwerden und Pflegethemen, auch E-Nummern wie „E 471“ oder „160a“. Fehlt etwas, zeigt sie Grundregeln, mit denen man es selbst einschätzen kann.
- Gerichte wie „Bruschetta“ zeigen ihre Grundzutaten mit Ampel, was man für Kinder weglässt und welche Allergene meist drin sind.
- Mit eigenem Gemini-Key liest sie die Zutatenliste von einem Foto ab und listet jede Zutat mit Ampel auf.
- **[Android-App herunterladen (APK)](https://github.com/SoraMada/Soras-Babyguide/releases/latest/download/babyguide.apk)**
- Jeder Eintrag nennt seine Quellen über den Info-Knopf oben rechts in der Karte.
- Die KI-Einordnung ist freiwillig und braucht einen eigenen Gemini-Key.

## Lokal starten

Benötigt Node.js 24 oder neuer.

```
npm install
npm run dev
```

| Befehl | Zweck |
| --- | --- |
| `npm run build` | Typprüfung, Tests und fertige Website in `dist/` |
| `npm run preview` | Fertige Website lokal ansehen, inklusive Offline-Betrieb |
| `npm test` | Nur die Tests |
| `npm run check:links` | Alle Quellen-Links abrufen und defekte melden |
| `npm run icons` | App-Icons aus `public/icon.svg` neu erzeugen |

## Auf GitHub Pages veröffentlichen

1. Ein Repository auf GitHub anlegen. Mit einem kostenlosen Konto muss es öffentlich sein.
2. Im Repository **Settings → Pages** öffnen und unter **Source** den Punkt **GitHub Actions** wählen.
3. Das Projekt auf den Branch `main` hochladen, zum Beispiel mit GitHub Desktop.
4. Unter **Actions** den Lauf „GitHub Pages“ abwarten. Danach steht die Adresse unter **Settings → Pages**.

Jeder weitere Push auf `main` aktualisiert die Seite. War Pages beim ersten Push noch nicht eingeschaltet, schlägt der Lauf fehl. Dann einschalten und den Lauf mit **Re-run jobs** neu starten.

Auf dem Handy lässt sich die Seite über das Browser-Menü zum Startbildschirm hinzufügen.

## Android-App

### Herunterladen und installieren

1. Auf dem Android-Handy [babyguide.apk](https://github.com/SoraMada/Soras-Babyguide/releases/latest/download/babyguide.apk) laden. Derselbe Link steht unten auf der Startseite der Website.
2. Die Datei öffnen und die Installation aus dieser Quelle erlauben.

Jeder Push auf `main` baut über den Lauf „Android APK“ eine neue Version und veröffentlicht sie unter **Releases**. Für ein eigenes Repository `APK_URL` in `src/App.tsx` und die Links hier anpassen.

Es ist eine Debug-APK zum eigenen Gebrauch, nicht für den Play Store. Ihr Signaturschlüssel liegt im Cache von GitHub Actions und verfällt, wenn etwa eine Woche lang kein Lauf stattfindet. Lässt sich eine neue APK deshalb nicht über die alte installieren, die alte zuerst deinstallieren. Alter, Key und gespeicherte KI-Antworten müssen dann neu eingegeben werden.

### Lokal

Benötigt Android Studio und Java 21.

```
npm run android:sync
cd android
./gradlew assembleDebug
```

Unter Windows heißt der letzte Befehl `.\gradlew.bat assembleDebug`. Die APK liegt danach in `android/app/build/outputs/apk/debug/`.

## KI-Einordnung einrichten (freiwillig)

1. Im [Google AI Studio](https://aistudio.google.com/api-keys) anmelden und einen API-Key erstellen.
2. In der App oben rechts auf das Zahnrad (⚙️) tippen, den Key einfügen und **Speichern** wählen.
3. Mit **Verbindung testen** prüfen. Ein ganz neuer Key braucht manchmal eine Minute.

Die KI wird nie beim Tippen gefragt. Einzelne Begriffe und Sätze, die ein Eintrag schon beantwortet („Darf mein Baby Honig essen?“), erledigt die eigene Suche. Nur bei frei formulierten Sätzen („klingt als wäre Nase zu“) startet Enter eine KI-Anfrage. Sie schlägt dann auch passende geprüfte Einträge vor. Sonst geht es nur über einen Knopf: **KI** im Suchfeld fragt die KI direkt, auch zu einzelnen Begriffen. Antworten werden auf dem Gerät gespeichert, dieselbe Suche kostet also keinen zweiten Aufruf.

**Zutatenliste fotografieren** kostet genau eine Anfrage pro Foto, egal wie lang die Liste ist. Die KI liest die Zutaten ab. Kennt das Verzeichnis eine Zutat, gilt dessen Bewertung, sonst zeigt die App die Einschätzung der KI und kennzeichnet sie als ungeprüft. Bei Allergien immer selbst auf der Packung nachlesen.

Das Modell ist frei wählbar. Eine Textantwort darf höchstens 550 Tokens lang sein, eine abgelesene Zutatenliste 3000. Modelle, die vor der Antwort lange „nachdenken“, können damit abgeschnittene oder leere Antworten liefern.

### Vorher lesen

- **Key:** Er liegt unverschlüsselt im Browser-Speicher des Geräts und wird nur an Google gesendet. Er gehört niemals in den Quellcode oder das Repository. Alle Seiten unter derselben Adresse `<name>.github.io` teilen sich diesen Speicher. Veröffentliche dort also nur eigene, vertrauenswürdige Projekte.
- **Daten:** An Google gehen die Suchanfrage, die Altersgruppe und gegebenenfalls der passende Eintrag oder die Liste der Eintragstitel, außerdem Fotos, die du auswerten lässt. Fotos werden vorher verkleinert und ohne Aufnahmeort gesendet. Die Website speichert sie nicht, die Android-App löscht sie beim nächsten Start. Bitte keine Namen oder persönlichen Angaben eingeben.
- **Bedingungen von Google:** Laut den [Nutzungsbedingungen der Gemini API](https://aistudio.google.com/docs/terms) (Stand 23. Dezember 2026) gilt ein Mindestalter von 18 Jahren, und der Dienst darf nicht für medizinische Beratung genutzt werden. Wer eine App für andere in der EU, der Schweiz oder Großbritannien bereitstellt, darf dafür nur die bezahlten Dienste verwenden. Kläre das, bevor du die App mit KI-Funktion weitergibst.

## Inhalte

Die Einträge liegen in `src/data/` als JSON. Wie man sie pflegt, steht in [CONTENT_GUIDE.md](CONTENT_GUIDE.md).
