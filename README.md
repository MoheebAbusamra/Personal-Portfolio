# Moheeb Abusamra, portfolio

One site, two modes.

- **Clean** for recruiters and anyone reading. Baby blue pages, navy ink, sand highlights. Static HTML, almost no JavaScript.
- **Blueprint** for engineers. Home, Work and Experience become one chessboard. A knight visits all 64 squares, signs the board, and every piece on it opens into something that runs. Case studies are the same pages on a navy technical sheet.
- **Game mode** (`/play`, in progress) is a React Three Fiber world where you drive a robot through three project zones.

The switch between clean and blueprint turns the page over as an 8x8 chessboard.

## Stack

| Layer         | Choice                                                                  |
| ------------- | ----------------------------------------------------------------------- |
| Site          | Astro 7, TypeScript (strictest)                                         |
| Content       | Astro content collections, one Markdown file per project                |
| Interactivity | Plain TypeScript modules per component, no framework on clean mode      |
| Game mode     | React 19, React Three Fiber, drei, Rapier                               |
| Fonts         | Schibsted Grotesk, IBM Plex Mono, IBM Plex Sans Condensed (self-hosted) |
| Hosting       | Cloudflare Pages (static)                                               |

## Run it

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # copy rules, type check, static build into dist/
npm run preview    # serve dist/
```

Node 22.23 or newer.

## Where things live

```
src/
  content/projects/   one Markdown file per featured project (frontmatter is schema-checked)
  content.config.ts   project schema
  data/               profile, tracks, nav, experience, project pairs
  lib/mode.ts         clean / blueprint state, stored in localStorage, set on <html data-mode>
  lib/tile-flip.ts    the 8x8 chessboard transition
  board/              what the board does: tour, 3D stage, places, nine machines
  components/
    nav/              the strap: page links, and the robot that switches between Simple, Technical and Play
    hero/             personal card, its project faces, and the labels around it
    sections/         work groups, experience, the contact footer
    board/            the technical board, its page markup and styles
    ui/Dual.astro     text that reads differently per mode
  layouts/            Base and ErrorLayout
  pages/              home, /work, /work/[slug], /experience, 404, 503
  styles/             tokens (both modes), global, flip overlay
