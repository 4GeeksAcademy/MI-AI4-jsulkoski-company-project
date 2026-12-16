from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

API_DIRECTORY = Path(__file__).resolve().parents[2]
REPOSITORY_DIRECTORY = API_DIRECTORY.parents[1]


class Settings(BaseSettings):
    secret_key: SecretStr
    database_url: SecretStr | None = None
    access_token_expire_minutes: int = 30
    algorithm: str = "HS256"
    database_path: str = "data/auth.json"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001,http://localhost:3002,http://127.0.0.1:3002"
    resend_api_key: SecretStr | None = None
    resend_from_email: str = "onboarding@resend.dev"
    resend_to_email: str = "jsulkoski@gmail.com"
    reset_password_url: str = "http://127.0.0.1:3002/reset-password"

    # Allow local API configuration and the repository-root .env used in the
    # monorepo. Process environment variables still take precedence.
    model_config = SettingsConfigDict(
        env_file=(API_DIRECTORY / ".env", REPOSITORY_DIRECTORY / ".env"),
        env_prefix="",
        extra="ignore",
    )

    @field_validator("access_token_expire_minutes")
    @classmethod
    def validate_token_expiry(cls, value: int) -> int:
        if value <= 0:
            raise ValueError("ACCESS_TOKEN_EXPIRE_MINUTES must be greater than zero")
        return value

    @model_validator(mode="after")
    def validate_secret(self) -> "Settings":
        if len(self.secret_key.get_secret_value()) < 32:
            raise ValueError("SECRET_KEY must contain at least 32 characters")
        if self.algorithm not in {"HS256", "HS384", "HS512"}:
            raise ValueError("ALGORITHM must be one of HS256, HS384, or HS512")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]  # secret_key is supplied via environment
