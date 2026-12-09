"""Cleaning and normalization for transaction line records."""

from pyspark.sql import Column, DataFrame
from pyspark.sql import Window
from pyspark.sql import functions as F

REQUIRED_COLUMNS = (
    "transaction_id",
    "order_id",
    "customer_id",
    "product_id",
    "quantity",
    "unit_price",
    "order_ts",
    "region",
)


def normalize_transactions(data: DataFrame) -> DataFrame:
    """Cast input fields to the project contract without dropping bad rows."""
    missing_columns = sorted(set(REQUIRED_COLUMNS) - set(data.columns))
    if missing_columns:
        raise ValueError(f"Missing required transaction columns: {missing_columns}")

    return data.select(
        F.trim(F.col("transaction_id").cast("string")).alias("transaction_id"),
        F.trim(F.col("order_id").cast("string")).alias("order_id"),
        F.trim(F.col("customer_id").cast("string")).alias("customer_id"),
        F.trim(F.col("product_id").cast("string")).alias("product_id"),
        F.col("quantity").try_cast("integer").alias("quantity"),
        F.col("unit_price").try_cast("double").alias("unit_price"),
        F.try_to_timestamp(F.col("order_ts")).alias("order_ts"),
        F.trim(F.col("region").cast("string")).alias("region"),
    )


def valid_transaction_condition() -> Column:
    """Return the contract's row-level validity predicate."""
    return (
        F.col("transaction_id").isNotNull()
        & (F.col("transaction_id") != "")
        & F.col("order_id").isNotNull()
        & (F.col("order_id") != "")
        & F.col("customer_id").isNotNull()
        & (F.col("customer_id") != "")
        & F.col("product_id").isNotNull()
        & (F.col("product_id") != "")
        & F.col("quantity").isNotNull()
        & (F.col("quantity") > 0)
        & F.col("unit_price").isNotNull()
        & (F.col("unit_price") >= 0)
        & F.col("order_ts").isNotNull()
        & F.col("region").isNotNull()
        & (F.col("region") != "")
    )


def clean_transactions(data: DataFrame) -> tuple[DataFrame, DataFrame]:
    """Return accepted records and invalid or duplicate records."""
    normalized = normalize_transactions(data)
    valid = normalized.filter(valid_transaction_condition())
    row_order = [F.col(column).asc_nulls_first() for column in REQUIRED_COLUMNS]
    ranked = valid.withColumn(
        "_duplicate_rank",
        F.row_number().over(Window.partitionBy("transaction_id").orderBy(*row_order)),
    )
    accepted = ranked.filter(F.col("_duplicate_rank") == 1).drop("_duplicate_rank")
    duplicates = ranked.filter(F.col("_duplicate_rank") > 1).drop("_duplicate_rank")
    invalid = normalized.filter(~valid_transaction_condition())
    rejected = invalid.unionByName(duplicates)
    return accepted, rejected
