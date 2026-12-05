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

## Familie-console (`feat/familie-console`)

De eerste echte schermen van de Familie-editie, op skin B met teamthema. Geen nieuwe kleurtokens: alles komt uit `--wbu-*` (B) en `--wbt-*` (teamrollen hierboven).

Routes (losse route-groep, raakt M!XUP niet): `/familie/spelleider` · `/familie/{id}/console` · `/familie/tv` · dev-only `/familie/voorbeeld?team=…&scherm=console|gereisd|blut|doorgeven|tv`.
De skin staat vast op `/familie/*` (`src/routes/familie/+layout.svelte` zet `data-skin="wbu-huette"` al in de SSR-head). Componenten: `src/lib/components/familie/` (`FamilieConsole`, `Doorgeven`, `TvStand`, `Shield`, `Coaster`).
Screenshots: `design/screens/winterberg-ui/console/` — `node scripts/shoot-familie.mjs [baseUrl]` (iPad 1180×820 @2x, TV 1920×1080).

### Console (iPad 1180×820, `data-team` op de wortel)

| Zone      | Inhoud                                                                                                        | Tokens / maten                                                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| bovenbalk | `.wbt-bar-top`: team-etiket (schild 40, naam 24, "Captain …" 15) · ronde-etiket · bierviltje "Munten"         | etiket = crème + goudrand + binnenlijn `--wbt-mark`; ronde-titel `--wbt-ink`, 30 px; viltje 76 px, ring `--wbt-mark`, label `--wbt-ink`      |
| links     | "Je staat op" + plaats (blackletter 40, `--wbu-red`) + chip Dorp/Top; "Kies je zet"-lijst                     | rij 64 px hoog, `#FFFAF0`, 2 px `--wbu-gold-dark`, radius 8; icoon 48 px rond: lift `--wbu-green`, bus `--wbu-red`, piste `--wbu-piste-blue` |
| te duur   | rij grijs + slotje "Te duur · je mist n munt"                                                                 | vlak `#ECE6DA`, rand `#A89D8A`, tekst `#5C5449` (≈6:1); icoon `#8A8174`; knop `disabled`                                                     |
| melding   | "Je moet bijverdienen" (geen zet betaalbaar) / "al gereisd"                                                   | blut: `#FBE3DF` + 2 px `--wbu-red`; gereisd: crème-2 + 2 px `--wbu-green-2`                                                                  |
| rechts    | Bijverdienen (knop `--wbt-action-2`) · Hints x/4 (gevonden = diepgroen) · Skill en Achterkant als lege vakken | blokken = `.wbu-card`, 12–16 px binnenmarge; lege vakken 2 px gestippeld `--wbu-gold-dark`; Achterkant = tabje bovenop                       |
| onderbalk | `.wbt-bar-bottom`: status-etiket "Beurt n · …" · "Beurt afronden"                                             | primaire knop = `--wbt-action` / `--wbt-action-on` (themaregel uit `winterberg-ui.css`), 260×62, 26 px                                       |

Middenvlak max. 1080 px breed (`1fr 340px`, 16 px tussenruimte) zodat de nachtscène links en rechts zichtbaar blijft.

### Doorgeefscherm

Schermvullend, alleen de randen van het team boven en onder, midden één crème kaart (640 px): schild 112 · "Geef de iPad aan" (Alegreya SC 28, `--wbu-ink-2`) · teamnaam blackletter 76 px in `--wbt-ink` · captain · "Ronde n · beurt m" · knop "Wij zijn het team" 360×76 in `--wbt-action` met goudrand. Achtergrond 60% donker (iets donkerder dan de console, zodat het scherm als pauze leest).

### TV-minimaal (1920×1080)

Blackletter-titel 76 px op de brede nachtscène, Beierse ruitenlijn eronder, "Aan de beurt"-etiket rechtsboven. Stand op het krijtbord (`--wbu-chalk-bg`, lijst 14 px `--wbu-wood`, Kalam 40 px): team · positie · munten · hints als vier stippen + x/4 · rood pilletje "aan de beurt". Geen teamkleuren op de TV (zoals afgesproken: alleen de console krijgt ze).

