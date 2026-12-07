# IB Connect profile view tracking

## What this function does

`recordProfessionalProfileView` is a callable Cloud Function deployed in
`africa-south1`. It checks that the target professional exists and is both
approved and active. It then atomically increments `profileViews` and creates
an idempotency event in `profileViewEvents`.

The browser stores a random visit ID in sessionStorage per professional. This
counts at most one view for that professional per browser tab session. A new
tab session can count a new view. Founder Dashboard listens to Firestore
snapshots, so its displayed count updates without a manual refresh.

The client cannot write profile counters or view events directly. Existing
Firestore rules deny client writes to both collections; the Admin SDK function
performs the trusted write.

## Local setup

From this directory:

```sh
npm install
npm run lint
```

The Functions runtime is configured for Node.js 22. Deploy using the Node 22
runtime; the local machine may use a newer Node version for development.

## Before production deployment

1. In Firebase Console, register the web app with App Check using reCAPTCHA v3.
2. Add the resulting site key as `VITE_FIREBASE_APP_CHECK_SITE_KEY` to the
   root `.env.local` and to the production hosting environment.
3. Rebuild the frontend after setting the key.
4. In `index.js`, change `enforceAppCheck: false` to `true`. Do not deploy
   with enforcement enabled until the site key is configured in every live
   frontend environment.
5. Deploy the callable function with
   `firebase deploy --only functions:recordProfessionalProfileView`.
6. Enable a Firestore TTL policy for `profileViewEvents.expiresAt` so
   idempotency records are automatically cleaned up after 30 days. With
   Google Cloud CLI installed and authenticated, run:

   ```sh
   gcloud firestore fields ttls update expiresAt --collection-group=profileViewEvents --enable-ttl --project=ib-connect-ae936
   ```

7. Test with an approved/active professional: open their profile in a fresh
   tab session, confirm the count increments once, refresh and confirm it does
   not increment again, then open a new tab session and confirm one further
   increment. Keep the Founder Dashboard open to verify its live update.

## Billing and deployment caution

Cloud Functions deployment requires the Firebase project to be on the Blaze
(pay-as-you-go) plan. Review the Google Cloud/Firebase pricing and set budget
alerts before enabling billing. No function deployment is performed by local
build or install commands.

## App Check status

The frontend initializes App Check only when
`VITE_FIREBASE_APP_CHECK_SITE_KEY` is present. The callable currently has
App Check enforcement disabled until the site key is configured and verified.
Do not treat the endpoint as production-hardened until enforcement is enabled.
