# Winterberg-skin · tokens

Bron: `src/lib/styles/winterberg.css` (ingeladen vanuit `src/routes/layout.css`).
Aanzetten: `data-skin` op `<html>`. Op elke pagina via `?skin=wb-leisteen|wb-vakwerk|wb-hutte`
(wordt onthouden in localStorage, `?skin=off` zet hem uit). Mockups: `/dev/winterberg?skin=a|b|c&screen=challenge|hub|leaderboard|board` (alleen in dev).
Screenshots opnieuw maken: `node scripts/shoot-winterberg.mjs` terwijl `npm run dev` draait.

## Vast in alle drie (merk-DNA)

| Token                       | Waarde                                                 | Rol                                                     |
| --------------------------- | ------------------------------------------------------ | ------------------------------------------------------- |
| `--gradient-mixup-brand`    | cyaan `#00E5FF` → violet `#7C4DFF` → magenta `#FF2DAA` | ongewijzigd                                             |
| `--wb-accent`               | `#00E5FF`                                              | ijs = hoofdkleur; vervangt de teamkleur overal          |
| `--color-mixup-yellow`      | `#FFE600`                                              | alleen kroon + score (sectielabels zijn niet meer geel) |
| `--color-team-*`            | → `--wb-accent`                                        | teams zonder eigen kleur; embleem + naam onderscheiden  |
| `--wb-ice`                  | `#9FE8FF`                                              | sectielabels (A, B), ijsrand                            |
| `--wb-patina`               | `#4FAE9B`                                              | koperen toren (Astenturm op de kaart)                   |
| `--wb-piste-blue/red/black` | `#2F7DF6` / `#E8384F` / `#05070C`                      | pistes en pistechips                                    |
| fonts                       | Barlow Condensed · Rubik · JetBrains Mono              | ongewijzigd (zie noot over Nunito)                      |

`mixup-btn-primary` wordt in alle skins cyaan → ijs (was geel → oranje), omdat geel voor score/kroon is.

## A · Leisteen (`wb-leisteen`)

| Token                              | Waarde                                                                                                    |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `--color-mixup-ink`                | `#0A0F17`                                                                                                 |
| `--color-mixup-deep-violet`        | `#1D2A3B` (leisteenblauw i.p.v. plum)                                                                     |
| `--color-mixup-muted / dim / soft` | `#8597AD` / `#56667C` / `#B8C7D8`                                                                         |
| `--wb-slate` / `--wb-slate-2`      | `#1A2330` / `#232E3D`                                                                                     |
| `--wb-texture`                     | schubben: 2 verschoven rijen halve cirkels 22×12 px, lijn `rgba(170,195,225,.10)`                         |
| kaart                              | schubtextuur op leisteen-verloop, radius 14, 2 px ijsrand bovenop (`inset 0 2px 0 rgba(159,232,255,.55)`) |
| scheider                           | 1 px ijsverloop                                                                                           |
| moeilijkheid                       | 5 kristal-pips (ijs)                                                                                      |
| emblemen                           | leisteen-tegel (rechte top, ronde onderkant) met ijsrand                                                  |

## B · Vakwerk-neon (`wb-vakwerk`)

| Token                       | Waarde                                                                          |
| --------------------------- | ------------------------------------------------------------------------------- |
| `--color-mixup-ink`         | `#08071A`                                                                       |
| `--color-mixup-deep-violet` | `#1C1040`                                                                       |
| `--wb-beam` / `--wb-beam-2` | `#00E5FF` (balk) / `#FF2DAA` (schoor)                                           |
| `--wb-beam-glow`            | `0 0 8px rgba(0,229,255,.75), 0 0 22px rgba(0,229,255,.3)`                      |
| kaart                       | 1,5 px neonbalk, radius 4 (hout buigt niet), schoren 16 px in beide bovenhoeken |
| scheider                    | 12 px balk: boven- en onderregel + kruisverband (±60°, magenta/cyaan)           |
| primaire knop               | merkgradient, radius 4, neongloed                                               |
| moeilijkheid                | 5 schuine magenta neonstreepjes                                                 |
| emblemen                    | heraldisch schild, neonrand + twee schoren                                      |

## C · Hüttenabend (`wb-hutte`)

| Token                          | Waarde                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------- |
| `--color-mixup-ink`            | `#0B1020`                                                                     |
| `--gradient-mixup-page`        | nachtverloop `#1A1F3D → #0B1020` + warme gloed onderin `rgba(255,150,70,.16)` |
| `--wb-warm` / `--wb-warm-glow` | `#FFB25C` / `rgba(255,160,70,.35)` — raamlicht, géén goud                     |
| `--wb-wood / -dark / -light`   | `#5A3920` / `#3A2414` / `#7A4F2C`                                             |
| `--wb-grain`                   | nerf: herhalend 17 px verloop in de drie houttinten                           |
| kaart                          | 5 px houten kader (nerf als border-box), radius 12, warme binnengloed         |
| scheider                       | 4 px houten lat                                                               |
| sectielabels                   | `--wb-warm`                                                                   |
| moeilijkheid                   | pistechip: ≤2 blauw (rond), 3 rood (rond), ≥4 zwart (ruit)                    |
| emblemen                       | ronde houten schijf met nachtvlak en warme rand                               |

