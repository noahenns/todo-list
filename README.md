# FlowTodos

Moderne Todo-Webapp im Stil von Todoist mit Fokus auf geräteübergreifende Nutzung (iPad, MacBook, Dell, HP usw.).

## Features
- Modernes UI mit Hell-/Dunkelmodus.
- Prioritäten (P1-P4), Filter und Live-Statistiken.
- Cloud-Synchronisierung mit Firebase Auth (anonym) + Firestore.

## Setup
1. Firebase Projekt erstellen.
2. In `app.js` die Werte in `firebaseConfig` ersetzen:
   - `apiKey`
   - `authDomain`
   - `projectId`
3. Firestore aktivieren und Regeln für authentifizierte Nutzer setzen.
4. App lokal starten, z. B.:

```bash
python3 -m http.server 8080
```

Dann im Browser `http://localhost:8080` öffnen.
