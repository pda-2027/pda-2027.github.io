# New Year's Eve party

The party app, written in SolidJS and TypeScript. It lives at https://pda-2027.github.io/.

Code, comments and documentation are in English. What the guests read is in European Portuguese.

- `npm run dev` opens the app. The database connection is in `public/config.js`; with empty fields it runs in test mode.
- `npm test`, `npm run lint` and `npm run typecheck` check everything.
- `npm run build` creates `dist/`, which is what gets published.

## Publishing

Whatever reaches `main` is checked and published by `.github/workflows/site.yml`.
For that, the Source option in Settings → Pages must be "GitHub Actions".

## Where things are

| Folder | What it has |
| --- | --- |
| `src/party` | The party: people, teams, database |
| `src/live` | Live games: connection, trivia, De Que Lado Estás?, missions, winners |
| `src/tv` | The big screen, at `#tv`: follows the games and never plays |
| `src/sound` | The sounds of the show, made in the browser |
| `src/games` | Words and Mafia |
| `src/pages` | The entrance and the four tabs |
| `src/sky` | The lights that spell names |
| `src/ui` | Shared pieces |
| `test` | Rules and behaviour, with a pretend party |

Some codes stay in Portuguese, such as `narrador` or `codigo_invalido`, because the database and the live server use them.
