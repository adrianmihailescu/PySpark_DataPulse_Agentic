"""Sales metrics."""

from pyspark.sql import DataFrame

from datapulse.processing.aggregations import monthly_revenue

__all__ = ["monthly_revenue"]
