+++
title = "Beat the activity feed baseline"
description = "Improve the time complexity of a staff engineer’s implementation while keeping its behavior intact."
track = "Software engineering"
duration = "35 minutes"
weight = 1
deliverable = "A patch, passing tests, and a before-and-after benchmark."
baseline = "Working staff baseline that scans profiles for each event. Synthetic exercise."
[[downloads]]
label = "Activity feed starter repository (ZIP)"
path = "downloads/activity-feed.zip"
+++

## The brief

A staff software engineer shipped an activity feed that has served small accounts reliably. Larger accounts now request 5,000 events against 5,000 author profiles. Your task is to make the feed scale while retaining its current output and edge-case behavior. Start by inspecting `src/buildFeed.js` and recording the starter’s timings.

## Run the exercise

Unzip the starter repository and change into its directory. Use Node.js to run the same checks and workload before and after editing `src/buildFeed.js`:

```sh
npm test
npm run benchmark
```

The benchmark uses seeded inputs for both implementations, checks their output, and reports median times for 250 and 5,000 events and profiles. Repeat on the same machine. Tiny timings are noisy; use the larger workload and your complexity analysis as the main evidence.

## What to submit

- A patch with regression tests covering order, first-match behavior when IDs repeat, the missing-author fallback, and unchanged inputs.
- The before-and-after medians, plus the time and space complexity in terms of events and profiles.
- A short handoff explaining the change, its memory tradeoff, and how you verified it.

## How to assess it

Correctness is the gate. Compare both revisions with the same tests and inputs, and check that the algorithm scales better as both dimensions grow. A faster result on one small sample is weak evidence by itself.

{{< worked-example >}}
Build a profile lookup once, keeping the first record for each ID. For each event, look up its author and send the result through the existing formatter. Keep the original event order.

For **E** events and **P** profiles, the starter can take **O(E × P)** time. An index reduces expected time to **O(E + P)** with **O(P)** extra storage. The benchmark reports measured medians from your machine. Include those alongside the complexity change.
{{< /worked-example >}}
