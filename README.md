# KidShuffler

Makes and prints classroom seating charts. This is the trial version: it runs only on this Mac,
has no login, and should be used with made-up names.

## Run it

```bash
pnpm install   # first time only
pnpm dev       # then open http://127.0.0.1:5180
```

Data is saved in `data/kidshuffler.json`, which git ignores. To start over with the sample classes,
stop the app and delete that file.

The user guide is the app's **Help** page (`web/src/HelpPage.tsx`). After changing it or any screen, run
`pnpm guide` to retake the screenshots and remake `web/public/KidShuffler-Guide.pdf` (needs Google Chrome).

`pnpm test` runs the tests and `pnpm typecheck` checks the types.

## How seating works

- At a table, left-side seats face right and right-side seats face left. **Elbow partners** are one above
  the other on the same side. **Face partners** share a row.
- **Firm rules:** keep apart (three strengths), TV view, interpreter view, fixed seats, seats kept empty.
  If they can't all be met, the app names the ones that are broken.
- **Preferences:** no repeat elbow partners, support students beside passing students, balanced tables,
  a different table from last time.
- "Neighboring" tables are directly beside, above or below each other, not diagonal.
- Only charts marked **in use** count as history.

## Layout

- `shared/`: data model (`schema.ts`), room geometry (`layout.ts`), shuffle and rule checks (`shuffle.ts`)
- `api/`: Express server and storage. `Store` is the part MongoDB will replace when this goes online.
- `web/`: React and MUI screens. `ChartView` draws both the screen and the printed page.

Progress and gender must never be printed. Don't commit student data or log request bodies.
