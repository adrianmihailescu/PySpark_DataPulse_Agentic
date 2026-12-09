"""Command-line entry point for the sample analytics pipeline."""

import argparse
import logging
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any

from datapulse.analytics.anomaly_detection import detect_revenue_anomalies
from datapulse.config import load_settings
from datapulse.ingestion.csv_loader import load_csv
from datapulse.ingestion.json_loader import load_json
from datapulse.ingestion.mongodb_loader import export_collection_to_jsonl
from datapulse.processing.aggregations import (
    customer_metrics,
    monthly_revenue,
    top_products,
)
from datapulse.processing.cleaning import clean_transactions
from datapulse.processing.data_quality import quality_counts
from datapulse.processing.spark_session import create_spark_session
from datapulse.processing.transformations import add_revenue
from datapulse.reporting.report_generator import create_report, write_report
from datapulse.storage.mongodb_client import create_mongodb_client
from datapulse.storage.repositories import save_analytics, save_dataframe

logger = logging.getLogger(__name__)


def run_pipeline(
    input_path: str | Path,
    output_path: str | Path,
    write_mongodb: bool = False,
) -> dict[str, Any]:
    """Run ingestion, cleaning, analytics, report export, and optional MongoDB writes."""
    settings = load_settings()
    spark = create_spark_session()
    client = None
    try:
        raw = load_csv(spark, input_path)
        accepted, rejected = clean_transactions(raw)
        enriched = add_revenue(accepted)
        monthly = detect_revenue_anomalies(monthly_revenue(enriched))
        products = top_products(enriched)
        customers = customer_metrics(enriched)
        report = create_report(accepted, rejected, monthly, products, customers)
        write_report(report, output_path)
        logger.info("Wrote analytics report to %s", output_path)

        if write_mongodb:
            client = create_mongodb_client(settings.mongodb_uri)
            database = client[settings.mongodb_database]
            save_dataframe(
                database[settings.mongodb_raw_collection], raw, settings.mongodb_uri
            )
            save_dataframe(
                database[settings.mongodb_clean_collection],
                enriched,
                settings.mongodb_uri,
            )
            save_analytics(
                database[settings.mongodb_analytics_collection],
                monthly,
                products,
                customers,
                settings.mongodb_uri,
            )
            logger.info("Stored raw, clean, and analytics data in MongoDB")
        logger.info("Data quality: %s", quality_counts(accepted, rejected))
        return report
    finally:
        if client is not None:
            client.close()
        spark.stop()


def refresh_mongodb_analytics() -> dict[str, Any]:
    """Recompute analytics from raw MongoDB transactions using local Spark."""
    settings = load_settings()
    spark = create_spark_session()
    client = None
    try:
        client = create_mongodb_client(settings.mongodb_uri)
        database = client[settings.mongodb_database]
        with TemporaryDirectory(prefix="datapulse-refresh-") as temporary_directory:
            raw_path = Path(temporary_directory) / "raw-transactions.jsonl"
            source_rows = export_collection_to_jsonl(
                database[settings.mongodb_raw_collection], raw_path
            )
            if source_rows == 0:
                raise ValueError("The raw transactions collection is empty.")

            raw = load_json(spark, raw_path)
            accepted, rejected = clean_transactions(raw)
            enriched = add_revenue(accepted)
            monthly = detect_revenue_anomalies(monthly_revenue(enriched))
            products = top_products(enriched)
            customers = customer_metrics(enriched)
            quality = quality_counts(accepted, rejected)

            save_dataframe(
                database[settings.mongodb_clean_collection],
                enriched,
                settings.mongodb_uri,
            )
            save_analytics(
                database[settings.mongodb_analytics_collection],
                monthly,
                products,
                customers,
                settings.mongodb_uri,
            )

            return {
                "source_rows": source_rows,
                **quality,
                "monthly_points": monthly.count(),
                "products": products.count(),
                "customers": customers.count(),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
    finally:
        if client is not None:
            client.close()
        spark.stop()


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    parser = argparse.ArgumentParser(description="Run the DataPulse analytics pipeline")
    parser.add_argument(
        "--input",
        default="data/samples/transactions.csv",
        help="Path to a headered transaction CSV",
    )
    parser.add_argument(
        "--output",
        default="data/processed/report.json",
        help="Path for the generated JSON report",
    )
    parser.add_argument(
        "--write-mongodb",
        action="store_true",
        help="Replace the configured MongoDB collections with this run's data",
    )
    arguments = parser.parse_args()
    run_pipeline(arguments.input, arguments.output, arguments.write_mongodb)


if __name__ == "__main__":
    main()
