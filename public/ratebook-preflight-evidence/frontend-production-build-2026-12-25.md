# Frontend production build — 25 December 2026

Command:

```powershell
$env:NEXT_DIST_DIR='.next-build'
npm run build
```

Result: exit 0. Next.js compiled the optimized production bundle, completed its TypeScript validation, generated route data, and emitted the production route table.

The build used `.next-build` so it did not share the regular `.next` output directory with the development server. This was a local build only; no service was published or deployed.

Next.js printed a middleware-to-proxy deprecation notice. The notice did not fail the build; migrate the middleware entry deliberately in a separately verified change.
