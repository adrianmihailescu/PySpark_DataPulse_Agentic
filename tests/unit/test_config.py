from datapulse.config import load_settings


def test_environment_overrides_yaml_defaults(monkeypatch):
    monkeypatch.setenv("DATAPULSE_MONGODB_DATABASE", "test-database")

    settings = load_settings()

    assert settings.mongodb_database == "test-database"
    assert settings.mongodb_raw_collection == "raw_transactions"