## Emblemen (alle varianten)

Zes gefacetteerde kristal-glyphs (vulling `#D8FBFF → #00E5FF → #7C4DFF`, lichte facetkant links, 1,6 px donkere rand), mockup-namen naar de zes toppen:
Kahler Asten (toren) · Bremberg (sneeuwkristal) · Sürenberg (bliksem) · Poppenberg (diamant) · Kappe (bergtop) · Herrlohkopf (den).

## D · Dorp (`wb-dorp`) — achtergrondskin

Bron: `design/assets/winterberg/bg-village-night.jpg` (768×1376), geserveerd als `/uploads/winterberg/bg-village-night.jpg`.
Kleuren **gesampled** (gemiddelde per regio; licht en noorderlicht: het meest verzadigde tiende van de pixels) en vastgelegd in het `@theme`-blok van `src/routes/layout.css`:

| Token                     | Waarde    | Waar gemeten                    |
| ------------------------- | --------- | ------------------------------- |
| `--color-wb-night-0`      | `#060D1D` | hemel, bovenrand                |
| `--color-wb-night`        | `#0C1227` | hemel y≈100 — scrimkleur        |
| `--color-wb-night-2`      | `#181A38` | hemel y≈200                     |
| `--color-wb-night-violet` | `#262549` | violette band boven de bergen   |
| `--color-wb-slate`        | `#333A51` | leisteen-gevels links en rechts |
| `--color-wb-snow`         | `#DEE7F6` | sneeuw, lichtste tiende         |
| `--color-wb-snow-shade`   | `#CBD6EB` | sneeuw op de grond              |
| `--color-wb-window`       | `#F4AB6D` | raamlicht, verzadigde rand      |
| `--color-wb-lamp`         | `#F6CB98` | lantaarnkop                     |
| `--color-wb-timber`       | `#B77B66` | vakwerkbalken in het licht      |
| `--color-wb-aurora`       | `#35CBE3` | noorderlicht teal               |
| `--color-wb-aurora-green` | `#5DB9B2` | noorderlicht groen              |
| `--color-wb-copper`       | `#488281` | koperen koepel                  |

Toepassing (in `src/lib/styles/winterberg.css`):

- **Accent** (actieve tab, play, klok, gekozen chip) = `--color-wb-aurora`; **labels** = `--color-wb-aurora-green`; **primaire knop** = lamp → raamlicht met tekst `--color-wb-night`; goud alleen kroon/score.
- **Kaarten**: leisteen `rgba(51,58,81,.82→.86)` + 1 px sneeuwrand bovenop + één dunne diagonale vakwerkbalk (`--color-wb-timber` 75%) rechtsboven. Scheider: timberlijn met schuine balkjes.
- **Achtergrond challenge-scherm**: fixed; `cover` binnen 768×1376 (telefoon = verkleinen), daarboven op ware grootte met zacht verloop naar een vervaagde kopie in de randen. Scrim: ovaal `rgba(12,18,39)` 76% → 68% → 30% naar de randen; op tablet extra donkering achter klok en teampil.
- **Kristal-clusters** (framehoeken): uit in deze skin.
- **Contrast**: alle zichtbare tekst ≥ WCAG AA op 390×844 en 1180×820 — `node scripts/contrast-winterberg.mjs d`. Laagste: 10px "HITSTER · NORMAAL" 5,67:1.
- Muted/dim tekst (`#AAB6CC` / `#8C98B0`) zijn afgeleid van sneeuwschaduw, niet direct gesampled; gekozen op het AA-resultaat.

### Drie achtergrondbeelden, per vensterverhouding

| Beeld (`design/assets/winterberg/`) | Maat     | Wanneer                                                                                          | Geen upscaling                                                                                                                |
| ----------------------------------- | -------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `bg-village-night.jpg`              | 768×1376 | staand (telefoon, iPad portret)                                                                  | `cover` binnen 768×1376, anders ware grootte + vervaagde rand                                                                 |
| `bg-village-night-landscape.jpg`    | 1200×896 | liggend, verhouding < 3:2 (iPad landscape)                                                       | `cover` binnen 1200×896 (iPad 1180×820 = ×0,98)                                                                               |
| `bg-village-night-wide.jpg`         | 1376×768 | liggend, verhouding ≥ 3:2 (laptop, TV, gekantelde telefoon) — challenge-scherm én TV-leaderboard | `cover` binnen 1376×768 (TV-browser 1280×720 = ×0,94); laptop 1440×900 en TV 1920×1080 CSS-px → ware grootte + vervaagde rand |

Het liggende beeld is nagemeten tegen dezelfde tokens (hemel `#060E1E`/`#0C152C`, teal `#32BFD4`, vakwerk `#AC7862`, raamlicht `#EEB783`) — binnen een paar stappen gelijk, dus één palet.
Contrastaudit draait op 390×844, iPad 1180×820, laptop 1440×900 en TV 1280×720 + 1920×1080: alles AA. Dalingspijl op de leaderboard in deze skin `#FF8FC8` (magenta `#FF2DAA` haalde 3,4:1 op leisteen).
