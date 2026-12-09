"""MongoDB-backed analytics endpoints."""

import math
import re
from typing import Any, Literal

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
    search: str = Query(default="", max_length=100),
    sort_by: Literal[
        "transaction_id",
        "order_id",
        "customer_id",
        "product_id",
        "quantity",
        "unit_price",
        "order_ts",
        "region",
    ] = Query(default="transaction_id"),
    sort_direction: Literal["asc", "desc"] = Query(default="asc"),
) -> dict[str, Any]:
    """Return one filtered and sorted page of raw transaction line records."""
    collection = request.app.state.mongodb_raw_collection
    search_term = search.strip()
    query: dict[str, Any] = {}
    if search_term:
        pattern = re.escape(search_term)
        search_fields = (
            "transaction_id",
            "order_id",
            "customer_id",
            "product_id",
            "quantity",
            "unit_price",
            "order_ts",
            "region",
        )
        matching_values: list[dict[str, Any]] = [
            {field: {"$regex": pattern, "$options": "i"}} for field in search_fields
        ]
        try:
            numeric_value = float(search_term)
        except ValueError:
            pass
        else:
            if math.isfinite(numeric_value):
                matching_values.extend(
                    ({"quantity": numeric_value}, {"unit_price": numeric_value})
                )
        query = {"$or": matching_values}

    total = collection.count_documents(query)
    source_total = total if not search_term else collection.count_documents({})
    sort_order = 1 if sort_direction == "asc" else -1
    sort_fields = [(sort_by, sort_order)]
    if sort_by != "transaction_id":
        sort_fields.append(("transaction_id", 1))
    items = list(
        collection.find(query, {"_id": 0})
        .sort(sort_fields)
        .skip(skip)
        .limit(limit)
    )
    return {
        "items": items,
        "total": total,
        "source_total": source_total,
        "limit": limit,
        "skip": skip,
    }
