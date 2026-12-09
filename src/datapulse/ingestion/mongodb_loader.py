"""MongoDB input reader using PyMongo and the active Spark session."""

from pymongo import MongoClient
from pyspark.sql import DataFrame, SparkSession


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
