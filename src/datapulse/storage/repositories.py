"""Persistence helpers for transaction and analytics collections."""

import json
from typing import Any

from pymongo.collection import Collection
from pyspark.sql import DataFrame


def replace_collection(collection: Collection, records: list[dict[str, Any]]) -> None:
    """Replace a collection's contents with the supplied run snapshot."""
    collection.delete_many({})
    if records:
        collection.insert_many(records)


def dataframe_records(data: DataFrame) -> list[dict[str, Any]]:
    """Convert Spark rows to ordinary Python values through Spark's JSON encoder."""
    return [json.loads(row) for row in data.toJSON().collect()]


def save_dataframe(collection: Collection, data: DataFrame) -> None:
    """Replace a MongoDB collection with a Spark DataFrame snapshot."""
    replace_collection(collection, dataframe_records(data))


def save_analytics(
    collection: Collection,
    monthly: DataFrame,
    products: DataFrame,
    customers: DataFrame,
) -> None:
    """Store report sections as typed MongoDB documents."""
    records: list[dict[str, Any]] = []
    for section, data in (
        ("monthly_revenue", monthly),
        ("top_products", products),
        ("customers", customers),
    ):
        records.extend(
            {"section": section, **record} for record in dataframe_records(data)
        )
    replace_collection(collection, records)
