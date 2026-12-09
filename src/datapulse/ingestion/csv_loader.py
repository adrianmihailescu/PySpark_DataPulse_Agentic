"""CSV input reader."""

from pathlib import Path

from pyspark.sql import DataFrame, SparkSession


def load_csv(spark: SparkSession, path: str | Path) -> DataFrame:
    """Load a headered CSV file while preserving source values as strings."""
    return (
        spark.read.option("header", True)
        .option("inferSchema", False)
        .option("mode", "PERMISSIVE")
        .csv(str(path))
    )
