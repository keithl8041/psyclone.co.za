# psyclone.co.za

Keith Lawrence's portfolio: one page, styled as an AI context window, with a working shell.

```bash
npm install
npm run dev      # build, then serve with Cloudflare's local runtime
npm test         # build, then check content, links, shell and Worker
npm run deploy   # test, then publish to www.psyclone.co.za
```

## Add or change a project

Edit `src/projects.json` and add a 960x504 WebP to `public/img/`. The page, shell, `llms.txt`, terminal version and structured data are all built from that file. Update the project list in `tests/site.test.mjs` too.

- `access` is `open` (an open source licence), `public` (code can be read, but isn't open source) or `private`.
- Git figures are copied in by hand. Update `asOf` when you refresh them.
- Everything in `projects.json` is published, so keep private details out of it.

## Linking here

- One project: `https://www.psyclone.co.za/#turtlescript`
- Short version: `https://www.psyclone.co.za/?view=compact`
- Plain text: `https://www.psyclone.co.za/llms.txt`, or `curl -L psyclone.co.za`

## The "by psyclone" badge

The sites listed here link back to the homepage (`https://www.psyclone.co.za/`, no `#project`) with `by-psyclone.svg`, a one-line version of the header cyclone. The top bar uses the same badge without the "by". `scripts/mark.mjs` draws both, plus still versions for people who prefer reduced motion. Each site serves its own copy, so after a change copy `public/by-psyclone*.svg` to each of them.

## Domain

`wrangler.jsonc` claims `www.psyclone.co.za` and `psyclone.co.za`, and Cloudflare makes those web records. The domain also carries email: leave its MX and SPF records alone.
