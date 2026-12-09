"""JSON input reader."""

from pathlib import Path

from pyspark.sql import DataFrame, SparkSession


def load_json(spark: SparkSession, path: str | Path) -> DataFrame:
    """Load newline-delimited JSON records."""
    return spark.read.option("multiLine", False).json(str(path))
