This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Firestore access

The app's group fund state is stored in the `cttc_funds/state` document. Reads
are public as requested; direct Firestore client writes are denied. All
application writes go through the callable Cloud Function, which checks the
PIN on the server, rate-limits incorrect attempts, and uses a version check to
avoid overwriting newer data.

The app loads the shared state from IndexedDB at startup, then keeps one
Firestore snapshot listener active to refresh the local cache in the background.
The installed PWA caches its app shell and static assets for offline reopening.
Changes submitted offline are kept in a local outbox; the PIN is never stored,
so queued writes require PIN authorization when synchronized. If the cloud
version changed meanwhile, the app keeps the queued state locally and does not
overwrite the newer cloud record.

Set a new secret PIN locally (at least 6 characters; do not put it in source
code or send it in chat), then deploy the rules and function:

```bash
firebase functions:secrets:set FUND_ADMIN_PIN --project cttc-funds
firebase deploy --only functions,firestore:rules --project cttc-funds
```

Cloud Functions deployment may require the Firebase project to use the
pay-as-you-go (Blaze) plan. The app has no bundled member, loan, or transaction
seed data; a first-time launch without a Firestore state starts empty, while
subsequent launches use the saved local cache until synchronization succeeds.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
