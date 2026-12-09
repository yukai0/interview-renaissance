# Patchwork

Patchwork demonstrates practical engineering and technical program management assessments. Hugo generates the homepage and four practice workspaces. **Begin** starts the timer and opens each scenario’s files in an embedded VS Code workbench. Narrow screens use the compact Monaco editor. You can switch files, edit, and submit from the browser. **Download starter ZIP** is optional. To run the provided tests and benchmark, use a local environment.

## Preview locally

Install [Hugo](https://gohugo.io/installation/) and Node.js 22 or newer. The deployment workflow uses Hugo 0.147.9. From the project root:

```sh
npm ci
npm run build:editor
hugo --baseURL http://localhost:8000/
python3 -m http.server 8000 --bind 127.0.0.1 --directory public
```

Visit [the homepage scenarios](http://localhost:8000/#scenarios). Press **Ctrl+C** to stop the server. Rerun Hugo after editing or use `hugo server --baseURL http://localhost:1313/ --disableLiveReload` for continuous rebuilds without an injected script.

**Submit** saves changed project files, notes, and any optional attachment in your browser and stops the timer. **See mock review** opens a separate fictional AI-assisted example without requiring a submission. **Restart** restores the starter files and returns to **Begin**. To serve the mock examples through the local demo backend, build the editor as above and run:

```sh
hugo --config hugo.toml,hugo.backend.toml --baseURL http://localhost:8000/
node server/demo.mjs
```

Open [localhost:8000](http://localhost:8000/#scenarios). The loopback server serves the built site and returns a fixed example from `data/mock_reviews.json` at `POST /api/review`. The request contains the scenario identifier. Practice drafts and the countdown stay in the browser. The review verdict, pros, cons, and evidence all belong to the fictional example.

## Scenario files

- Edit the four scenario briefs in `content/demo/`.
- The in-browser file list for each scenario is in `data/practice_projects.json`. Hugo reads the listed starter files from their source folders. The editor bundle and workers are built into `static/editor/` and served from the site’s own origin.
- Edit the activity feed starter, checks, and benchmark in `examples/activity-feed/`. Run `npm test` and `npm run benchmark` there using Node.js. Refresh the published starter archive after changes with `python3 -m zipfile -c static/downloads/activity-feed.zip examples/activity-feed/*`.
- The billing export exercise and program management worksheets live in `static/downloads/`. The billing starter intentionally fails one acceptance check; the task is to make the full suite pass.
- See [the portal plan](docs/portal-plan.md) for a possible future hosted workflow.

## Publish to GitHub Pages

The repository previously published the root of `main` directly. That deployment contains the landing page but lacks `/demo/`. Publish the generated site with the workflow in `.github/workflows/pages.yml`:

1. In the repository’s **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
2. Commit the Hugo source and workflow in a checkout of the GitHub repository and push to `main`. When replacing the old source, remove its root `index.html`, `styles.css`, `favicon.svg`, and `script.js`. The generated `public/` directory is ignored.
3. Open **Actions → Deploy Patchwork to GitHub Pages** and wait for the workflow to succeed. Use **Run workflow** on `main` to retry manually. Subsequent pushes to `main` rebuild and publish automatically.

The workflow passes the Pages URL to Hugo so assets, links, scenario routes, and the custom 404 page work below the repository prefix. After deployment, open [the hosted homepage scenarios](https://yukai0.github.io/interview-renaissance/#scenarios). See the [Hugo deployment guide](https://gohugo.io/host-and-deploy/deploy-to-github-pages/) and [GitHub Pages 404 guidance](https://docs.github.com/en/pages/getting-started-with-github-pages/troubleshooting-404-errors-for-github-pages-sites).
