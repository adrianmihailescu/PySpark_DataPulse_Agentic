"""Persistence helpers for transaction and analytics collections."""

from functools import partial

from pymongo import MongoClient
from pymongo.collection import Collection
from pyspark.sql import DataFrame
from pyspark.sql import functions as F


def _insert_partition(
    rows,
    uri: str,
    database_name: str,
    collection_name: str,
) -> None:
    """Write one Spark partition to MongoDB in bounded batches."""
    client = MongoClient(uri)
    try:
        collection = client[database_name][collection_name]
        batch = []
        for row in rows:
            batch.append(row.asDict(recursive=True))
            if len(batch) == 1000:
                collection.insert_many(batch, ordered=False)
                batch.clear()
        if batch:
            collection.insert_many(batch, ordered=False)
    finally:
        client.close()


def _write_dataframe(collection: Collection, data: DataFrame, uri: str) -> None:
    data.foreachPartition(
        partial(
            _insert_partition,
            uri=uri,
            database_name=collection.database.name,
            collection_name=collection.name,
        )
    )


def save_dataframe(collection: Collection, data: DataFrame, uri: str) -> None:
    """Replace a MongoDB collection with a Spark DataFrame snapshot."""
    collection.delete_many({})
    _write_dataframe(collection, data, uri)


def save_analytics(
    collection: Collection,
    monthly: DataFrame,
    products: DataFrame,
    customers: DataFrame,
    uri: str,
) -> None:
    """Replace analytics with Spark-written documents tagged by report section."""
    collection.delete_many({})
    for section, data in (
        ("monthly_revenue", monthly),
        ("top_products", products),
        ("customers", customers),
    ):
        _write_dataframe(collection, data.withColumn("section", F.lit(section)), uri)
