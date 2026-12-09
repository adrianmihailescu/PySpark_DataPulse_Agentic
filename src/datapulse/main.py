"""Command-line entry point for the sample analytics pipeline."""

import argparse
import logging
from pathlib import Path
from typing import Any

from datapulse.analytics.anomaly_detection import detect_revenue_anomalies
from datapulse.config import load_settings
from datapulse.ingestion.csv_loader import load_csv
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
            save_dataframe(database[settings.mongodb_raw_collection], raw)
            save_dataframe(database[settings.mongodb_clean_collection], enriched)
            save_analytics(
                database[settings.mongodb_analytics_collection],
                monthly,
                products,
                customers,
            )
            logger.info("Stored raw, clean, and analytics data in MongoDB")
        logger.info("Data quality: %s", quality_counts(accepted, rejected))
        return report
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
