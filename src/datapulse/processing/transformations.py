"""Reusable transaction-level PySpark transformations."""

from pyspark.sql import DataFrame
from pyspark.sql import functions as F


def add_revenue(data: DataFrame) -> DataFrame:
    """Add line revenue and a calendar month key."""
    return data.withColumn(
        "revenue", F.round(F.col("quantity") * F.col("unit_price"), 2)
    ).withColumn("month", F.date_format("order_ts", "yyyy-MM"))
