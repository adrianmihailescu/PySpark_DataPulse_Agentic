"""Rule-based detection of unusual changes in monthly revenue."""

from pyspark.sql import DataFrame, Window
from pyspark.sql import functions as F


def detect_revenue_anomalies(
    monthly: DataFrame,
    change_threshold: float = 0.5,
) -> DataFrame:
    """Flag month-over-month revenue changes above the absolute threshold."""
    if change_threshold <= 0:
        raise ValueError("change_threshold must be greater than zero")

    window = Window.orderBy("month")
    with_previous = monthly.withColumn(
        "previous_revenue", F.lag("revenue").over(window)
    )
    with_change = with_previous.withColumn(
        "change_ratio",
        F.when(
            F.col("previous_revenue").isNotNull()
            & (F.col("previous_revenue") != 0),
            (F.col("revenue") - F.col("previous_revenue"))
            / F.col("previous_revenue"),
        ),
    )
    return (
        with_change.withColumn(
            "is_anomaly",
            F.coalesce(F.abs(F.col("change_ratio")) > change_threshold, F.lit(False)),
        )
        .withColumn(
            "anomaly_direction",
            F.when(F.col("change_ratio") > change_threshold, "increase")
            .when(F.col("change_ratio") < -change_threshold, "decrease"),
        )
        .orderBy("month")
    )
