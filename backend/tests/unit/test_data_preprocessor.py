"""Unit tests for IBM AML preprocessing."""

import csv
import json
import tempfile
import unittest
from pathlib import Path

from app.services.data_preprocessor import preprocess_dataset


HEADER = [
    "Timestamp", "From Bank", "Account",
    "To Bank", "Account", "Amount Received",
    "Receiving Currency", "Amount Paid",
    "Payment Currency", "Payment Format",
    "Is Laundering",
]

ROW = [
    "2022/09/03 14:30", "1", "A100", "1", "A200",
    "100.00", "US Dollar", "100.00",
    "US Dollar", "ACH", "0",
]


def write_csv(path, rows, header=HEADER):
    with path.open(
        "w", encoding="utf-8-sig", newline=""
    ) as file:
        writer = csv.writer(file)
        writer.writerow(header)
        writer.writerows(rows)


class PreprocessorTests(unittest.TestCase):

    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)

        self.source = Path(directory.name) / "source.csv"
        self.target = Path(directory.name) / "features.jsonl"

    def test_valid_transaction_and_label_separation(self):
        labeled_row = ROW.copy()
        labeled_row[-1] = "1"

        write_csv(self.source, [ROW, labeled_row])

        report = preprocess_dataset(self.source, self.target)

        records = [
            json.loads(line)
            for line in self.target.read_text().splitlines()
        ]

        self.assertEqual(report["valid_transactions"], 2)
        self.assertEqual(report["normal_transactions"], 1)
        self.assertEqual(report["laundering_transactions"], 1)

        self.assertEqual(
            records[0]["features"],
            records[1]["features"],
        )

        self.assertEqual(records[0]["label"], 0)
        self.assertEqual(records[1]["label"], 1)

        features = records[0]["features"]

        self.assertEqual(features["hour"], 14)
        self.assertEqual(features["is_weekend"], 1)
        self.assertEqual(features["same_bank"], 1)
        self.assertEqual(features["same_account"], 0)
        self.assertEqual(features["same_currency"], 1)
        self.assertEqual(features["payment_format=ach"], 1)

        self.assertNotIn("Is Laundering", features)
        self.assertNotIn("Account", features)

    def test_invalid_transactions(self):
        cases = [
            (9, " ", "missing_value"),
            (10, "2", "invalid_label"),
            (0, "invalid", "invalid_timestamp"),
            (7, "-10", "invalid_amount"),
            (7, "NaN", "invalid_amount"),
            (5, "Infinity", "invalid_amount"),
        ]

        for index, value, reason in cases:
            with self.subTest(index=index, value=value):
                self.target.unlink(missing_ok=True)

                invalid = ROW.copy()
                invalid[index] = value

                write_csv(self.source, [ROW, invalid])

                report = preprocess_dataset(
                    self.source, self.target
                )

                self.assertEqual(report["total_transactions"], 2)
                self.assertEqual(report["valid_transactions"], 1)
                self.assertEqual(report["rejected_transactions"], 1)
                self.assertEqual(
                    report["rejection_reasons"], {reason: 1}
                )

    def test_incorrect_row_width(self):
        write_csv(self.source, [ROW[:-1]])

        report = preprocess_dataset(self.source, self.target)

        self.assertEqual(
            report["rejection_reasons"],
            {"invalid_row_width": 1},
        )

        self.assertEqual(self.target.read_text(), "")

    def test_missing_required_columns(self):
        write_csv(self.source, [], header=["Timestamp"])

        with self.assertRaisesRegex(ValueError, "Missing columns"):
            preprocess_dataset(self.source, self.target)

        self.assertFalse(self.target.exists())

    def test_renamed_second_account_column(self):
        header = HEADER.copy()
        header[4] = "Account.1"

        row = ROW.copy()
        row[4] = row[2]

        write_csv(self.source, [row], header)

        preprocess_dataset(self.source, self.target)

        result = json.loads(self.target.read_text())

        self.assertEqual(result["features"]["same_account"], 1)

    def test_existing_output_is_preserved(self):
        write_csv(self.source, [ROW])
        self.target.write_text("existing output")

        with self.assertRaises(FileExistsError):
            preprocess_dataset(self.source, self.target)

        self.assertEqual(
            self.target.read_text(), "existing output"
        )


if __name__ == "__main__":
    unittest.main()