from types import SimpleNamespace

from datapulse.api.routes.analytics import get_raw_transactions


class FakeCursor:
    def __init__(self, documents):
        self.documents = documents

    def sort(self, field, direction):
        assert field == "transaction_id"
        assert direction == 1
        self.documents = sorted(self.documents, key=lambda item: item[field])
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
        assert query == {}
        return len(self.documents)

    def find(self, query, projection):
        assert query == {}
        assert projection == {"_id": 0}
        return FakeCursor(self.documents.copy())


def create_request():
    collection = FakeCollection(
        [
            {"transaction_id": "t-1", "quantity": 1},
            {"transaction_id": "t-2", "quantity": 2},
            {"transaction_id": "t-3", "quantity": 3},
        ]
    )
    app = SimpleNamespace(
        state=SimpleNamespace(mongodb_raw_collection=collection)
    )
    return SimpleNamespace(app=app)


def test_raw_transactions_are_paged_and_exclude_mongodb_ids():
    response = get_raw_transactions(create_request(), limit=1, skip=1)

    assert response == {
        "items": [{"transaction_id": "t-2", "quantity": 2}],
        "total": 3,
        "limit": 1,
        "skip": 1,
    }
