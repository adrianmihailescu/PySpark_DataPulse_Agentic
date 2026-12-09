from datapulse.processing.aggregations import customer_metrics, monthly_revenue, top_products
from datapulse.processing.transformations import add_revenue


def test_aggregations_calculate_month_product_and_customer_metrics(spark):
    rows = [
        ("t-1", "o-1", "c-1", "p-1", 2, 10.0, "2025-01-01T10:00:00", "North"),
        ("t-2", "o-2", "c-1", "p-1", 1, 10.0, "2025-01-02T10:00:00", "North"),
        ("t-3", "o-3", "c-2", "p-2", 1, 5.0, "2025-02-01T10:00:00", "West"),
    ]
    columns = [
        "transaction_id",
        "order_id",
        "customer_id",
        "product_id",
        "quantity",
        "unit_price",
        "order_ts",
        "region",
    ]
    data = add_revenue(spark.createDataFrame(rows, columns))

    assert [row.revenue for row in monthly_revenue(data).collect()] == [30.0, 5.0]
    assert top_products(data).first().product_id == "p-1"
    customer = customer_metrics(data).first()
    assert customer.customer_id == "c-1"
    assert customer.orders == 2
    assert customer.average_order_value == 15.0