scripts/check-copy.mjs  fails the build on em dashes, and on semicolons in copy
```

### How the two modes work

Every colour, font and label style is a CSS variable defined twice in `src/styles/tokens.css`, once per mode. Components read variables and never ask which mode is on. Where the words differ between modes, `<Dual clean="Work" bp="work/" />` renders both and CSS shows one.

An inline script in `<head>` applies the stored mode before first paint, so there is no flash.

### The board

`src/board` only loads in technical mode.

- `places.ts` lists what stands on the board, on which square, with its words. A new project needs an entry here, a piece in `pieces.ts` and a machine in `machines/`. Keep the middle free, because the signature appears there.
- `tour.ts` finds the knight's path. `board.ts` holds the rules and the words, `stage.ts` draws with three.js, `paper.ts` holds the signature under the tiles.
- Each file in `machines/` is one demo that draws on a canvas. `mount.ts` runs it and stops it off screen.
- Without WebGL the list of places is the page. With motion turned off, the board starts finished.
- The tour plays once per browser tab. To see it again, press Start again.

### Adding a project

Create `src/content/projects/<slug>.md` with the frontmatter fields in `src/content.config.ts`. `pair` decides which zone it joins. The build fails if a field is missing or wrong.

### Changing the robot

The player's robot and car are one model, drawn in code with Blender's Python module.

- `tools/robot/pieces.py` draws each piece of armour, `tools/robot/rig.py` says where it sits on the robot, where it goes in the car and when it moves.
- `src/world/robot/material.ts` holds the paint, so new colours need no rebuild.

```bash
pip install bpy
python tools/robot/build.py preview fold.png   # a picture of the fold, without the game
python tools/robot/build.py                    # writes public/models/robot.glb and rig.json
npx @gltf-transform/cli meshopt public/models/robot.glb public/models/robot.glb --level medium
npm run format
```

### Changing the three zones

`tools/zones` draws the halls, the nine problems and what the challenges need, with the same tools and paint as the robot. The zones are `bay` (Robotics Bay), `lab` (Data Science Lab) and `studio` (Product Studio).

```bash
python tools/zones/make.py lab preview lab.png   # a picture of every piece
python tools/zones/make.py lab                   # writes public/models/lab.glb
npx @gltf-transform/cli meshopt public/models/lab.glb public/models/lab.glb --level medium
```

- `src/world/bay`, `lab` and `studio` hold one zone each: `layout.ts` says where everything stands, `Foes.tsx` holds its three problems.
- `src/world/hall.tsx` has the walls, gate, sign and challenge ring that all three share, `problem.tsx` what all nine problems share.
- The challenges are `bay/race.ts` (with `rival.ts`, the robot that drives with 24 distances), `lab/scan.ts` and `studio/booking.ts`. Each one registers itself in `challenge.ts`. They have to make sense to someone who knows no machine learning or databases: the first round teaches by stopping or explaining each step, and the last panel says what it means.
- Both have to be winnable. In `scan.ts` the other bank moves its line `LATE` people after a new group starts. In `booking.ts` the table `PACE` says how fast the two other students press.
- `src/lib/cutoff.ts` holds the numbers of the Census project, for the slider in the case study and the last panel of the scanner.
- The football keeper is in `hub/football.ts`. It sees the ball with a delay and sways, so the far corner is open for a moment. `KEEPER` has the numbers.
- `src/world/combat.ts` and `src/world/Player.tsx` hold the blaster, the combo and the car.
- `src/world/Floor.tsx` holds the order of everything painted on the floor. New floor paint goes through it, or it flickers.
- `src/world/sound.ts` makes every sound in code, so there are no audio files.
- Halls are line drawings until their challenge has a result. `src/world/build.ts` runs that, the shader is `drawnPaintFor` in `src/world/robot/material.ts`.
- `src/world/ending.ts` runs the final scene, `EndingHud.tsx` draws the card and the picture to save.
- `src/world/hub` holds the middle of the finished world: the chess puzzles (`mate.ts`), the football pitch and the signature. Their models come from `python tools/zones/make.py hub`.
- To see the ending without playing, run this in the console of `npm run dev`: `__game.startEnding()`.
- Raise `PLAN` in `src/world/save.ts` when walls move, so nobody continues inside one.

### Case studies

- The write-up and the "One decision" part live in `src/content/projects/*.md`, the look in `src/data/case-themes.ts`.
- `src/components/case` holds what is inside the pages. `*Motif` is the drawing under the title, `*Try` something to play with, `*Evidence` the charts below the text.
- The PPO curves and the delivery times come from the projects themselves. `tools/evidence/ppo.py` collects the test scores of all 96 runs, `tools/evidence/delivery.py` retrains the delivery model, checks that its error is the one in the report, and saves its answers. Each file says how to run it.
- `src/data/screens.ts` lists the product screens. Cover the names of real people before adding one.

## Copy rules

No em dashes. No semicolons in written copy. No filler. `npm run check:copy` enforces the first two and runs as part of `npm run build`.

## File names

No two scripts in a folder may differ only in upper and lower case, like `Scan.tsx` and `scan.ts`. Windows opens the wrong one. No two `.css` files from different folders may style the same class, because all of them reach every page. `npm run check:names` looks for both and runs as part of `npm run build`.

## Error pages

- `404.html` is served automatically by Cloudflare Pages for unknown routes.
- `503.html` is a static maintenance page. To use it, point a Cloudflare Worker or a maintenance rule at `/503.html` and return status 503. It loads nothing external.

## Placeholders to fill

Search the code for `PLACEHOLDER`:

- The site address, if it moves from workers.dev to its own domain (`astro.config.mjs` and `public/robots.txt`)
- LinkedIn URL (`profile.linkedin` in `src/data/site.ts`), once the account is back

The public resume at `public/Moheeb-Abusamra-Resume.pdf` has the phone number removed on purpose. Keep it that way when replacing it.

## Credits

Menu hover adapted from [react-bits PillNav](https://github.com/DavidHDev/react-bits).
