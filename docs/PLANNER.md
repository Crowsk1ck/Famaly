# GRIZZLY Shared Planner — feature branch

This feature introduces a common D1 data model for website planner items.

## Website
- Visit `/planner/` while logged in to the GRIZZLY panel.
- Member access is read-only. Leader, deputy and heads may create records.
- Heads may only modify/delete their own records; leader and deputy may manage all.
- All timestamps are stored in UTC and displayed in the browser's local zone.

## API for site
- `GET /api/planner`: list items (requires GRIZZLY session).
- `POST /api/planner`: create (leader/deputy/head).
- `PATCH /api/planner/:id`: edit (leader/deputy, or creating head).
- `DELETE /api/planner/:id`: delete (same permissions).
- Mutations require the existing `x-grizzly-client: 1` header and same-origin policy.

## Discord bot — integration still required
The Discord bot repository is not available in the linked GitHub installation, so commands and component handlers have NOT been implemented. Do not copy website session cookies into the bot.
Recommended service-to-service integration: signed short-lived JWT / HMAC request with dedicated secret, explicit Discord user-to-site-user linking, replay protection, least-privilege endpoints, and idempotent Discord message updates. Once linked, bot and website should both read/write the same planner_items table through the Worker API.

## Deployment
The new migration `0010_planner.sql` must be reviewed, backed up and applied via the *manual* D1 migrations workflow. Do not merge/deploy this branch before staging tests and bot auth design are complete.

This is an original GRIZZLY planner inspired by a reference URL; WaveX layout/feature parity has not been verified because that site blocked access.
