+++
title = "Ship a project issue against the clock"
description = "Reproduce a billing export bug, ship a narrow fix, and beat a reference completion time."
track = "Software engineering"
duration = "30 minutes"
weight = 2
deliverable = "A tested patch, elapsed time, and a short release handoff."
baseline = "A simulated 30-minute reference for the same issue and acceptance checks."
[[downloads]]
label = "Billing export starter (Python)"
path = "downloads/project-issue/billing_export.py"
[[downloads]]
label = "Acceptance checks (Python)"
path = "downloads/project-issue/test_billing_export.py"
+++

## The issue

Support reports that completed zero-dollar invoices are missing from a monthly CSV export. A customer needs a corrected file today. The export should include zero-dollar invoices and negative adjustments. It should continue to omit rows without an amount and preserve the existing headers, order, and quoting.

**Reproduction data:** account A has a paid invoice for 1,250 cents, a promotional invoice for 0 cents, and a credit for −500 cents. Account B has an incomplete invoice with no amount. The export should contain the three complete invoices in their original order.

## Run the exercise

Save both files in the same folder. Read the brief and open the files, then start your own timer before diagnosing the problem. Run:

```sh
python3 -m unittest -v
```

The starter has one failing acceptance check. Stop the timer when you have a passing change and a handoff ready for review. Aim to beat 30 minutes. This reference is part of the simulation and uses the same start, finish, and acceptance conditions.

## What to submit

- A patch that fixes the failing case and preserves the rest of the export contract.
- The passing test output and your elapsed time. Note any setup or tooling differences that affect comparison.
- A handoff with the root cause, rollout check, and what Support should tell the customer.

## How to assess it

Verify the full contract first. Then compare elapsed time against the reference. Look for a focused patch, useful regression evidence, and a practical way to confirm the next export is correct.

{{< worked-example >}}
**Example handoff, 18 minutes in the simulation.** The export used a truthiness test on the amount, so it skipped zero. I changed the filter to exclude only missing amounts. The acceptance suite confirms that zero, negative amounts, quoting, and order behave as expected.

After release, regenerate the affected export and reconcile the row count and cents total against the invoice records. Support can confirm that the corrected file includes completed promotional invoices.
{{< /worked-example >}}
