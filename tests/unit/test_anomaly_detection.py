import pytest

from datapulse.analytics.anomaly_detection import detect_revenue_anomalies


def test_anomaly_detection_flags_large_monthly_change(spark):
    monthly = spark.createDataFrame(
        [("2025-01", 100.0), ("2025-02", 180.0), ("2025-03", 150.0)],
        ["month", "revenue"],
    )

    results = detect_revenue_anomalies(monthly, change_threshold=0.5).collect()

    assert [row.is_anomaly for row in results] == [False, True, False]
    assert results[1].anomaly_direction == "increase"


def test_anomaly_detection_requires_positive_threshold(spark):
    monthly = spark.createDataFrame([], "month string, revenue double")

    with pytest.raises(ValueError, match="greater than zero"):
        detect_revenue_anomalies(monthly, change_threshold=0)
