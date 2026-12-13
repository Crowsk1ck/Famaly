# GRIZZLY CAPT Planner — integration guide

The branch implements an original tactics editor based on the WaveX screenshot. The current map is a **2D tactical canvas** with camera zoom/pan, not a fully navigable GTA 5 3D world.

## Website
- After deploying the tested branch and applying migrations 0010, 0011 and 0012, open `https://grizzly-family.online/tactics/`.
- Create a strategy and select a CAPT location.
- Add markers, sectors, arrows, lines, circles and text. Every object is stored in one of 4 phases.
- Wheel zooms, Shift + drag pans, **Центр** resets the camera.
- Add a direct image URL under `https://i.ibb.co/…/map.png` (PNG/JPG/WebP) and click **Застосувати спільну карту**; the link is persisted in D1 and displayed to other signed-in members.
- The **file upload** option is intentionally local/temporary. It is not uploaded to server, R2 or ImgBB. To share the same background, publish an image separately to ImgBB and enter its direct HTTPS URL.
- Save and copy the strategy link with **Посилання**.
- Leader/deputy may edit all; heads may create and edit only their own strategies; members may view.
- Exact coordinate alignment requires each user to use the same source image size and crop. The editor uses a fixed logical 1000x650 coordinate space.
- Do not use third-party map imagery unless permitted to redistribute it.

## Discord (optional adapter; not live yet)
This repo has no existing Discord bot source, so the adapter is provided as `integrations/discord/tactics-commands.mjs`, **not** registered or deployed into the running bot.

1. In Cloudflare Worker configure `BOT_TACTICS_SECRET` as a random secret of at least 32 characters, using Wrangler secrets (never commit it).
2. In the bot host, configure the same `BOT_TACTICS_SECRET`, along with `CAPT_DISCORD_GUILD_ID` and `CAPT_DISCORD_ROLE_IDS` (comma-separated role IDs).
3. Copy/import `tacticsCommands` into the bot's discord.js v14 slash-command registration routine. Connect `handleTacticsCommand(interaction)` to the bot's existing `interactionCreate` handler.
4. Commands: `/capt-plans` lists recent strategies; `/capt-plan id:<uuid>` returns a direct link. Replies are ephemeral and restricted to configured CAPT roles.
5. The bot uses **HMAC-SHA256 signed GET requests** with a 2-minute timestamp window to `/api/bot/tactics`. The endpoint is read-only and does not rely on website cookies. It returns metadata and links, not graphic-layer data.
6. The linked site still requires a normal authenticated GRIZZLY session to view/edit a strategy. Do not copy session cookies into the bot.

## Deployment checklist
- The PR is a **draft**. Do not merge before the GitHub **Verify Grizzly** workflow finishes successfully and staging browser tests are completed.
- The website's production workflow currently treats only registration migration 0009 as an allowed automatic migration. Therefore **do not merge the feature without explicitly reviewing migration sequencing**; run backup and apply 0010–0012 through the manual migrations process first. Production data must not be changed before review.
- Preserve pre-existing site services (finances, contracts, R2, registration and outbox).
- Verify role-specific CRUD, cross-browser map rendering and Cmd permissions.
- Fully modeled 3D GTA map, camera-flight path, and Discord-side graphical editing are future capabilities and **not implemented in this branch**.

## API
Web session: `GET /api/tactics`, `GET /api/tactics/:id`, `POST /api/tactics`, `PUT /api/tactics/:id`, `DELETE /api/tactics/:id`.
Signed bot: `GET /api/bot/tactics`, `GET /api/bot/tactics/:id`.
