import pytest

from datapulse.processing.cleaning import clean_transactions


def test_clean_transactions_keeps_one_duplicate_and_rejects_bad_rows(spark):
    rows = [
        ("t-1", "o-1", "c-1", "p-1", "2", "10.5", "2025-01-01T10:00:00", "North"),
        ("t-1", "o-1", "c-1", "p-1", "2", "10.5", "2025-01-01T10:00:00", "North"),
        ("t-2", "o-2", "c-2", "p-2", "0", "4", "2025-01-02T10:00:00", "West"),
        ("t-3", "o-3", "c-3", "p-3", "1", "4", "not-a-date", "West"),
        ("t-4", "o-4", "c-4", "p-4", "not-an-int", "4", "2025-01-04T10:00:00", "West"),
        ("t-5", "o-5", "c-5", "p-5", "1", "not-a-price", "2025-01-05T10:00:00", "West"),
    ]
    columns = [
        "transaction_id",
        "order_id",
        "customer_id",
        "product_id",
        "quantity",
        "unit_price",
        "order_ts",
        "region",
    ]
    accepted, rejected = clean_transactions(spark.createDataFrame(rows, columns))

    assert accepted.count() == 1
    assert rejected.count() == 5


def test_clean_transactions_reports_missing_columns(spark):
    source = spark.createDataFrame([("t-1",)], ["transaction_id"])

    with pytest.raises(ValueError, match="Missing required transaction columns"):
        clean_transactions(source)
