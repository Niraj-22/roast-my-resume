from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    tts_model: str = "canopylabs/orpheus-v1-english"
    tts_voice: str = "troy"
    database_url: str = ""
    ip_hash_secret: str = ""
    # Believe x-real-ip and x-forwarded-proto. Only safe behind a proxy that overwrites them, as
    # Vercel does: anywhere else a visitor could invent them and dodge the rate limit.
    trust_proxy: bool = False
    # Optional. Normally the address a visitor is using is enough. Set this, with no trailing slash,
    # only if link previews show the wrong address.
    public_base_url: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
