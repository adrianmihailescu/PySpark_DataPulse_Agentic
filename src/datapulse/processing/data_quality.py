"""Small data quality summaries for pipeline outputs."""

from pyspark.sql import DataFrame


def quality_counts(accepted: DataFrame, rejected: DataFrame) -> dict[str, int]:
    """Count accepted and rejected rows for the run report."""
    return {
        "accepted_rows": accepted.count(),
        "rejected_rows": rejected.count(),
    }
