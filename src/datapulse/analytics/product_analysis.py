"""Product metrics."""

from pyspark.sql import DataFrame

from datapulse.processing.aggregations import top_products

__all__ = ["top_products"]
