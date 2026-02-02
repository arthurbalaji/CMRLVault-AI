from pydantic_settings import BaseSettings
from typing import List
import os


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql://cmrlvault:cmrlvault_secret@db:5432/cmrlvault"
    
    # JWT
    JWT_SECRET: str = "your-super-secret-jwt-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRATION_HOURS: int = 24
    
    # n8n Agent URLs
    N8N_BASE_URL: str = "https://cmrlvaultai.proudlypresents.in/webhook"
    SANITIZER_AGENT_URL: str = "https://cmrlvaultai.proudlypresents.in/webhook/agent-1-sanitizer"
    CLASSIFIER_AGENT_URL: str = "https://cmrlvaultai.proudlypresents.in/webhook/agent-2-classifier"
    EMERGENCY_AGENT_URL: str = "https://cmrlvaultai.proudlypresents.in/webhook/agent-3-emergency"
    SENTINEL_AGENT_URL: str = "https://cmrlvaultai.proudlypresents.in/webhook/agent-4-sentinel"
    REDACTOR_AGENT_URL: str = "https://cmrlvaultai.proudlypresents.in/webhook/agent-5-redactor"
    ADAPTIVE_PERMISSION_AGENT_URL: str = "https://cmrlvaultai.proudlypresents.in/webhook/agent-6-adaptive"
    AUDIT_COMPLIANCE_AGENT_URL: str = "https://cmrlvaultai.proudlypresents.in/webhook/agent-7-audit"
    LEARNING_OPTIMIZER_AGENT_URL: str = "https://cmrlvaultai.proudlypresents.in/webhook/agent-8-optimizer"
    
    # CORS
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:5173"
    
    # File Upload
    MAX_UPLOAD_SIZE_MB: int = 50
    UPLOAD_DIR: str = "/app/uploads"
    
    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",")]
    
    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
