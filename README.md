# Go Grove

[**Play Go Grove**](https://alimohammed1624.github.io/go-grove/)

Learn the board game Go with Mochi. Start on an empty 5×5 board. Place your first stone, watch White reply and surround a stone to take it off the board. Later lessons teach you to spot a threat, choose a trade, read a ladder and count a finished board.

## Playing

- **Learn** opens 34 puzzles across eight lessons. Tap or click a crossing to play. Use the arrow keys and Enter or Space on a keyboard.
- **Hint** gives a clue. **Show me** demonstrates a move. Choose **Try it** when you’re ready to return to the same position and try for yourself.
- Each new lesson starts with a short question about the position. Identify a group, predict an escape or find the wall around your territory. These warm-ups leave stones and progress unchanged. Mistakes, hints and examples during a warm-up never add a puzzle to review.
- If a move misses the goal, inspect what happened for as long as you like. **Try again** takes back just that move. **Hint** returns to the same position with a clue.
- **See before** and **See after** let you compare positions and explanations. In later lessons, take your time reading a threat, then choose **Watch White** to see the reply.
- Test whether White can play inside a pair of eyes. Tapping outside the eyes during this experiment gives a reminder without adding the puzzle to review. In the scoring lesson, count Black’s stones and territory yourself.
- **Practice** offers 5×5, 7×7 and 9×9 boards against a simple computer opponent or a friend sharing the device.
- **Progress** keeps track of completed puzzles and practice results. Review skips the warm-ups and opening markings. Solve assisted puzzles again without help to clear them from review.

Go Grove follows the system’s light or dark appearance, even during a game. Progress and settings live in this browser’s local storage. On reload in the same tab, a session bookmark restores the last completed warm-up or exchange with White. The bookmark stores your choices and whether you used help. Restart or select the puzzle again to play from the start. Practice games last until you leave the game or reload. There are no accounts, tracking scripts or server-side game services.

### Practice rules

In **First capture**, the first player to remove an opposing stone wins. Two consecutive passes end in a draw.

In an **Area game**, finish captures before passing. Two consecutive passes end the game. Each stone still on the board and each empty crossing surrounded by only one color scores one point for that color. Shared empty regions are neutral. White gets a half-point bonus. The game counts the position as played, with no automatic dead-stone removal. These are teaching rules for short games.

Both modes disallow self-capture and moves that recreate an earlier board position (positional superko). Passing is always allowed. Mochi uses local heuristics for liberties, captures and rescues and is intended for beginners.

## Development

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

To run the engine tests, type-check, build and test the production site in Chromium, run

```sh
npm test
npm run build
npx playwright install --only-shell chromium
npm run test:ui
```

Set `CHROMIUM_PATH` to use an existing Chromium binary. Set `TEST_SITE` to a deployed site URL ending in a slash to test that build instead of starting the local preview.

- [Rules and practice opponent](src/go.ts)
- [Lesson positions, prompts and move validation](src/course.ts)
- [Rules and puzzle fixtures](tests/go.test.ts)
- [Browser tests](tests/game.spec.ts)

[GitHub Actions](.github/workflows/site.yml) tests pushes to main and pull requests. A passing main build publishes the static site to GitHub Pages.

## Credits

The app bundles [DM Sans](public/licenses/dm-sans.txt), [Lucide](public/licenses/lucide.txt) and [React](public/licenses/react.txt).
