"""MongoDB connection helper."""

from pymongo import MongoClient


def create_mongodb_client(uri: str) -> MongoClient:
    """Create a client; callers own and must close its lifecycle."""
    return MongoClient(uri)
