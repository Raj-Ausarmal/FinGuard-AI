"""Load and inspect the IBM AML transaction dataset."""

import csv
from collections import Counter
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[3]

DEFAULT_DATASET_PATH = (
    PROJECT_ROOT / "data" / "raw" / "ibm_aml" / "LI-Small_Trans.csv"
)

REQUIRED_COLUMNS = {
    "Timestamp",
    "From Bank",
    "Account",
    "To Bank",
    "Amount Received",
    "Receiving Currency",
    "Amount Paid",
    "Payment Currency",
    "Payment Format",
    "Is Laundering",
}


def inspect_dataset(file_path: Path = DEFAULT_DATASET_PATH) -> dict:
    file_path = Path(file_path)

    if not file_path.exists():
        raise FileNotFoundError(f"Dataset not found: {file_path}")

    total_transactions = 0
    missing_values = Counter()
    laundering_counts = Counter()

    with file_path.open("r", encoding="utf-8-sig", newline="") as csv_file:
        reader = csv.DictReader(csv_file)

        if reader.fieldnames is None:
            raise ValueError("CSV file has no header.")

        available_columns = set(reader.fieldnames)
        missing_columns = REQUIRED_COLUMNS - available_columns

        if missing_columns:
            raise ValueError(f"Missing columns: {sorted(missing_columns)}")

        for row in reader:
            total_transactions += 1

            for column in reader.fieldnames:
                if not (row.get(column) or "").strip():
                    missing_values[column] += 1

            laundering_counts[(row.get("Is Laundering") or "").strip()] += 1

    return {
        "total_transactions": total_transactions,
        "normal_transactions": laundering_counts["0"],
        "laundering_transactions": laundering_counts["1"],
        "missing_values": dict(missing_values),
        "columns": sorted(available_columns),
    }


if __name__ == "__main__":
    result = inspect_dataset()
    print("\nIBM AML DATASET SUMMARY")
    print("=" * 35)

    for key, value in result.items():
        print(f"{key}: {value}")
