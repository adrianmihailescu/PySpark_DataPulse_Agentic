"""Local or cluster Spark session factory."""

import os
from pathlib import Path
import sys

from pyspark.sql import SparkSession
import yaml


def create_spark_session(
    app_name: str | None = None,
    master: str | None = None,
) -> SparkSession:
    """Create or reuse a Spark session with the requested application settings."""
    config_path = Path(__file__).resolve().parents[3] / "config" / "spark.yaml"
    with config_path.open(encoding="utf-8") as config_file:
        spark_config = (yaml.safe_load(config_file) or {}).get("spark", {})

    spark_master = master or spark_config.get("master", "local[*]")
    if spark_master.startswith("local"):
        os.environ["PYSPARK_PYTHON"] = sys.executable
    else:
        os.environ.setdefault("PYSPARK_PYTHON", sys.executable)

    session = (
        SparkSession.builder.appName(
            app_name or spark_config.get("app_name", "datapulse-ecommerce-analytics")
        )
        .master(spark_master)
        .config("spark.sql.session.timeZone", "UTC")
        .getOrCreate()
    )
    session.sparkContext.setLogLevel(spark_config.get("log_level", "WARN"))
    return session
