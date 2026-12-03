# Winterberg-UI · tokens (A Fachwerk, B Hüttenabend)

Bron: `src/lib/styles/winterberg-ui.css` (ingeladen vanuit `src/routes/layout.css`).
Aanzetten: `data-skin` op `<html>` — `?skin=wbu-fachwerk` of `?skin=wbu-huette` (onthouden; `?skin=off` zet uit).
Mockups (dev-only, geen spellogica): `/dev/winterberg-ui?v=a|b&screen=ipad|tv`.
Screenshots opnieuw: `node scripts/shoot-winterberg.mjs --ui` · contrast: `node scripts/contrast-winterberg.mjs --ui` (alles AA, laagste 4,84:1 op een veldnummer van 19px/900).

Achtergronden (bestaand, niet nieuw): iPad = `bg-village-night-landscape.jpg` met 50% donkere laag; TV = `bg-village-night-wide.jpg` met 45–72% verloop. Let op: het brede beeld is 1376×768, op een 1920×1080-TV dus ×1,4 vergroot — het valt grotendeels achter bord en zijpaneel.

Weg in beide: neon-cyaan, glas/backdrop-blur, gloed, mono-labels in kapitalen, diagonale hoeklijntjes, glanzende iconen, teamkleuren (`--color-team-*` → diepgroen; teams = naam + schildje).

## Gedeeld

| Token            | Waarde                            | Rol                                     |
| ---------------- | --------------------------------- | --------------------------------------- |
| `--wbu-red`      | `#B3262E`                         | alpenrood (geraniums) — primaire knop   |
| `--wbu-red-dark` | `#8C1C23`                         | rand primaire knop                      |
| `--wbu-green`    | `#1F4A37`                         | diepgroen (luiken) — secundair, gekozen |
| `--wbu-green-2`  | `#2D6A4F`                         | focusring                               |
| `--wbu-cream`    | `#F4E9D0`                         | crème                                   |
| `--wbu-window`   | `#FF9F5A`                         | warm raamoranje (accent, nog spaarzaam) |
| `--wbu-ink`      | `#231A14`                         | tekst op licht                          |
| `--wbu-ink-2`    | `#5A4A3C`                         | secundaire tekst op licht (AA op crème) |
| pistes           | `#2F63A8` / `#B3262E` / `#1B1B1B` | blauw / rood / zwart                    |
| lopende tekst    | Nunito 600–900                    | knoppen, chips, invoer, uitleg          |

## A · Sauerland Fachwerk (`wbu-fachwerk`)

| Onderdeel      | Waarde                                                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| balk           | `#2A1F18` (`--wbu-beam`), `#3B2C22`                                                                                          |
| pleister       | `#F4F1EA` vlak, `#E6E0D4` schaduw/tweede vlak                                                                                |
| leisteen       | `#2F3540` → `#3D4452`, plat geschubd (22×12 px, lijn 7% wit)                                                                 |
| titels, labels | **Zilla Slab** 700 (slab), zinsletters                                                                                       |
| kaart          | pleister, 6 px balkrand, radius 2, schaduw `0 3px 0 rgba(0,0,0,.35)`; op de iPad één doorlopend balkenframe met 12 px voegen |
| knop           | radius 4, 3 px balkrand; primair alpenrood, secundair diepgroen, tekst `#FFF8EC`                                             |
| chip           | radius 999, 2 px balkrand, pleister-2; gekozen = diepgroen                                                                   |
| invoer         | `#FFFDF8`, 2 px balkrand, radius 3, focus 3 px groene outline                                                                |
| scheider       | 6 px balk                                                                                                                    |
| kop iPad       | leisteen-balk + 8 px balk eronder; timer in pleistervak met 5 px balkrand                                                    |
| powerups       | gesneden houten medaillon (uitgestoken teken + lichte kerfrand)                                                              |
| stand TV       | pleisterkaart met balkscheider                                                                                               |

## B · Hüttenabend (`wbu-huette`)

| Onderdeel     | Waarde                                                                 |
| ------------- | ---------------------------------------------------------------------- |
| hout          | `#7A4B28`, donker `#4A2E19`, licht `#9A6236`; planken 44 px + voeg     |
| etiket        | crème `#F4E7C8` / `#EAD9B0`, goudrand `#B08A3E` + binnenlijn `#7D5F24` |
| krijtbord     | `#233029`, krijt `#F1EFE6` / `#C9D2C4`, lijst van planken 14 px        |
| ruitenlijn    | blauw `#2F6DB5` op wit, 20×12 px, tussen twee goudlijntjes (16 px)     |
| titels        | **UnifrakturMaguntia** (blackletter) — alleen titels                   |
| etiketten     | **Alegreya SC** 700; bordlabels Alegreya 400/700                       |
| krijtbord     | **Kalam** 700                                                          |
| kaart         | etiket, 3 px goud + binnenlijn, radius 10                              |
| knop          | radius 8, goudrand; primair alpenrood `#A8222B`, secundair diepgroen   |
| chip / invoer | crème met donkergouden rand; invoer `#FFFAF0`, radius 6                |
| timer         | bierviltje: geschulpte crème rand, dubbele rode ring, tijd in Alegreya |
| powerups      | geschilderd houten medaillon (crème schijf, teken in rood/groen/blauw) |
| stand TV      | krijtbord                                                              |

