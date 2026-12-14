# Bilderzeugung für das Bestiarium

Sicherung der Skripte, mit denen Kartenbilder, Pixelfiguren, Seitenansichten und Bewegungsversuche lokal erzeugt wurden
(ComfyUI auf Port 8188, Modelle in `D:\models`). Die Pfade stehen fest in den Skripten: gearbeitet wird in
`D:\outputs\comfy\bestiarium_qwen`; dieser Ordner ist eine Kopie davon (ohne Bilder, Modelle und Protokolle).
Neues Bild gehört erst ins Spiel, wenn ein Mensch es angesehen hat (`bilder.json`, `sprites.json`).

| Schritt | Skripte |
|---|---|
| Bildprompts aus den Szenenbeschreibungen (`briefs/`) | `build_prompts_v2.py`, `make_prompt_file.py`, `make_gpt_prompts.py` |
| Kartenbilder (Qwen-Image), Nachschlag mit FLUX 3 Klein | `gen_all_qwen.py`, `gen_flux_redo.py`, `gen_flux3.py` |
| Durchsichtsbögen | `make_review_sheets.py`, `sprites/side_contact.py`, `sprites/pixel_sheet_side.py` |
| Stehende Pixelfigur (256 × 256) | `sprites/sprites_static.py` |
| Seitenansichten | `sprites/pixel_side.py` (aus der Pixelfigur), `sprites/puppet_side.py` (aus der Karte) |
| Bewegung (Versuche, noch nicht im Spiel) | `sprites/puppet_walk.py`, `sprites/wan_batch.py`, `sprites/wan_clips.py`, `sprites/wan_to_sheet.py` |
