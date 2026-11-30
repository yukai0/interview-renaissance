"""Serialize completed invoices for the billing CSV export."""

import csv
import io

FIELDS = ("invoice_id", "account", "total_cents")


def export_invoices(invoices):
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=FIELDS)
    writer.writeheader()
    for invoice in invoices:
        if invoice.get("total_cents"):
            writer.writerow({field: invoice.get(field) for field in FIELDS})
    return output.getvalue()
