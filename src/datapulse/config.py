"""Environment-backed application settings."""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
import yaml


class Settings(BaseSettings):
    """Settings can be provided through a local .env file or environment."""

    model_config = SettingsConfigDict(
        env_prefix="DATAPULSE_",
        env_file=".env",
        extra="ignore",
    )

    mongodb_uri: str = "mongodb://localhost:27017"
    mongodb_database: str = "datapulse"
    mongodb_raw_collection: str = "raw_transactions"
    mongodb_clean_collection: str = "clean_transactions"
    mongodb_analytics_collection: str = "analytics"


def load_settings() -> Settings:
    """Load YAML defaults, overridden by environment and .env settings."""
    settings = Settings()
    config_path = Path(__file__).resolve().parents[2] / "config" / "app.yaml"
    with config_path.open(encoding="utf-8") as config_file:
        config = yaml.safe_load(config_file) or {}

    mongodb = config.get("mongodb", {})
    yaml_values = {
        "mongodb_uri": mongodb.get("uri"),
        "mongodb_database": mongodb.get("database"),
        "mongodb_raw_collection": mongodb.get("raw_collection"),
        "mongodb_clean_collection": mongodb.get("clean_collection"),
        "mongodb_analytics_collection": mongodb.get("analytics_collection"),
    }
    defaults = {
        name: value
        for name, value in yaml_values.items()
        if value is not None and name not in settings.model_fields_set
    }
    return settings.model_copy(update=defaults)