## Familie-challenges (`feat/familie-challenges`)

"Bijverdienen" start een willekeurige challenge (v1: **Wie is dit?** en **Wie zei dit?**). Zelfde skin B met teamthema; geen nieuwe kleurtokens, alleen nieuwe maten. Componenten: `FamilieChallenge`, `FamilieChallengeResult`, `TvChallenge` in `src/lib/components/familie/`. Engine: `src/lib/familie/challenges/`, server: `src/lib/server/familie/challenges.ts`, migratie `0084_familie_challenges.sql`.
Aantal vragen = de werkelijke teamgrootte: 4 voor de teams van 4, 3 voor de teams van 3 (een ronde van 4+4+3+3 = 14 van de 15 foto's). Wie los staat (Steyn) telt niet mee voor het aantal, wel voor de onderwerpregel: hij is nooit onderwerp voor de teams van 3.
Screenshots: `design/screens/winterberg-ui/challenges/` — `node scripts/shoot-familie-challenges.mjs [baseUrl]` (bron: `/familie/voorbeeld?team=…&scherm=foto|zin|resultaat|tv-foto|tv-zin|tv-resultaat`, PLACEHOLDER-seed).

### Console · Bijverdienen-blok

Meta rechtsboven "Challenge" i.p.v. "+n munten"; uitleg "Een challenge van 90 seconden: 1 munt per goed antwoord, +1 als alles goed is, minstens 1 munt. Eén keer per beurt." (getallen uit `FAMILIE_CONFIG.challenge`). Knop ongewijzigd (`--wbt-action-2`).

### Challenge-scherm (iPad 1180×820)

| Zone       | Inhoud                                                                                    | Tokens / maten                                                                                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| bovenbalk  | team-etiket ("Ronde n · beurt m") · titel-etiket "Bijverdienen" + titel · klok            | titel blackletter 34 px `--wbt-ink`; klok 104 px crème schijf, ring 8 px `--wbt-mark` die leegloopt, tijd Nunito 900 32 px; ≤15 s: ring en tijd `--wbu-red`                  |
| uitleg     | "Kies bij elke foto wie het is. Elke naam mag één keer." pil op de nachtscène             | `rgba(14,10,8,.55)`, crème tekst 18 px/800                                                                                                                                   |
| kaarten    | N = teamgrootte kaarten naast elkaar (`.wbu-card`), nummer-badge, foto of zin, keuzelijst | max. 1120 px breed, 14 px tussenruimte; badge 38 px `--wbt-action`; foto `object-fit: cover` met 2 px `--wbu-gold-dark`; zin Kalam 29 px op `#FFFAF0`, verticaal gecentreerd |
| keuzelijst | native `<select>` met alle 15 namen (alfabetisch), al gekozen namen uitgeschakeld         | 56 px hoog, Alegreya SC 21 px; gekozen: rand + binnenlijn `--wbt-mark`                                                                                                       |
| onderbalk  | status "n van N ingevuld · bij 0:00 gaat hij vanzelf" · "Versturen"                       | knop 260×62, 26 px, `--wbt-action` (zelfde als "Beurt afronden")                                                                                                             |

Elke keuze wordt als concept opgeslagen; bij 0:00 verstuurt de iPad zelf, en anders rondt de server af met het concept.

### Resultaatscherm

Midden één crème kaart (860 px, binnenlijn `--wbt-mark`): schild 56 · type (Alegreya SC 22) · "x van N goed" blackletter 52 px `--wbt-ink` · per item een tegel met foto/zin (vaste hoogte 190 px, zodat 3 én 4 tegels passen), ✓ of ✗ en **"Dit was {naam}"** (label Nunito 800 12 px `--wbu-ink-2`, naam Alegreya SC 20 px); bij een fout daaronder doorgestreept "Jullie kozen X" of "Niets gekozen" (13 px/700) · "Verdiend +n munten" Nunito 900 48 px naast het bierviltje (96 px, nieuw saldo) · knop "Verder" volle breedte 64 px `--wbt-action`.
Tegels: goed `#E3EFDF` + 2 px `--wbu-green-2`, fout `#FBE3DF` + 2 px `--wbu-red`; ronde markering 28 px `--wbu-green` / `--wbu-red`. Na een automatische afronding: regel "De tijd was om; wat al gekozen was, is verstuurd."
Het juiste antwoord komt alleen uit de **afgeronde** run (`result.reveal`, gezet door de judge). Zolang de run loopt is `result` leeg (CHECK in 0084) en bestaat het antwoord nergens buiten de server-only sleutel.

### TV tijdens een challenge (1920×1080)

Vervangt het krijtbord zolang de challenge loopt (en tot het team het resultaat wegtikt). Links crème kolom 380 px: "Nu bezig" · schild + team (Alegreya SC 40) · type blackletter 64 px `--wbu-red` · klok 250 px (ring 7 px `--wbu-green`, ≤15 s `--wbu-red`, tijd Nunito 900 80 px) · "n van N ingevuld" 30 px + stippen 26 px. Rechts het krijtbord (`--wbu-chalk-bg`, lijst 14 px `--wbu-wood`) met de items groot: foto's 3:4 met 6 px crème passe-partout, zinnen Kalam 42 px. Na afloop: "x van N goed" en "+n munten" (Nunito 900 56 px `--wbu-green`), en onder elk item ✓/✗ (44 px, `--wbu-green` / `--wbu-red`) met "Dit was {naam}" (Kalam 36 px, label 24 px `--wbu-chalk-2`). `familie_tv_challenge` geeft `per_item` en `reveal` alleen bij `state = 'judged'`; tijdens de challenge zijn ze `null`. Tijdens de challenge nooit de antwoorden en nooit de keuzes van het team, alleen hoeveel er ingevuld zijn; ook na afloop niet wat het team koos. Geen teamkleuren op de TV.

## Familie-formulier (`feat/familie-form`)

Elk familielid vult via een **eigen geheime link** (`/familie/formulier/<64 hex>`) een kort formulier in. Geen login: het token is de enige sleutel en geeft alleen de eigen antwoorden. Componenten: `FamilieFormulier` (formulier) en `FormulierenOverzicht` (spelleider) in `src/lib/components/familie/`. Velden als register: `src/lib/familie/form-fields.ts`. Server: `src/lib/server/familie/{forms,photos}.ts`. Migratie `0085_familie_formulier.sql`.
Screenshots: `design/screens/winterberg-ui/form/` — `node scripts/shoot-familie-form.mjs [baseUrl]` (bron: `/familie/voorbeeld?scherm=formulier|formulier-fout|formulier-ingevuld|formulier-aanpassen|formulier-dicht|spelleider-formulieren`, PLACEHOLDER-data).

### Formulier (telefoon, mobile-first, 390 breed)

Skin B zonder teamthema (het formulier hoort bij geen team): nachtscène `bg-village-night.jpg` (staand) onder `rgba(14,10,8,.55→.7)`, bovenaan de Beierse ruitenlijn (12 px, `--wbu-raute-line`, gouden onderrand). Kolom max. 560 px, 16 px marge.

| Zone        | Inhoud                                                                                  | Tokens / maten                                                                                                                          |
| ----------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| kop         | "Winterberg · familiespel" · "Hoi {naam}!"                                              | Alegreya SC 17 px `--wbu-cream-2`; blackletter `clamp(44px, 13vw, 60px)` crème met schaduw                                              |
| geheim-blok | slot · **"Je antwoorden worden in het spel gebruikt."** · niemand ziet ze vooraf        | `rgba(14,10,8,.72)`, 2 px `--wbu-gold`, radius 10; slot-rondje 40 px `--wbu-gold`; kop 18 px `--wbu-window`; tekst 16 px crème          |
| veldkaart   | `.wbu-card` per veld: nummer-badge, label, uitleg                                       | badge 34 px `--wbu-red`; label Alegreya SC 22 px; uitleg 15 px/600 `--wbu-ink-2`; fout: rand `--wbu-red`                                |
| foto-veld   | 3:4-vak (leeg: gestippeld met camera; gekozen: de foto) · "Kies een foto"/"Andere foto" | vak `min(240px, 70%)`, leeg 3 px dashed `--wbu-gold` op `--wbu-cream-2`; foto 6 px `#FFFAF0` passe-partout; knop secundair 52 px, 20 px |
| zin-veld    | aanhalingsteken + tekstveld (max. 120 tekens)                                           | `.wbu-input` 54 px, Kalam 700 21 px                                                                                                     |
| opslaan     | "Opslaan" volle breedte                                                                 | `.wbu-btn--primary` 62 px, 26 px                                                                                                        |
| na opslaan  | ✓ "Dank je wel! Dit heb je ingevuld:" · eigen foto en zin · "Aanpassen" (tot de start)  | ✓ 32 px `--wbu-green`; labels Alegreya SC 17 px; foto `min(200px, 60%)`; zin Kalam 24 px; knop secundair 54 px                          |
| dicht       | "Het spel is begonnen. Dit heb je ingevuld:" · alleen lezen                             | idem, zonder knop                                                                                                                       |

Foutpagina (onbekende link): crème kaart "Oei." blackletter 52 px `--wbu-red` op dezelfde nachtscène. De pagina stuurt `cache-control: private, no-store`, `referrer-policy: no-referrer` en `x-robots-tag: noindex`.

### Foto's: verwerken, bewaren, tonen

- In de browser: verkleind tot max. 1600 px (JPEG 0,85) vóór de upload; mislukt dat, dan het origineel (max. 12 MB).
- Op de server (`processPhoto`, sharp): rechtop draaien (EXIF-oriëntatie), max. **1200 px** aan de langste kant, JPEG 82 **zonder metadata** (geen EXIF, GPS, XMP, IPTC).
- Opslag: privé-bucket `familie-fotos` (geen policy; alleen de service role), naam **32 willekeurige hex + `.jpg`**. In de database `store:<naam>`.
- Tonen: alleen via `/familie/foto/<naam>.<vervaltijd>.<HMAC>` die de server uitgeeft (console, TV, eigen formulier). Geldig 5–10 min, binnen een blok van 5 min dezelfde URL (cachebaar). Zonder geldige ondertekening: 403. Uit naam of URL valt niet af te leiden wie erop staat.

### Spelleider · formulieren

Onder elk spel (lobby): "Formulieren · x van 15 ingevuld", per persoon schild (26 px; los = "–") · naam Alegreya SC 18 px · "✓ Ingevuld" `--wbu-green-2` / "Nog niet" `--wbu-red` (14 px/800) · chip "Kopieer link". Twee kolommen (`minmax(300px, 1fr)`), om en om `rgba(176,138,62,.12)`. **Nooit een antwoord**, ook niet van de spelleider zelf. Knop **"Formulieren sluiten"** (primair) = het spel starten, met bevestiging (en hoeveel er nog niet hebben ingevuld). "Familie en formulierlinks aanmaken" (chip) maakt de 15 personen zonder feiten; "Testfamilie laden (PLACEHOLDER)" alleen in dev.

### Challenges gebruiken het formulier

Per persoon en per soort (foto, zin) gaat het ingevulde antwoord voor de PLACEHOLDER-seed (`effectiveFacts`); wie nog niet heeft ingevuld, valt terug op de seed (als die er is). Na het eerste ingevulde antwoord kan de familie niet meer opnieuw worden ingeladen.
