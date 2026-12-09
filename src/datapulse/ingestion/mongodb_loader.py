"""MongoDB input reader using PyMongo and the active Spark session."""

import json
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

from bson.decimal128 import Decimal128
from bson.objectid import ObjectId
from pymongo import MongoClient
from pymongo.collection import Collection
from pyspark.sql import DataFrame, SparkSession


def export_collection_to_jsonl(
    collection: Collection,
    path: str | Path,
    batch_size: int = 1000,
) -> int:
    """Stream a MongoDB collection to newline-delimited JSON without buffering it."""
    if batch_size < 1:
        raise ValueError("batch_size must be greater than zero")

    record_count = 0
    with Path(path).open("w", encoding="utf-8") as output_file:
        cursor = collection.find({}, {"_id": 0}).batch_size(batch_size)
        for document in cursor:
            output_file.write(
                json.dumps(document, default=_json_value, separators=(",", ":"))
            )
            output_file.write("\n")
            record_count += 1
    return record_count


def _json_value(value: Any) -> str:
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, Decimal128):
        return str(value.to_decimal())
    if isinstance(value, (Decimal, ObjectId)):
        return str(value)
    raise TypeError(f"Unsupported MongoDB value for JSON export: {type(value).__name__}")


def load_collection(
    spark: SparkSession,
    uri: str,
    database: str,
    collection: str,
) -> DataFrame:
    """Read a MongoDB collection into Spark, converting ObjectIds to strings."""
    with MongoClient(uri) as client:
        documents = list(client[database][collection].find())

    for document in documents:
        if "_id" in document:
            document["_id"] = str(document["_id"])

    return spark.createDataFrame(documents)
