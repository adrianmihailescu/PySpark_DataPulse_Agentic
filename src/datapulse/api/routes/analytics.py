"""MongoDB-backed analytics endpoints."""

from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request

from datapulse.main import refresh_mongodb_analytics

router = APIRouter(prefix="/analytics", tags=["analytics"])


def _documents(request: Request, section: str) -> list[dict]:
    collection = request.app.state.mongodb_collection
    return [
        {key: value for key, value in document.items() if key != "_id"}
        for document in collection.find({"section": section})
    ]


@router.get("/monthly-revenue")
def get_monthly_revenue(request: Request) -> list[dict]:
    """Return stored monthly revenue aggregates."""
    return _documents(request, "monthly_revenue")


@router.get("/top-products")
def get_top_products(request: Request) -> list[dict]:
    """Return stored product aggregates."""
    return _documents(request, "top_products")


@router.get("/customers")
def get_customer_metrics(request: Request) -> list[dict]:
    """Return stored customer aggregates."""
    return _documents(request, "customers")


@router.post("/refresh")
def refresh_analytics() -> dict[str, Any]:
    """Recompute clean transactions and analytics from MongoDB raw data."""
    try:
        return refresh_mongodb_analytics()
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/raw-transactions")
def get_raw_transactions(
    request: Request,
    limit: int = Query(default=25, ge=1, le=100),
    skip: int = Query(default=0, ge=0),
) -> dict[str, Any]:
    """Return one bounded page of raw transaction line records."""
    collection = request.app.state.mongodb_raw_collection
    total = collection.count_documents({})
    items = list(
        collection.find({}, {"_id": 0})
        .sort("transaction_id", 1)
        .skip(skip)
        .limit(limit)
    )
    return {"items": items, "total": total, "limit": limit, "skip": skip}
