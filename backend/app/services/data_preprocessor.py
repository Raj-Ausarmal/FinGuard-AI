"""IBM AML dataset preprocessing service."""

import argparse
import csv
import json
import math
from collections import Counter
from datetime import datetime
from pathlib import Path

REQUIRED_COLUMNS = {
    "Timestamp",
    "From Bank",
    "Account",
    "To Bank",
    "Account.1",
    "Amount Received",
    "Receiving Currency",
    "Amount Paid",
    "Payment Currency",
    "Payment Format",
    "Is Laundering",
}


def _normalize_header(header):
    names = [name.strip() for name in header]

    if names.count("Account") == 2 and "Account.1" not in names:
        second = names.index("Account", names.index("Account") + 1)
        names[second] = "Account.1"

    missing = REQUIRED_COLUMNS - set(names)

    if missing:
        raise ValueError(f"Missing columns: {sorted(missing)}")

    if len(names) != len(set(names)):
        raise ValueError("Unexpected duplicate CSV columns")

    return names


def _amount(value):
    try:
        amount = float(value)
    except ValueError as exc:
        raise ValueError("invalid_amount") from exc

    if not math.isfinite(amount) or amount < 0:
        raise ValueError("invalid_amount")

    return amount


def _timestamp(value):
    for pattern in (
        "%Y/%m/%d %H:%M",
        "%Y/%m/%d %H:%M:%S",
        "%Y-%m-%d %H:%M",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%dT%H:%M:%S",
    ):
        try:
            return datetime.strptime(value, pattern)
        except ValueError:
            continue

    raise ValueError("invalid_timestamp")


def _prepare_row(row):
    if any(not row[column] for column in REQUIRED_COLUMNS):
        raise ValueError("missing_value")

    if row["Is Laundering"] not in {"0", "1"}:
        raise ValueError("invalid_label")

    return {"features": extract_features(row), "label": int(row["Is Laundering"])}


def extract_features(row):
    """Encode a transaction identically for training and inference."""
    timestamp = _timestamp(row["Timestamp"])
    paid = _amount(row["Amount Paid"])
    received = _amount(row["Amount Received"])

    payment_currency = row["Payment Currency"].casefold()
    receiving_currency = row["Receiving Currency"].casefold()
    payment_format = row["Payment Format"].casefold()

    same_bank = row["From Bank"] == row["To Bank"]

    features = {
        "amount_paid": paid,
        "amount_received": received,
        "hour": timestamp.hour,
        "day_of_week": timestamp.weekday(),
        "is_weekend": int(timestamp.weekday() >= 5),
        "same_bank": int(same_bank),
        "same_account": int(
            same_bank and row["Account"] == row["Account.1"]
        ),
        "same_currency": int(
            payment_currency == receiving_currency
        ),
        f"payment_currency={payment_currency}": 1,
        f"receiving_currency={receiving_currency}": 1,
        f"payment_format={payment_format}": 1,
    }

    return features


def preprocess_dataset(input_path, output_path):
    input_path = Path(input_path)
    output_path = Path(output_path)

    counts = Counter()
    labels = Counter()
    total = written = 0

    with input_path.open(
        encoding="utf-8-sig", newline=""
    ) as source:

        reader = csv.reader(source, strict=True)
        header = next(reader, None)

        if not header:
            raise ValueError("CSV file has no header")

        columns = _normalize_header(header)

        target = output_path.open(
            "x", encoding="utf-8", newline="\n"
        )

        try:
            with target:
                for values in reader:
                    total += 1

                    if len(values) != len(columns):
                        counts["invalid_row_width"] += 1
                        continue

                    row = dict(
                        zip(columns, (v.strip() for v in values))
                    )

                    try:
                        record = _prepare_row(row)
                    except ValueError as exc:
                        counts[str(exc)] += 1
                        continue

                    target.write(
                        json.dumps(record, allow_nan=False) + "\n"
                    )

                    labels[record["label"]] += 1
                    written += 1

        except (OSError, csv.Error, UnicodeError):
            output_path.unlink(missing_ok=True)
            raise

    return {
        "total_transactions": total,
        "valid_transactions": written,
        "rejected_transactions": total - written,
        "rejection_reasons": dict(counts),
        "normal_transactions": labels[0],
        "laundering_transactions": labels[1],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input_path", type=Path)
    parser.add_argument("output_path", type=Path)
    args = parser.parse_args()

    result = preprocess_dataset(
        args.input_path, args.output_path
    )

    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
