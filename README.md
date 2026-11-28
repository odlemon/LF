## Lysp local setup

Node 20+, Next.js 16. Requires the backend running on `http://localhost:8080/api` (see
`../lysp-backend/README.md`).

```bash
npm ci
cp .env.example .env.local   # set NEXT_PUBLIC_API_URL, BACKEND_API_URL, APP_MODE, NEXT_PUBLIC_*_URL
npm run dev:app      # firm workspace  (APP_MODE=firm)   http://localhost:3001
npm run dev:portal   # client portal   (APP_MODE=portal) http://localhost:3002
npm run dev          # marketing site  (APP_MODE=landing) http://localhost:3000
```

Checks: `npx tsc --noEmit -p .`, `npx eslint <files>`, `npm audit --omit=dev`.
Signed-in areas are guarded client-side by `FirmAuthGuard` (`src/app/(app)/layout.tsx`) and
`ClientAuthGuard` (`src/app/client-portal/layout.tsx`); the backend enforces every permission
server-side regardless. Seeded logins are listed in the backend README (emails only).

---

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

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
