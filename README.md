# Clubpromfg

The backend also serves the Cart Covers storefront from the same Express process. Cart Covers
requests are dispatched by the `x-requested-with: cartcovers` header and use isolated
`cartcover_*` MySQL tables; ClubPro routes and Prisma tables remain unchanged.

Set `DATABASE_URL` to the shared MySQL database, `JWT_SECRET` to a secret of at least 32
characters, and keep the existing SMTP settings for order email. Cart Covers catalog seeding is
enabled by default; set `CART_COVER_SEED_ON_START=false` to disable it. Use
`CART_COVER_ADMIN_EMAIL` and `CART_COVER_ADMIN_PASSWORD` for its separate admin login, and
`CART_COVER_ORDER_NOTIFICATION_EMAIL` for internal new-order notifications.

Cart Covers uses the existing Fishbowl credentials and UPS/FedEx/Dime shipping configuration.
Fishbowl sales orders are created when an order is set to `processing` and only once per order.
For QuickBooks Online, use the same integration account credentials:
`QUICKBOOKS_CLIENT_ID`, `QUICKBOOKS_CLIENT_SECRET`, `QUICKBOOKS_REALM_ID`, and
`QUICKBOOKS_REFRESH_TOKEN`. Set `QUICKBOOKS_ENVIRONMENT=sandbox|production` only to
switch environments. Cart Covers and ClubPro use the same QuickBooks account, while
invoice/customer names and private notes derive their brand from the order's `website`.