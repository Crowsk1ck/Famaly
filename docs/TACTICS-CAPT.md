# GRIZZLY tactical CAPT planner (screenshot reference)

## What is implemented in this draft PR
- `/tactics/` browser drawing editor: select, marker, arrow, line, circle, firing sector, text.
- Color palette, line width, sector angle/range, location presets, zoom and 4 phases.
- Shared named strategy library with authenticated `GET/POST/PUT/DELETE /api/tactics` API.
- Strategies persist geometric layers in D1 `capt_strategies` (`0011_capt_strategies.sql`).
- Leader/deputy create and edit all strategies; head can create and edit only their own strategies; regular members view.
- Local client-only background image upload for drawing over a screenshot/map.
- Separate earlier `/planner/` event scheduler is still available.

## Important limits
- **Not 3D terrain.** The screenshot shows a 3D game world, but no licensed GTA 5 scene/terrain geometry or aerial-map tiles are available. The editor uses a schematic grid, optionally replaced by a locally uploaded map image. This is intentionally disclosed in the UI.
- The background image is **not shared or uploaded**; only tactics/coordinates are persisted. Before collaborative use, provision a stable same-size map image for every user.
- The Discord bot is **not yet modified**: its repository was not accessible. Do not copy website session cookies into the bot.
- The interface is an original implementation based on the user's screenshot, not a byte-for-byte clone of WaveX.
- No production deployment/migrations performed. Do not merge until tests and staging checks pass.

## Remaining integration steps
1. Add trusted map assets for the CAPT locations, and decide on an actual 3D engine/model pipeline if 3D is required.
2. Link Discord user IDs to GRIZZLY accounts securely; add a separate bot-to-worker API credential with timestamp, HMAC signature and replay protection, rather than reusing cookies.
3. Implement Discord bot strategy listing, snapshot/links, and (if needed) editing commands against the same tactics API.
4. Back up D1, inspect pending migrations 0010 and 0011, apply them separately via manual workflow, then test in staging.
5. Run npm test, browser interactions and permission/security checks, and only then consider merging.
