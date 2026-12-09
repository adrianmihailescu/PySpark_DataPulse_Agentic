import pytest
from fastapi import HTTPException

from datapulse.api.routes import analytics


def test_refresh_endpoint_returns_pipeline_summary(monkeypatch):
    summary = {"source_rows": 60, "accepted_rows": 60, "rejected_rows": 0}
    monkeypatch.setattr(analytics, "refresh_mongodb_analytics", lambda: summary)

    assert analytics.refresh_analytics() == summary


def test_refresh_endpoint_reports_empty_raw_collection(monkeypatch):
    def fail_refresh():
        raise ValueError("The raw transactions collection is empty.")

    monkeypatch.setattr(analytics, "refresh_mongodb_analytics", fail_refresh)

    with pytest.raises(HTTPException) as error:
        analytics.refresh_analytics()

    assert error.value.status_code == 422
    assert error.value.detail == "The raw transactions collection is empty."
