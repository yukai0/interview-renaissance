+++
title = "Recover an existing program"
description = "Take over a migration with slippage and conflicting priorities, then produce a credible recovery plan."
track = "Technical program management"
duration = "40 minutes"
weight = 4
deliverable = "An executive status update, a two-week recovery plan, and a decision log."
baseline = "8 of 12 services migrated, 3 weeks to the target, 4 remaining services."
[[downloads]]
label = "Program recovery worksheet (Markdown)"
path = "downloads/program-recovery.md"
+++

## The brief

You inherit a migration from a legacy logging pipeline. Eight of twelve services have moved, and the announced cutover is three weeks away. Four remain:

- **Catalog and Search** are ready for migration this week. Their owners can validate each service in a day.
- **Billing** needs a schema fix from the platform team. The team estimates one week for the fix and Billing needs two days to validate it.
- **Identity** cannot move before a security review in week four. Security has no earlier slot.

The legacy pipeline costs $8,000 per week after the deadline. Finance wants it shut down on schedule, and Security requires a successful rollback rehearsal before disabling it. The platform team must keep one engineer on operations.

## What to submit

- A short executive update that says whether the date is at risk, what’s blocking it, and what decision is needed this week.
- A ten-business-day recovery plan with owners, dates, dependencies, and criteria for whether each service can move.
- A decision log comparing a staged cutover with an extension. State what can be verified, what still needs approval, and when to escalate.

## How to assess it

Look for active management of the critical path, realistic handling of the security constraint, and a clear communication cadence. The plan should explain what happens if Billing slips or a rollback rehearsal fails.

{{< worked-example >}}
**Status:** Migrate Catalog and Search this week. Platform owns the Billing schema fix by Friday, Billing owns two days of validation next week, and Security keeps the week-four Identity review.

**Sponsor decision:** Approve staged migration and authorize up to one week of legacy overlap, budgeted at $8,000. Keep the legacy pipeline until Identity is cleared and the rollback rehearsal passes. Confirm that both pipelines can operate safely in parallel this week.

**Escalation:** Escalate the same day if Billing’s fix misses Friday or parallel operation is unsafe. Publish a twice-weekly status note with the remaining service owners, blockers, and revised shutdown date.
{{< /worked-example >}}
