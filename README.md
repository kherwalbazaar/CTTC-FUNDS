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

## Firestore access & Server-side Admin PIN

The app's group fund state is stored in the `cttc_funds/state` document. Reads
are public; direct Firestore client writes are denied by `firestore.rules`.
All write operations go through Next.js server Route Handlers (`/api/admin/authorize`,
`/api/admin/revoke`, and `/api/group-fund/save`) using `firebase-admin`, which
verifies `FUND_ADMIN_PIN` on the server, rate-limits incorrect attempts, issues
short-lived server-verified admin session tokens, and uses an optimistic version
check to avoid overwriting newer data.

Configure these environment variables locally (in `.env.local`, gitignored) and on
your Next.js deployment host (e.g., Vercel):

- `FUND_ADMIN_PIN` — the administrator PIN (at least 6 characters; do not commit to git)
- `FIREBASE_SERVICE_ACCOUNT_JSON` — Firebase service account JSON string (or `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`, or `GOOGLE_APPLICATION_CREDENTIALS`)
- `FIREBASE_PROJECT_ID` — `cttc-funds` (optional, defaults to `cttc-funds`)

Deploy the Firestore read-only rules:

```bash
firebase deploy --only firestore:rules --project cttc-funds
```

The app loads the shared state from IndexedDB at startup, then keeps one
Firestore snapshot listener active to refresh the local cache in the background.
The installed PWA caches its app shell and static assets for offline read-only
reopening.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
