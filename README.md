# Putter's Delight

A mobile-first score tracker for disc golf putting league. Swipe between holes, tap a circle for each putt made, and keep lifetime stats for everyone. No accounts and no backend: everything lives in the browser's local storage.

## Run it

```bash
npm install
npm run dev
npm test         # scoring rules
npm run build
```

## How scoring works

Each round has a value per putt and a value for making every putt on a hole. By default that's 1/3 in round one, 2/5 in round two, 3/7 in round three, and so on. Rounds, holes, putts per hole, points and players can all be changed mid-match.

- Holes count as misses for anyone unmarked once somebody scores on a later hole, or once you step past them and finish. Jumping ahead leaves skipped holes uncounted.
- Late arrivals aren't charged for holes they missed. People who leave early keep their points.
- Most points wins. Solo sessions count toward putting stats but not wins and losses.

## Layout

- `lib/league.ts`: all rules and stats, as plain functions
- `lib/store.ts`: local storage and undo
- `components/`, `app/`: the UI
- `scripts/build-animals.mjs`: regenerates `lib/animals.ts`

## Credits

Animal art from [game-icons.net](https://game-icons.net), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Interface icons from [Lucide](https://lucide.dev).