## Teamschildjes en spelbord

Zes platte schildjes (pleister/crème veld, balk- of goudrand, wapenteken in diepgroen): toren, sneeuwster, den, berg, maansikkel, hart. Mockupnamen naar de zes toppen.
Bord (eigen tekening): start → 4 bergen → finish, 40 velden; lopen = stippellijn omhoog, lift = rechte kabel met kostenkaartje (↑ 3–4 pt), pistes naar beneden in blauw/rood/zwart, op de Bremberg drie keuzes. Fiche staat óp het veld; actieve team krijgt een rode ring.

## B · teamthema's en randen (`data-team`)

Branch `design/winterberg-borders`. Aanzetten in de mockup: `/dev/winterberg-ui?v=b&screen=ipad&team=kahler-asten|bremberg|surenberg|poppenberg`; in CSS: `data-team="…"` op een voorouder, binnen `data-skin="wbu-huette"`.
Screenshots: `design/screens/winterberg-ui/borders/{team}.png` (iPad 1180×820 @2x) — `node scripts/shoot-winterberg.mjs --borders`.
Alleen de **console** krijgt teamkleuren (boven- en onderbalk, team- en ronde-etiket, bierviltje, Twijfel/Inleveren). De **puzzel** in het midden houdt de B-kleuren (rode titel, groene keuze). Het TV-bord is niet aangeraakt.

### Randen

Bron: `randen-final.zip` → `design/assets/winterberg/borders/` (geserveerd vanaf `static/uploads/winterberg/borders/`). Elk beeld is een complete balk: planken + ornamentband; `onder` is gespiegeld. Ze vervangen de code-gemaakte planken en de Beierse ruitenlijnen in de iPad-console van B.
`background-size: auto 100%`, `repeat-x`, `background-position: left top` (boven) / `left bottom` (onder); balkhoogte = beeldhoogte / 2,5 (2752 / 2,5 = 1101 css-px per herhaling, ongeveer één iPad-breedte).

| Team         | Bestanden                            | Beeld    | Balkhoogte |
| ------------ | ------------------------------------ | -------- | ---------- |
| Kahler Asten | `rand-KahlerAsten-{boven,onder}.png` | 2752×222 | 89 px      |
| Bremberg     | `rand-Bremberg-{boven,onder}.png`    | 2752×214 | 86 px      |
| Sürenberg    | `rand-Surenberg-{boven,onder}.png`   | 2752×196 | 78 px      |
| Poppenberg   | `rand-Poppenberg-{boven,onder}.png`  | 2752×192 | 77 px      |

### Tokens in `@theme` (`src/routes/layout.css`)

`--color-wbt-kahler-asten-{kopergroen #3F8F7A, leisteen #4A5568, koper #B87333}`, `--color-wbt-bremberg-{ijsblauw #6FA8D6, staal #5A6B7B}`, `--color-wbt-surenberg-{dennengroen #1F4D3A, rood #B8322A}`, `--color-wbt-poppenberg-{lamporanje #E8892B, nachtpaars #3B2A5C}`, plus `--image-wbt-{team}-{top,bottom}` en `--height-wbt-{team}-border`.

### Rolverdeling (`winterberg-ui.css`, gekozen op gemeten contrast)

| Rol                                               | Kahler Asten              | Bremberg                | Sürenberg                | Poppenberg                |
| ------------------------------------------------- | ------------------------- | ----------------------- | ------------------------ | ------------------------- |
| Inleveren (`action`)                              | koper, donkere tekst      | ijsblauw, donkere tekst | rood, crème tekst        | lamporanje, donkere tekst |
| Twijfel (`action-2`)                              | kopergroen, donkere tekst | staal, crème tekst      | dennengroen, crème tekst | nachtpaars, crème tekst   |
| tekst op crème (`ink`): ronde-titel, "Tijd"       | leisteen                  | staal                   | rood                     | nachtpaars                |
| randen/ringen (`mark`): etiket-binnenlijn, viltje | kopergroen                | ijsblauw                | dennengroen              | lamporanje                |

Lichte kleuren (ijsblauw 2,4:1, lamporanje 2,5:1, koper 3,6:1 met crème) krijgen donkere tekst `#231A14`; alleen de donkerste teamkleur staat als tekst op crème. Audit (`node scripts/contrast-winterberg.mjs --ui`, nu ook per team): alles AA; krapst Twijfel Kahler Asten 4,41:1 (22px vet, drempel 3) en "Tijd" Bremberg 4,88:1 (13px, drempel 4,5).

### Lay-out en lettertypen

- Puzzel in het midden: 72% breed (max 850 px), kolommen `1fr 312px`, 26 px lucht boven en onder — de nachtscène is links en rechts zichtbaar.
- Lettertypen van B ongewijzigd: UnifrakturMaguntia (titels), Alegreya SC 700 (etiketten, knoppen), Alegreya 400/700, Kalam 700 (krijtbord, TV), Nunito (lopende tekst). Alleen **maten** in de console zijn kleiner om in 77–89 px te passen: teamnaam 30→24, ronde-titel 38→30, viltje 90→76 px, knoppen 28→26/22, medaillons 60→52. Puzzelmaten ongewijzigd.
- Tekst in de balken staat altijd op een eigen crème vlak (team-etiket, "Powerups"-etiket, medaillon-naampje), nooit direct op het ornament.
