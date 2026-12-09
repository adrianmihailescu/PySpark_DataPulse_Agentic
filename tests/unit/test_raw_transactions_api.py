import re
from types import SimpleNamespace

from datapulse.api.routes.analytics import get_raw_transactions


class FakeCursor:
    def __init__(self, documents):
        self.documents = documents

    def sort(self, fields):
        for field, direction in reversed(fields):
            self.documents.sort(
                key=lambda item: item.get(field),
                reverse=direction == -1,
            )
        return self

    def skip(self, count):
        self.documents = self.documents[count:]
        return self

    def limit(self, count):
        self.documents = self.documents[:count]
        return self

    def __iter__(self):
        return iter(self.documents)


class FakeCollection:
    def __init__(self, documents):
        self.documents = documents

    def count_documents(self, query):
        return len([document for document in self.documents if self.matches(document, query)])

    def find(self, query, projection):
        assert projection == {"_id": 0}
        matches = [document for document in self.documents if self.matches(document, query)]
        return FakeCursor(matches)

    @staticmethod
    def matches(document, query):
        if not query:
            return True
        return any(
            (
                isinstance(criteria, dict)
                and "$regex" in criteria
                and isinstance(document.get(field), str)
                and re.search(criteria["$regex"], document[field], re.IGNORECASE)
            )
            or document.get(field) == criteria
            for condition in query["$or"]
            for field, criteria in condition.items()
        )


def create_request(documents=None):
    default_documents = [
        {"transaction_id": "t-1", "quantity": 1},
        {"transaction_id": "t-2", "quantity": 2},
        {"transaction_id": "t-3", "quantity": 3},
    ]
    collection = FakeCollection(
        documents if documents is not None else default_documents
    )
    app = SimpleNamespace(
        state=SimpleNamespace(mongodb_raw_collection=collection)
    )
    return SimpleNamespace(app=app)


def test_raw_transactions_are_paged_and_exclude_mongodb_ids():
    response = get_raw_transactions(
        create_request(),
        limit=1,
        skip=1,
        search="",
        sort_by="transaction_id",
        sort_direction="asc",
    )

    assert response == {
        "items": [{"transaction_id": "t-2", "quantity": 2}],
        "total": 3,
        "source_total": 3,
        "limit": 1,
        "skip": 1,
    }


def test_raw_transactions_filter_and_sort_across_the_source_collection():
    request = create_request(
        [
            {"transaction_id": "t-1", "quantity": 1, "region": "North"},
            {"transaction_id": "t-2", "quantity": 2, "region": "South"},
            {"transaction_id": "t-3", "quantity": 3, "region": "North"},
        ]
    )

    response = get_raw_transactions(
        request,
        limit=10,
        skip=0,
        search="north",
        sort_by="quantity",
        sort_direction="desc",
    )

    assert response == {
        "items": [
            {"transaction_id": "t-3", "quantity": 3, "region": "North"},
            {"transaction_id": "t-1", "quantity": 1, "region": "North"},
        ],
        "total": 2,
        "source_total": 3,
        "limit": 10,
        "skip": 0,
    }


def test_raw_transactions_search_matches_numeric_fields():
    response = get_raw_transactions(
        create_request(),
        limit=25,
        skip=0,
        search="2",
        sort_by="transaction_id",
        sort_direction="asc",
    )

    assert response["items"] == [{"transaction_id": "t-2", "quantity": 2}]
    assert response["total"] == 1
    assert response["source_total"] == 3
