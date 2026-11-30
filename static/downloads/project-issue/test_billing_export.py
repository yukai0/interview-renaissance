import csv
import io
import unittest

from billing_export import export_invoices


def decode(invoices):
    reader = csv.DictReader(io.StringIO(export_invoices(invoices)))
    return reader.fieldnames, list(reader)


class BillingExportTests(unittest.TestCase):
    def test_includes_zero_amount(self):
        _, rows = decode([
            {"invoice_id": "promo", "account": "A", "total_cents": 0},
        ])
        self.assertEqual(rows, [
            {"invoice_id": "promo", "account": "A", "total_cents": "0"},
        ])

    def test_preserves_header_order_credits_and_quoting(self):
        fields, rows = decode([
            {"invoice_id": "paid", "account": "A, Inc.", "total_cents": 1250},
            {"invoice_id": "credit", "account": "A, Inc.", "total_cents": -500},
        ])
        self.assertEqual(fields, ["invoice_id", "account", "total_cents"])
        self.assertEqual(rows, [
            {"invoice_id": "paid", "account": "A, Inc.", "total_cents": "1250"},
            {"invoice_id": "credit", "account": "A, Inc.", "total_cents": "-500"},
        ])

    def test_skips_missing_amount_and_none(self):
        _, rows = decode([
            {"invoice_id": "missing", "account": "B"},
            {"invoice_id": "pending", "account": "B", "total_cents": None},
        ])
        self.assertEqual(rows, [])


if __name__ == "__main__":
    unittest.main()
