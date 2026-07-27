# AgentOS Hub – Nhost-Backend-Spezifikation

## Ziel

AgentOS Hub bleibt Dominiks persoenliche, produktionsnahe Plattform zum Erstellen, Steuern und Ueberwachen spezialisierter KI-Agenten. Diese Spezifikation ersetzt fuer das MVP die zuvor geplante Supabase-Integration durch Nhost Cloud, ohne Produktumfang, Sicherheitsmodell oder das bestaetigte Oberflaechendesign zu veraendern.

## Verbindliche Projektverbindung

- Nhost-Subdomain: `bdteldypylaspmshvuth`
- Nhost-Region: `eu-central-1`
- Der Browser verwendet keine geheimen Zugangsdaten.
- Nhost-Admin-Zugang und die OpenAI-API-Zugangsdaten werden ausschliesslich als Deployment-Geheimnisse fuer den Worker bzw. die Migrationsausfuehrung hinterlegt.

## Architektur

Next.js mit TypeScript und App Router stellt die Oberflaeche, Server Actions und Route Handlers bereit. `@nhost/nhost-js` erzeugt Browser- und Server-Clients aus Subdomain und Region. Nhost liefert E-Mail/Passwort-Authentifizierung, PostgreSQL, Hasura GraphQL, Datei-Storage und GraphQL-Subscriptions fuer Realtime-Ansichten.

Die Weboberflaeche greift mit der JWT-Sitzung des angemeldeten Benutzers nur ueber Hasura GraphQL auf Daten zu. Hasura-Rollen und zeilenbasierte Berechtigungen beschraenken den Zugriff auf Teams und deren Arbeitsobjekte. Ein separater TypeScript-Worker laeuft auf Railway, pollt ausfuehrbare Agentenaufgaben und schreibt Laufstatus, Schritte, Kosten und Ergebnisse. Er verwendet ein nur dort gespeichertes Nhost-Admin-Geheimnis und passiert vor jeder Toolausfuehrung die AgentOS-Policy.

```text
Browser -> Next.js -> Nhost Auth / Hasura GraphQL / Storage
                          ^                 |
                          |                 v
                  GraphQL Subscriptions   PostgreSQL + pgvector
                                            ^
                                            |
Railway Agent Runner -> OpenAI Agents SDK -> erlaubte Tools
```

## Persistenz und API

Die Tabellen `profiles`, `teams`, `team_members`, `agents`, `agent_tools`, `tasks`, `task_runs`, `run_steps`, `memories`, `knowledge_sources`, `knowledge_chunks`, `approvals` und `usage_records` bleiben das verbindliche Domänenmodell.

SQL-Migrationen liegen unter `nhost/migrations/default`. Sie aktivieren `uuid-ossp` und `vector`, legen Tabellen, Indizes, Constraints und Datenbankfunktionen an. Hasura-Metadaten versionieren Beziehungen, die Tracking-Konfiguration, Rollen und Berechtigungen. Ein Seed erzeugt die sieben vordefinierten Agenten und den delegierten Demo-Workflow.

Die Wissensbasis speichert Chunk-Embeddings als `vector(1536)`. Die Datenbankfunktion `search_knowledge` prueft Teamzugriff und liefert semantisch sortierte Chunks. Hasura exponiert sie als sichere Query. Der Worker schreibt Embeddings erst, nachdem das Quelldokument erfolgreich extrahiert wurde.

## Sicherheit

- Der Browser nutzt ausschliesslich die Sitzung des eingeloggten Anwenders; kein Admin-Geheimnis darf in `NEXT_PUBLIC_` Variablen stehen.
- Hasura-`user`-Rollen duerfen ausschliesslich Teamdaten lesen und innerhalb ihrer Rolle schreiben. Jede Mutation erfordert eine Teammitgliedschaft.
- Der Worker ist die einzige Komponente mit Nhost-Adminzugriff. Er validiert Teammitgliedschaft, Agent-Aktivstatus, erlaubte Tools, maximale Laufzeit, Token- und Kostenlimits vor jeder Ausfuehrung.
- Schreibende, externe und kritische Tools erzeugen eine `approval` und duerfen erst nach der Entscheidung eines berechtigten Nutzers laufen.
- Der GraphQL-Adminzugriff wird nicht als API fuer den Browser bereitgestellt.

## Authentifizierung und Deployment

Die Anwendung unterstuetzt E-Mail/Passwort-Anmeldung mit bestaetigter E-Mail. Fuer lokale Entwicklung wird `http://localhost:3000` als erlaubte Redirect-URL in Nhost hinterlegt. Die Produktionsdomain wird vor dem Release ebenfalls als erlaubte Redirect-URL eingetragen.

Next.js wird auf Vercel oder Railway deployed. Der langlebige Worker wird auf Railway als eigener Service betrieben. Nhost bleibt das gehostete Backend in `eu-central-1`; lokale Nhost-Entwicklung ist optional und benoetigt WSL2 sowie Docker. Die App kann gegen das gehostete Nhost-Projekt entwickelt werden.

## Qualitaetskriterien

- Unit-Tests decken Zustandswechsel, Delegationsvalidierung, Limits und Tool-Policy ab.
- Route-Handler-Tests pruefen Authentifizierung und die Ablehnung nicht freigegebener Toolausfuehrungen.
- GraphQL-Integrationschecks pruefen positive und negative Teamzugriffe.
- `pnpm test`, `pnpm lint` und `pnpm build` muessen erfolgreich sein.
- README, `.env.example`, Nhost-Migrationen, Hasura-Metadaten, Seed und Deployment-Hinweise sind vollstaendig und enthalten keine Platzhalter fuer Anwendungscode.

## Visual System

Die helle Operations-Oberflaeche bleibt unveraendert: Gruen ist die Signaturfarbe fuer Aktivitaet und Erfolg, nicht der Seitenhintergrund. Orbit begleitet Status, Hinweise, Freigaben und leere Zustaende als funktionales Maskottchen. Die Oberflaeche bleibt responsiv, serioes und klar gegliedert.
