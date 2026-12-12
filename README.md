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

## Firestore security

The app's group fund state is stored in the `cttc_funds/state` document. The
included [Firestore rules](./firestore.rules) restrict reads and writes to
authenticated Firebase users with the `admin: true` custom claim. They validate
the state document's top-level fields and prevent deletion. The application
uses Firebase Email/Password sign-in and checks this claim before reading data.

Deploy the rules with:

```bash
firebase deploy --only firestore:rules --project cttc-funds
```

Enable Email/Password in Firebase Authentication and assign the `admin: true`
custom claim to authorized administrators using a trusted Admin SDK environment
before deploying these rules. The app has no bundled member, loan, or
transaction seed data; it displays Firestore data and reports an empty or
permission-denied state rather than silently substituting local data.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
