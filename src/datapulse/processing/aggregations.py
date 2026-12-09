"""Business aggregations used by reports and API consumers."""

from pyspark.sql import DataFrame
from pyspark.sql import functions as F


def monthly_revenue(data: DataFrame) -> DataFrame:
    """Aggregate gross sales by calendar month."""
    return (
        data.groupBy("month")
        .agg(F.round(F.sum("revenue"), 2).alias("revenue"))
        .orderBy("month")
    )


def top_products(data: DataFrame, limit: int = 10) -> DataFrame:
    """Rank products by units sold and then revenue."""
    if limit < 1:
        raise ValueError("limit must be greater than zero")
    return (
        data.groupBy("product_id")
        .agg(
            F.sum("quantity").alias("units_sold"),
            F.round(F.sum("revenue"), 2).alias("revenue"),
        )
        .orderBy(F.desc("units_sold"), F.desc("revenue"), "product_id")
        .limit(limit)
    )


def customer_metrics(data: DataFrame) -> DataFrame:
    """Calculate customer spend, line count, distinct orders, and average order value."""
    customer_revenue = data.groupBy("customer_id").agg(
        F.round(F.sum("revenue"), 2).alias("revenue"),
        F.countDistinct("order_id").alias("orders"),
        F.count("*").alias("transaction_lines"),
    )
    return (
        customer_revenue.withColumn(
            "average_order_value",
            F.round(F.col("revenue") / F.col("orders"), 2),
        )
        .orderBy(F.desc("revenue"), "customer_id")
    )
