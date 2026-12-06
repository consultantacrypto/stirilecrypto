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

## Newsletter unsubscribe

Subscribers are rows in `public.abonati`. Each unsubscribe link is an HMAC of that row's id (`NEWSLETTER_UNSUBSCRIBE_SECRET`); the email is not in the link. Generate one with:

```bash
export NEWSLETTER_UNSUBSCRIBE_SECRET='...'
npx tsx scripts/unsubscribe-link.ts --id <subscriber-uuid>
```

`--email` and `--all` only SELECT. They do not write. Confirmation is a POST on `/newsletter/dezabonare`; opening the link does not unsubscribe. Apply `supabase/abonati-unsubscribe.sql` by hand and set `NEWSLETTER_UNSUBSCRIBE_SECRET` before the flow can record anything. Details: [docs/newsletter-unsubscribe.md](docs/newsletter-unsubscribe.md).

## Affiliate event tracking

Anonymous first-party events for affiliate and wallet traffic: `view`, `click`, and `code_copy`. They record the partner, product, placement, article slug, page path, a random session id, and the landing-page UTM parameters. They do not record IP addresses, user agents, email addresses, or the affiliate URL.

Both switches default to off. Nothing is sent or stored unless each value is exactly `true`:

- `AFFILIATE_TRACKING_ENABLED` — server
- `NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED` — browser, baked in at build time

`supabase/sc-affiliate-events.sql` is not applied by the app, by CI, or by a deploy. It needs a separate go-ahead before either flag is turned on. The rollback is the comment at the bottom of that file:

```sql
BEGIN;
DROP VIEW IF EXISTS public.sc_affiliate_click_daily;
DROP TABLE IF EXISTS public.sc_affiliate_click_events;
COMMIT;
```

With the flags off, the site does not call `/api/track/affiliate`. Turning the flags on for a Vercel Preview requires a new Preview deployment. Leave them unset in Production until the table exists.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
