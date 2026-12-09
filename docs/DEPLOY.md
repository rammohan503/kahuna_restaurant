# Setup and deployment guide

Everything you need to take Tabletop from this folder to staff phones. Follow the parts in order.

| Part | What you do | Time |
|---|---|---|
| 1 | Run everything on your computer to try it | 20 min |
| 2 | Set up push notifications (Expo + Firebase, Apple for iPhones) | 30 min |
| 3 | Put the backend on a server with HTTPS | 30 min |
| 4 | Build the app and install it on staff phones | 30 min |
| 5 | Go-live checklist | 15 min |

---

## What you need

| Item | Why | Cost |
|---|---|---|
| Node.js 20 or newer (nodejs.org) | Runs the backend and builds the app | Free |
| A Linux server (Ubuntu 22.04/24.04, 2 GB RAM is enough) with Docker | Hosts the API and MySQL | About ₹500–1,000 per month |
| A domain name (for example `api.yourrestaurant.com`) | HTTPS, which phones require for production apps | About ₹800 per year |
| Expo account (expo.dev) | Builds the app and delivers push notifications | Free tier is enough |
| Firebase project (console.firebase.google.com) | Android push notifications (FCM) | Free |
| Google Play developer account (optional) | Only if you publish on the Play Store | $25 once |
| Apple Developer Program (only for iPhones) | iOS builds and push notifications | $99 per year |

Android staff phones can use a directly shared APK, so Play Store and Apple accounts are optional.

---

## Part 1: Run it on your computer

### 1.1 Database and backend

You need a MySQL 8 server. The easiest way is Docker:

```bash
docker run -d --name mysql -p 3306:3306 \
  -e MYSQL_ROOT_PASSWORD=rootpw -e MYSQL_DATABASE=restaurant \
  -e MYSQL_USER=restaurant -e MYSQL_PASSWORD=restaurantpw mysql:8.4
```

(Or install MySQL yourself and create a user that can create tables in a database named `restaurant`.)

```bash
cd backend
cp .env.example .env
# edit .env: set JWT_SECRET to a long random string, DB_USER=restaurant, DB_PASSWORD=restaurantpw
npm install
npm run setup     # creates tables + sample menu, 3 blocks, 4 kitchens, users
npm run dev       # API on http://localhost:4000  (check http://localhost:4000/health)
```

Sample sign-ins created by `npm run setup`:

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `Admin@123` |
| Waiter | `waiter1`, `waiter2` | `Welcome@123` |
| Cook | `cook_main` (Main Kitchen), `cook_tandoor`, `cook_chinese`, `cook_bar` | `Welcome@123` |

Change all of these in **Manage > Staff** before real use.

### 1.2 The app

```bash
cd mobile
cp .env.example .env
# set EXPO_PUBLIC_API_URL to http://YOUR-COMPUTER-LAN-IP:4000  (phone and computer on the same Wi-Fi)
npm install
npx expo install --fix     # aligns package versions with your Expo SDK
npx expo start
```

Scan the QR code with the **Expo Go** app to try the screens. Expo Go cannot receive push notifications on Android, so for alerts use a development build (Part 2.4). Live updates between phones (new order appears on the kitchen screen) work in Expo Go because they use a socket, not push.

To try the full flow, sign in as `waiter1` on one phone and `cook_tandoor` on another (or an emulator).

---

## Part 2: Push notifications

Push notifications reach phones even when the app is closed. The path is: your API → Expo push service → Google (Android) or Apple (iPhone) → phone.

### 2.1 Link the app to your Expo account

```bash
npm install -g eas-cli
cd mobile
eas login
eas init            # creates the project and prints a projectId
```

Copy the `projectId` into `mobile/app.json` under `extra.eas.projectId`. Also change `ios.bundleIdentifier` and `android.package` from `com.yourrestaurant.tabletop` to your own (reverse domain style, lowercase). These cannot change after you publish.

### 2.2 Android (Firebase Cloud Messaging)

1. In the Firebase console create a project, then **Add app > Android**. Use your `android.package` value.
2. Download `google-services.json` and place it in `mobile/` (next to `app.json`).
3. In Firebase: **Project settings > Service accounts > Generate new private key**. Save the JSON file somewhere safe and never commit it.
4. Upload that key to Expo: run `eas credentials`, choose **Android**, then your build profile, then **Google Service Account Key for Push Notifications (FCM V1)**, and upload the file.

### 2.3 iPhone (Apple Push Notification service)

Needs the paid Apple Developer account. Run `eas build --platform ios` and answer **yes** when asked to set up push notifications. EAS creates the Apple key for you. Skip this part if you only use Android.

### 2.4 Development build for testing push

```bash
cd mobile
eas build --profile development --platform android     # gives you an installable APK
npx expo start --dev-client
```

Install that APK, sign in, and tap **Send a test alert** on the Profile screen. A notification should arrive. If you also place an order as a waiter, the cook's phone should buzz even with the app closed.

### 2.5 Optional: protect your push channel

