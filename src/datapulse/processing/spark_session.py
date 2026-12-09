"""Local or cluster Spark session factory."""

from pathlib import Path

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

    session = (
        SparkSession.builder.appName(
            app_name or spark_config.get("app_name", "datapulse-ecommerce-analytics")
        )
        .master(master or spark_config.get("master", "local[*]"))
        .config("spark.sql.session.timeZone", "UTC")
        .getOrCreate()
    )
    session.sparkContext.setLogLevel(spark_config.get("log_level", "WARN"))
    return session
