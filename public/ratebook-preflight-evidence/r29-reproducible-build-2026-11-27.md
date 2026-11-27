# R29 · Reproducible build (local verification only, 27 Nov 2026)

**Scope:** proves both halves build from source on this machine with recorded commands. **This is not a deployment.** Nothing is published to any server; production rollout is held until the whole programme is complete.

## Frontend (Next.js 16.2.6, Turbopack)
```powershell
Set-Location lysp-frontend
$env:NEXT_DIST_DIR = '.next-build'   # separate output so the running `next dev` (.next) is untouched
npx next build
```
- Result: exit 0, 154 s; every route compiled (static, SSG and dynamic table printed).
- Only warning: Next's deprecation notice for the `middleware` file convention (rename to `proxy`); no type or lint errors.
- `NEXT_DIST_DIR` is supported in `next.config.ts` (`distDir: process.env.NEXT_DIST_DIR || ".next"`); `/.next-*/` is git-ignored.
- `npx tsc --noEmit -p .` also passes (exit 0).

## Backend (Java 21, Maven)
```powershell
Set-Location lysp-backend
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-21'
.\mvnw.cmd -q -pl app -am -DskipTests package   # produces app/target/app-1.0.0-SNAPSHOT.jar
```
- Packaged repeatedly today for the local stack; the targeted Ratebook/Preflight suite (281 tests, 0 failures, 10 Postgres-only skipped) runs with the same wrapper.
- Liquibase applies all module changelogs on start (`includeAll`), so schema is reproducible from source.

## Open (tracked, not blocking R29 acceptance)
- Liquibase default contexts include `dev,test,local` demo seeds; a firm-private install must run with `prod` context (see R31 definition).
- Middleware → proxy rename (cosmetic deprecation).
