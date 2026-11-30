# Portal plan

The static scenario library provides task briefs, local exercises, review criteria, and worked submissions. These materials can seed a future hosted workspace with candidate accounts and independently verified results.

## Candidate portal

A candidate opens a private invitation, reviews the task and AI policy, then starts when ready. The workspace saves progress durably and lets them submit a fixed code revision or program artifact with a handoff. A status screen confirms receipt and shows only their own assignments and feedback the hiring team has released. The server records timing according to the assignment policy.

## Interviewer portal

A challenge editor starts from a template or authorized starter repository. An interviewer defines the brief, time policy, allowed tools, verification checks, and task-specific rubric. An invitations screen tracks invited, started, and submitted assignments. A review screen shows the submitted diff, server verifier results, benchmark delta, and handoff; reviewers record structured ratings and notes and decide which feedback to release. Access is scoped to the hiring team and the relevant challenge.

## Shared model

- **Challenge**: stable identity and ownership.
- **ChallengeVersion**: immutable task, repository snapshot, policy, checks, and rubric.
- **Assignment**: candidate invitation pinned to a specific ChallengeVersion and its lifecycle state.
- **Attempt**: candidate work session and timing tied to an Assignment.
- **Submission**: immutable code revision and handoff tied to an Attempt.
- **RunResult**: verifier or benchmark evidence tied to an exact revision and execution environment.
- **Review**: structured ratings, notes, reviewer identity, and release state tied to a Submission.

Authentication and role-based authorization would restrict access to candidates' own assignments and authorized hiring-team members. Private repository access needs narrowly scoped credentials and isolated snapshots. Server-side grading should run untrusted submissions in disposable, resource-limited environments with no secrets or network access, using protected checks and reproducible benchmarks. Browser data and fixtures are not sufficient for hiring decisions.

## Next milestone

Build a seeded interviewer review that pairs a scenario with a sample patch or program artifact, any applicable test or benchmark evidence, and a handoff. Then connect the review to a private assignment flow using authentication, versioned durable storage, and independent server-side verification.
