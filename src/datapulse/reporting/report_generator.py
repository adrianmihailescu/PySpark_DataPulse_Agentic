"""JSON report generation for a pipeline run."""

import json
from pathlib import Path
from typing import Any

from pyspark.sql import DataFrame

from datapulse.processing.data_quality import quality_counts


def create_report(
    accepted: DataFrame,
    rejected: DataFrame,
    monthly: DataFrame,
    products: DataFrame,
    customers: DataFrame,
) -> dict[str, Any]:
    """Collect aggregate results and data-quality counts into a JSON-ready object."""
    return {
        "data_quality": quality_counts(accepted, rejected),
        "monthly_revenue": [json.loads(row) for row in monthly.toJSON().collect()],
        "top_products": [json.loads(row) for row in products.toJSON().collect()],
        "customers": [json.loads(row) for row in customers.toJSON().collect()],
    }


def write_report(report: dict[str, Any], path: str | Path) -> None:
    """Write a report to disk, creating its parent directory when required."""
    destination = Path(path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    with destination.open("w", encoding="utf-8") as report_file:
        json.dump(report, report_file, indent=2)
        report_file.write("\n")