In the Expo dashboard, open **Access tokens**, create a token, and put it in the backend as `EXPO_ACCESS_TOKEN`. Then enable "enhanced push security" for the project.

---

## Part 3: Deploy the backend on a server

### 3.1 Prepare the server

1. Create an Ubuntu server and note its IP address.
2. At your domain registrar add an **A record**: `api.yourrestaurant.com` → your server IP.
3. SSH in and install Docker:

```bash
curl -fsSL https://get.docker.com | sh
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```

Do not open port 3306. The database stays private inside Docker.

### 3.2 Start everything

Copy the project folder to the server (`git clone` or `scp`), then from the project root (where `docker-compose.yml` is):

```bash
cp .env.example .env
nano .env      # set strong values: JWT_SECRET, DB_PASSWORD, DB_ROOT_PASSWORD
nano Caddyfile # replace api.yourrestaurant.com with your domain
docker compose up -d --build
docker compose exec api npm run setup     # first time only
```

Caddy gets and renews the HTTPS certificate by itself. Check `https://api.yourrestaurant.com/health` in a browser: you should see `{"ok":true}`.

### 3.3 Day-to-day operations

| Task | Command |
|---|---|
| See logs | `docker compose logs -f api` |
| Update after code changes | `git pull && docker compose up -d --build` |
| Restart | `docker compose restart api` |
| Backup database | `docker compose exec db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" restaurant' > backup-$(date +%F).sql` |
| Restore | `docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" restaurant' < backup.sql` |

Schedule the backup command daily with `crontab -e` and copy the files off the server (for example to cloud storage). A restaurant's sales records are worth protecting.

### 3.4 Using a managed MySQL instead

If you prefer a hosted database, remove the `db` service from `docker-compose.yml`, and set `DB_HOST`, `DB_USER`, `DB_PASSWORD` and `DB_NAME` for the `api` service to your provider's values. Run `npm run setup` once.

### 3.5 No server? Platform hosting

Any host that runs Node.js 18+ works (Render, Railway, Fly.io and similar). Deploy the `backend` folder, set the environment variables from `backend/.env.example`, connect a MySQL database, run `npm run setup` once, and make sure the platform supports WebSockets (all of these do). Keep one instance only, because live updates are held in memory.

---

## Part 4: Build and install the app

1. Edit `mobile/eas.json` and set `EXPO_PUBLIC_API_URL` in the `preview` and `production` profiles to `https://api.yourrestaurant.com`.
2. In `mobile/app.json`, change `"usesCleartextTraffic": true` to `false` for release builds. It is only needed to talk to a plain `http://` server on your Wi-Fi during development.

**Android, share an APK directly (simplest):**

```bash
eas build --platform android --profile preview
```

EAS gives you a download link and QR code. Open it on each staff phone, allow "install unknown apps" once, and install.

**Android, Google Play:** `eas build --platform android --profile production`, then upload the `.aab` in Play Console (or `eas submit`).

**iPhone:** `eas build --platform ios --profile production`, then `eas submit --platform ios` to send it to TestFlight/App Store Connect.

After the first install, staff open the app, sign in, and tap **Allow** on the notification permission prompt.

---

## Part 5: Go-live checklist

- [ ] Changed every sample password; created real staff in **Manage > Staff**
- [ ] Replaced the sample menu in **Manage > Menu items** and checked each dish's kitchen
- [ ] Set your blocks, tables and kitchens to match the restaurant
- [ ] **Settings**: restaurant name, address, GSTIN, FSSAI, GST rate and price mode
- [ ] Confirmed the GST rate and whether menu prices include GST with your accountant
- [ ] HTTPS works and port 3306 is closed
- [ ] Daily database backup is running and a restore has been tested once
- [ ] Test order placed end to end: waiter → each kitchen → ready alert → served → bill
- [ ] Cooks' and waiters' phones allow notifications and have battery optimisation turned off for the app (some Android phones delay alerts otherwise)

---

## Troubleshooting

| Problem | Fix |
|---|---|
| App says "Can't reach the server" | Check `EXPO_PUBLIC_API_URL`. On a local network use your computer's LAN IP, not `localhost`. Release builds need `https`. |
| Login works but nothing updates live | Your proxy must pass WebSocket traffic. The included Caddy setup does. |
| No push on Android in Expo Go | Expected. Use a development or preview build. |
| No push at all | Needs a real phone, notification permission, a valid `projectId`, and the FCM key uploaded with `eas credentials`. Use **Send a test alert** to isolate it. |
| Push arrives late on some Android phones | Turn off battery optimisation for the app in phone settings. |
| `Set a strong JWT_SECRET` on server start | Edit `.env` and set a long random value. |
| Table says it is taken by another waiter | Only that waiter or an admin can add to it. An admin can open it from the Floor tab. |
| Build fails on `google-services.json` | Place the Firebase file in `mobile/`, or remove the `googleServicesFile` line if you only build for iPhone. |
| Expo SDK version warnings | Run `npx expo install --fix` inside `mobile`. |
