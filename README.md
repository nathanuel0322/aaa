# AAA Maintenance

A time-clock app for the workers at AAA Maintenance. Workers clock in and out from their phones, and the app records where they were each time. Managers pick a day on a calendar and see every worker's shifts, locations, and total hours.

Built with Expo and React Native, so the same code runs on iOS, Android, and the web. Firebase handles sign-in and stores the shifts.

## What it does

- **Clock in and out.** A worker taps one button to start a shift and again to end it. A stopwatch shows how long they've been on the clock.
- **Location on every punch.** The app reads the phone's location at clock-in and clock-out and saves the street address, so managers can confirm the worker was on site.
- **Admin view.** Admins get a calendar instead of the clock. Choosing a day lists each worker's shifts with start and end times, both addresses, and the total work time for the day.
- **Approved workers only.** Anyone can sign up, but an account can't sign in or record hours until a manager adds its email to the approved list.

## Stack

`React Native` `Expo` `Firebase Auth` `Cloud Firestore` `expo-location` `react-native-calendars`

## How the data is stored and protected

- Each day of shifts is one Firestore document, `HoursWorked/YYYY-MM-DD`, keyed by worker.
- Approved workers live in `ApprovedWorkers/{email}`, and admins are listed in `Data/AdminUsers`. Managers edit both in the Firebase console.
- [`firestore.rules`](firestore.rules) only lets approved workers read and write hours. A signed-in worker can check their own approval and nobody else's.

## Running it locally

The app runs on the web against the Firebase emulators, so you can try it without touching the live database. You'll need Node and Java.

1. Install dependencies.

   ```bash
   npm install
   ```

2. Start the Auth and Firestore emulators.

   ```bash
   npx firebase-tools@13 emulators:start --only auth,firestore --project triplea-63044
   ```

3. In a second terminal, fill the emulators with test accounts and a few shifts. The accounts and their password are listed at the top of [`scripts/seed-emulators.mjs`](scripts/seed-emulators.mjs).

   ```bash
   node scripts/seed-emulators.mjs
   ```

4. Start the web app pointed at the emulators.

   ```bash
   USE_FIREBASE_EMULATORS=1 NODE_OPTIONS=--openssl-legacy-provider npx expo start --web
   ```

The app waits for location permission before it leaves the splash screen, so allow it when the browser asks.

To run it on a phone or simulator instead, use `npm run ios` or `npm run android`.

## Status

In active development.
