"""FastAPI entry point."""

from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI

from datapulse.api.routes.analytics import router as analytics_router
from datapulse.config import load_settings
from datapulse.storage.mongodb_client import create_mongodb_client

settings = load_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    client = create_mongodb_client(settings.mongodb_uri)
    app.state.mongodb_client = client
    app.state.mongodb_collection = client[settings.mongodb_database][
        settings.mongodb_analytics_collection
    ]
    app.state.mongodb_raw_collection = client[settings.mongodb_database][
        settings.mongodb_raw_collection
    ]
    yield
    client.close()


app = FastAPI(title="DataPulse Analytics API", lifespan=lifespan)
app.include_router(analytics_router)


@app.get("/health")
def health() -> dict[str, Any]:
    """Return process health without requiring a MongoDB round trip."""
    return {"status": "ok"}
