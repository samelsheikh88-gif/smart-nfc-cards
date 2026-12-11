# Smart NFC Cards
Cloudflare Workers + D1 starter for editable NFC business-card pages.

## Included
- Public permanent profile URLs: `/c/:slug`
- Arabic/English toggle and RTL/LTR layout
- Four themes: luxury, professional, creative, corporate
- Per-card profile, social links, catalog products and gallery
- Admin API protected by `ADMIN_TOKEN`
- D1 schema; R2 binding reserved for media

## Setup
1. Create a Worker connected to this GitHub repository.
2. Create D1 database `smart-nfc-db`; paste its ID into `wrangler.toml`.
3. Create R2 bucket `smart-nfc-media`.
4. Set secret: `npx wrangler secret put ADMIN_TOKEN`
5. Initialize: `npx wrangler d1 execute smart-nfc-db --remote --file=./schema.sql`
6. Deploy: `npx wrangler deploy`

Admin calls require `Authorization: Bearer YOUR_ADMIN_TOKEN`.
- GET/POST `/api/admin/cards`
- PUT/DELETE `/api/admin/cards/:id`
- POST `/api/admin/cards/:id/products`
- PUT/DELETE `/api/admin/products/:id`
- POST `/api/admin/cards/:id/gallery`

Public: `/c/:slug` and `/api/cards/:slug`.

This is a functional starter, not a security-audited production service. Before selling access, add individual customer authentication/authorization, rate limits, abuse protection, backups, upload validation, and test payment-provider checkout links. Never store bank-card data. NFC stores only the permanent URL, not profile data.
