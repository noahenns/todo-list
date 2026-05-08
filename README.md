# FlowTodos

Moderne Todo-Webapp im Stil von Todoist mit Fokus auf geräteübergreifende Nutzung (iPad, MacBook, Dell, HP usw.).

## Neu
- **Kein Geheimnis im Repo:** Keine feste Cloud-Config mehr in `app.js`.
- **Login direkt in der App:** E-Mail/Passwort-Login und Registrierung in der UI.
- **Lokal + Cloud:** Funktioniert ohne Cloud mit LocalStorage und optional mit Firebase/Firestore.

## Setup (lokal sofort nutzbar)
1. Projekt starten:

```bash
python3 -m http.server 8080
```

2. Im Browser öffnen: `http://localhost:8080`
3. Entweder:
   - **Nur lokal nutzen** klicken (ohne Account/ohne Cloud), oder
   - unter **Cloud-Datenbank konfigurieren** Firebase Config als JSON einfügen und speichern.
4. Danach in der App mit E-Mail/Passwort registrieren/anmelden.

## Beispiel für Cloud-Config JSON
```json
{
  "apiKey": "...",
  "authDomain": "your-project.firebaseapp.com",
  "projectId": "your-project"
}
```

Die Config wird nur im Browser gespeichert (`localStorage`) und nicht ins Git-Repository geschrieben.
