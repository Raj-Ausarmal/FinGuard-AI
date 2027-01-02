from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "FinGuard AI"
    api_v1_prefix: str = "/api/v1"
    app_env: str = "development"
    log_level: str = "INFO"
    aml_model_path: str | None = None
    aml_replay_csv: str | None = None

    model_config = SettingsConfigDict(env_file="../.env", extra="ignore")


settings = Settings()
