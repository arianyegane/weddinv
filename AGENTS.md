# Repository Guidelines

## Project Structure & Module Organization

The invitation uses shared markup in `index.html`, behavior in `app.js`, and event details in `invitation.js`. Shared styling lives in `styles.css`. The mobile app uses `layout.css` and the classic framed invitation uses `classic.css`. Images, fonts, music, and home-screen icons live in `assets/`.

The original design uses the markup, stylesheet, and wedding photograph in `original/`. All three designs share the event details, navigation logic, and RSVP service.

## Build, Test, and Development Commands

Run commands from the project root using Node.js 22. The app uses Node's built-in HTTP server and has no dependency installation or build step.

- `node server.mjs --all` starts mobile, classic, and original on ports 8765, 8766, and 8767 respectively.
- `node server.mjs --original` starts only the original at `http://127.0.0.1:8767/`. Set `ORIGINAL_PORT` to override its port.
- `node server.mjs --both` starts the mobile design at `http://127.0.0.1:8765/` and the classic design at `http://127.0.0.1:8766/`.
- `node server.mjs` serves just the mobile design. `HOST`, `PORT`, and `CLASSIC_PORT` override the listen address and ports when needed.
- For Docker deployment, copy `.env.example` to `.env`, set `BALE_BOT_TOKEN` and `BALE_CHAT_ID`, then run `docker compose up -d --build`. It serves the Reyhaneh-Hamid mobile design on host port 80 and the Hamid-Reyhaneh version on host port 8080, both mapped to port 8765 inside their containers. `APP_PORT` and `HAMID_REYHANEH_APP_PORT` override the host ports. Use `docker compose logs -f invitation` to view the first version's logs and `docker compose down` to stop both.

## Coding Style & Naming Conventions

Follow the selected language's conventions for indentation and file names. Use descriptive names for modules, functions, and assets. When introducing a formatter or linter, check in its shared configuration and document the command contributors should run.

## Testing Guidelines

The test framework and coverage expectations are pending project setup. When adding a test runner, document where tests live, how the runner discovers them, and how to run the full suite. Name tests for the behavior they check and include a regression case when fixing a reproducible bug.

For the mobile page-height regression, run `node server.mjs` from the project root and open the local preview at 320 × 568 and 390 × 844. Enter through the cover and visit all five tabs. Check that the header, paper frame, and tab bar stay in place. On the RSVP tab, choose the decline option, focus the notes field, and scroll until the submit button is visible. Rotate to landscape and return to the cover. The entry button should stay within the visible screen.

On iPhone Safari, type in the guestbook message and the RSVP decline notes with the on-screen keyboard open. In portrait, the focused field and submit button should be visible without manual scrolling, with the tabs above the keyboard and the header in view. Switch between the name and message fields, dismiss the keyboard, and check that the invitation fills the screen again and retains the text.

## Commit & Pull Request Guidelines

The current workspace has no Git history to establish a commit convention. Use short, imperative subjects such as `Add contributor guide`. In pull requests, summarize the change and how you verified it, link related issues when available, and include screenshots for visible changes.
