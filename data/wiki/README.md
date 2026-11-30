# Wiki-Inhalt

`tt-wiki.json` ist der Startinhalt des TT-Wikis: eine Seite je Feature aus
`features.yml` (Simulationen einzeln), dazu Grundlagen-Seiten (Überblick,
Vorlagen, Rollen und Datenschutz, Setup). Jede Feature-Seite trägt `feature`,
damit das ☰-Menü des Werkzeugs sie öffnet.

**Einspielen:** im Wiki (`/wiki`) als Lehrkraft »⬆ Hochladen« und diese Datei
wählen. Gleicher Titel überschreibt, eigene Seiten bleiben.

**Neu erzeugen** (nach Änderungen an `features.yml` oder am GitHub-Wiki):

```bash
git clone --depth 1 https://github.com/DonMischo/TeachingTools.wiki.git /tmp/ghwiki
docker cp /tmp/ghwiki hauspokal-api:/tmp/ghwiki
docker cp scripts/wiki/wiki_inhalt.py hauspokal-api:/tmp/wiki_inhalt.py
docker exec hauspokal-api python /tmp/wiki_inhalt.py /workspace/features.yml /tmp/ghwiki > data/wiki/tt-wiki.json
```

Die Vorlagen-Abschnitte stehen im Skript (`VORLAGEN`).
