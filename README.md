# Ark Nova Card List

This is an open-source online website of the board game Ark Nova. It is not affiliated with Capstone Games in any way.
This project is an reimplementation of [ssimeonoff.github.io](https://github.com/ssimeonoff/ssimeonoff.github.io) and for players to easily search for cards and their effects. This repository highly recommends [purchasing](https://capstone-games.com/board-games/ark-nova/) a copy for personal use.

See a [demo](https://ark-nova.ender-wiggin.com/).

![screenshot](https://ender-picgo.oss-cn-shenzhen.aliyuncs.com/img/CleanShot%202023-07-12%20at%2018.02.20@2x.jpg)

## Offline site and optional API

Build the static site with Node 22 and pnpm 9. The committed public archive supplies the data at build time.

```sh
pnpm install --frozen-lockfile
pnpm build:static
npx wrangler@4 dev --local
```

Open Wrangler's local URL. Select a language, choose **Download offline pack**, and leave the page open until the download completes. The pack includes the selected language's pages and card details, shared images, and the public archive. Afterward, reopen a card or map on the same origin with the network disconnected. A browser needs HTTPS or localhost to install the service worker.

The header switches between **Offline** and **API** and remembers the choice on that device. In offline mode, ratings and community results reflect the captured archive. A player's new quiz picks stay in that browser. Switching to API mode does not publish those picks. The Cloudflare API serves archived reads and can accept shared quiz submissions when a D1 database is connected. The original Next.js server remains available through `pnpm build` and `pnpm start` with its existing Clerk and Postgres configuration.

To refresh the committed public archive, run `node scripts/snapshot-capture.mjs --force`, then `node scripts/snapshot-verify.mjs`. Rebuild the static site to distribute the new snapshot. The capture records counts and file digests in `public/offline/metadata.json`. Review snapshot changes before committing.

The default Cloudflare configuration serves `out/` without database credentials. For D1 setup, local migrations and deployment commands, see [Worker deployment](worker/README.md).

## Updates

This project will be updated over time.
Expect frequent improvements.

Next up:

- [x] Animal Value Model
- [x] User Login and write comments
- [ ] Conservation Project cards
- [x] EndGame Scoring cards.
- [x] Maps
- [ ] Action cards

## Running Locally

**1. Clone Repo**

```bash
git clone git@github.com:Ender-Wiggin2019/Next-Ark-Nova-Cards.git
```

**2. Install Dependencies**

```bash
npm i
```

**3. Set Environment Variables**

```bash
mv .env.example .env.local
```

For now, I use the following technologies:

- [Clerk](https://www.clerk.dev/) for authentication. You can sign up for a free account [here](https://www.clerk.dev/). Once you have an account, you can create a new project and get your API keys. Then, you can add them to your `.env.local` file.
- [PlanetScale](https://www.planetscale.com/) for database. It's not integrated yet, but will be implemented in the future.

**3. Run App**

```bash
npm run dev
```

## Help to Translate

If you want to provide an additional translation, you can go to the [locales](https://github.com/Ender-Wiggin2019/Next-Ark-Nova-Cards/tree/main/public/locales) folder and follow these steps:

1. Copy all `.json` files in `en` folder, and paste them in a new folder with the name of your language (e.g. `fr` for French).
2. Translate all the strings in the new files. Please note that you only need to translate the strings on the right side of the `:` character. Also, please do not change anything wrapped in `{}` and `<>`. i.e. `{Money-3}` and `<br>` should remain the same in your translation.
3. You can send a pull request with the new files, or send them to me by email (see my [GitHub profile](https://github.com/Ender-Wiggin2019).
