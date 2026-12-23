"""Unit tests for the IBM AML dataset inspection service."""

import csv

import pytest

from app.services.data_loader import REQUIRED_COLUMNS, inspect_dataset


def write_dataset(path, rows):
    """Create a small synthetic dataset without external files."""
    with path.open("w", newline="", encoding="utf-8-sig") as file:
        writer = csv.DictWriter(file, fieldnames=sorted(REQUIRED_COLUMNS))
        writer.writeheader()
        writer.writerows(rows)


def test_dataset_inspection(tmp_path):
    path = tmp_path / "transactions.csv"
    row = dict.fromkeys(REQUIRED_COLUMNS, "test")
    write_dataset(path, [
        {**row, "Is Laundering": "0"},
        {**row, "Is Laundering": "1", "Payment Format": ""},
        {**row, "Is Laundering": "0", "Payment Format": "  "},
    ])

    result = inspect_dataset(path)

    assert result["total_transactions"] == 3
    assert result["normal_transactions"] == 2
    assert result["laundering_transactions"] == 1
    assert result["missing_values"] == {"Payment Format": 2}
    assert result["columns"] == sorted(REQUIRED_COLUMNS)


def test_missing_dataset(tmp_path):
    with pytest.raises(FileNotFoundError):
        inspect_dataset(tmp_path / "missing.csv")


def test_invalid_columns(tmp_path):
    path = tmp_path / "invalid.csv"
    path.write_text("Timestamp\n2026-01-01\n", encoding="utf-8")

    with pytest.raises(ValueError, match="Missing columns"):
        inspect_dataset(path)


def test_empty_file(tmp_path):
    path = tmp_path / "empty.csv"
    path.touch()

    with pytest.raises(ValueError, match="CSV file has no header"):
        inspect_dataset(path)


def test_header_only_dataset(tmp_path):
    path = tmp_path / "header_only.csv"
    write_dataset(path, [])

    result = inspect_dataset(path)

    assert result["total_transactions"] == 0
    assert result["normal_transactions"] == 0
    assert result["laundering_transactions"] == 0
    assert result["missing_values"] == {}
