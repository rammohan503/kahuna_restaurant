# Tabletop: restaurant ordering app

A role-based restaurant system. Waiters take orders by table, each dish is routed to the kitchen that cooks it, cooks mark dishes ready, the waiter is alerted (push + live), serves, and closes the table with a GST bill. Admins configure everything.

```
restaurant-app/
  backend/      Node.js + Express + MySQL + Socket.io + Expo push (REST API)
  mobile/       React Native (Expo) app for waiter, cook and admin
  docs/DEPLOY.md  Step-by-step setup and deployment
  docker-compose.yml, Caddyfile   One-server deployment with automatic HTTPS
```

## What it does

**Waiter**
- Sign in, pick a block, see every table's live status (free, yours, taken, ready to serve)
- Menu with search, categories, veg/non-veg marks, per-dish notes, "sold out" labels
- The order sheet shows which kitchen each dish goes to; one send splits across kitchens
- Running-order view per table with item status (Waiting, Cooking, Ready, Served)
- Push and live alert when food is ready; tap the alert to open that table
- Mark served, add more rounds, open other tables in between
- Bill with CGST/SGST, service charge, round-off; pay by cash, card or UPI; share or print a PDF receipt

**Kitchen cook** (sees only their own kitchen)
- Ticket board, oldest first, with table, waiter, quantities, notes, timers that turn amber and red
- Start, Ready, or All ready; sound, vibration and push on new tickets
- Stock switch to mark a dish out of stock (hidden from waiters immediately, admin notified)

**Admin**
- Live dashboard: sales, bills, tables in use, kitchen queues
- Manage blocks, tables, kitchens, categories, menu items (with the kitchen each dish belongs to), and staff
- GST settings: on/off, default rate (suggested 5%), per-dish rate, tax added on top or included, GSTIN, FSSAI, service charge
- Reports: revenue, GST collected, best sellers, by waiter, by payment type, daily chart

## How routing and billing work

- Each menu item belongs to exactly one kitchen. When a waiter sends an order, the server splits it into one ticket per kitchen and alerts only those cooks.
- Adding more items later creates a new "round" ticket on the same order.
- Only one open order exists per table (enforced by the database), so two waiters cannot double-book a table.
- All bill maths runs on the server, so the preview and the final bill always match. GST rate comes from your settings, never from the phone.

## Quick start

See `docs/DEPLOY.md`. The short version:

```bash
cd backend && cp .env.example .env && npm install && npm run setup && npm run dev
cd ../mobile && cp .env.example .env && npm install && npx expo install --fix && npx expo start
```

## Design system (UI/UX)

Built following the principles of the UI UX Pro Max skill (restaurant/hospitality product type, mobile stack) and the frontend design guidance:

- **Palette:** deep petrol (#14606B / #0F4650) for trust and calm under pressure, saffron (#F2A62B) as the single "act now" accent, soft tinted surfaces on a cool off-white. All text pairs pass 4.5:1 contrast.
- **Type:** Plus Jakarta Sans, five weights, a defined scale (display 30, title 22, heading 17, body 15, small 13).
- **Icons:** Ionicons vector icons only, never emoji; each has an accessibility label where tappable.
- **Status is never colour alone:** every state (Waiting, Cooking, Ready, Served) has an icon and a word.
- **Touch targets** are at least 44 pt; primary actions are full-width and thumb-reachable at the bottom.
- **Motion** is limited to press feedback and sheet transitions; haptics confirm actions and new tickets.
- **Copy** is plain and specific: "Send to kitchen", "Mark as served", errors say what to do next.
- Empty, loading and error states are designed for every list.

## Limits of version 1

- One bill per table (no split bills yet); no discounts for waiters (admin only)
- Waiters can remove an item only before the kitchen starts it; after that an admin must remove it
- Needs an internet connection (no offline queue)
- Receipts are PDF/AirPrint; direct thermal-printer (ESC/POS) printing is not included
