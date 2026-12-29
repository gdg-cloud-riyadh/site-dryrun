# GDG Cloud Riyadh site (DRY RUN copy)

The chapter site: static pages built from JSON in `data/`, served by a small Node server on Cloud Run.
No dependencies, Node 22 or later.

```bash
npm test        # build into a temp folder and check every page
npm run dev     # build, then serve on http://localhost:8080
```

Adding a page: see [AGENTS.md](AGENTS.md). The open issues are written up in `.github/issues/`.

## How changes go live

- **While an agent works:** run `npm run dev` in its worktree (`PORT=8081 npm run dev` for a second one).
  The page rebuilds and the browser reloads on every change to `src/`, `data/` or `public/`.
- **On every pull request:** `.github/workflows/cloud-build.yml` hands the PR to Cloud Build
  (`cloudbuild-pr.yaml`). It runs the tests, then deploys the PR as a tagged Cloud Run revision that gets no traffic,
  and comments the preview URL on the PR: `https://pr-<number>---<service-host>`.
- **On merge to main:** Cloud Build (`cloudbuild.yaml`) tests again and sends all traffic to the new revision.
- **Fallback:** `.github/workflows/pages.yml` publishes to GitHub Pages. Run it by hand from the Actions tab.

GitHub signs in to Google Cloud with Workload Identity Federation, so no keys live in the repo.
The workflow reads three repo variables: `GCP_PROJECT`, `GCP_WIF_PROVIDER` and `GCP_DEPLOY_SA`.

## Google Cloud setup

Region: Doha (`me-central1`). Dammam (`me-central2`) needs a request to Google sales before it opens to new projects. Service accounts:

- `github-deployer`: what GitHub Actions signs in as. It can submit builds and read the service.
- `site-builder`: what Cloud Build runs as. It can push images and deploy to Cloud Run.
- `site-runtime`: what the Cloud Run service runs as. It has no roles.

Protect `main` in GitHub: require a pull request, and require the `cloud-build` check to pass.

## Data

- `data/events-2027.json`: the 2027 series. `status` is `published`, `draft` or `planned`.
- `data/past-events.json`: sessions so far. Add slide and recording links as they're published.
- `data/talk-bank.json`: topics we want speakers for.
- `data/chapters.json`: Saudi GDG chapters, from public gdg.community.dev data (17 Dec 2026).

> Dry-run copy of gdg-cloud-riyadh/site for rehearsing the live demo. Deploys to the separate Cloud Run service gdg-cloud-riyadh-site-dryrun.
