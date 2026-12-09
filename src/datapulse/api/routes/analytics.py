"""MongoDB-backed analytics endpoints."""

from fastapi import APIRouter, Request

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
