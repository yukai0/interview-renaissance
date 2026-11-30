# Activity feed

The feed attaches an author name to each event. `buildFeed(events, profiles)` returns items with `id`, `message`, `author`, and `createdAt`, in the same order as the events. If no profile matches, the author is `Unknown author`. When profiles share an ID, the first match wins. Neither input array nor its records should be changed. Empty inputs are supported.

## Challenge

Our activity feed attaches an author profile to each event. The feed works on small datasets, but it gets slow as the number of events and profiles grows. Investigate the slowdown and improve the implementation while preserving the feed’s behavior. You can use your preferred AI assistant or other tools. When you finish, submit your change with a short handoff explaining what you changed and how you verified it.

Edit `src/buildFeed.js`. Run the tests with Node.js (no dependencies):

```sh
npm test
```

Suggested time is 35 minutes. Run the fixed staff baseline against your current code on two seeded workloads:

```sh
npm run benchmark
```

The benchmark checks outputs before reporting median timings. Run both commands before and after editing, on the same machine. The starter has no dependencies.
