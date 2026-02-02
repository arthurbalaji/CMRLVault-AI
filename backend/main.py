from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from config import settings
from services.background_monitor import background_monitor
from api import (
    auth_router,
    documents_router,
    users_router,
    emergency_router,
    ai_decisions_router,
    activity_router,
    escalations_router,
    sentinel_router,
    admin_router,
    simulation_router,
    agents_router
)

# Create FastAPI app
app = FastAPI(
    title="CMRLVault AI",
    description="Zero-Touch Document Security Platform for Chennai Metro Rail Limited",
    version="2.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(users_router)
app.include_router(emergency_router)
app.include_router(ai_decisions_router)
app.include_router(activity_router)
app.include_router(escalations_router)
app.include_router(sentinel_router)
app.include_router(admin_router)
app.include_router(simulation_router)
app.include_router(agents_router)

# Mount uploads directory for static file serving
uploads_dir = settings.UPLOAD_DIR
if os.path.exists(uploads_dir):
    app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "name": "CMRLVault AI",
        "version": "2.0.0",
        "description": "Zero-Touch Document Security Platform",
        "status": "running"
    }


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy"}


@app.on_event("startup")
async def startup_event():
    """Run on application startup."""
    # Ensure uploads directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    
    # Start background monitoring service
    await background_monitor.start()
    
    print("CMRLVault AI Backend started successfully!")


@app.on_event("shutdown")
async def shutdown_event():
    """Run on application shutdown."""
    # Stop background monitoring service
    await background_monitor.stop()
    
    print("CMRLVault AI Backend shutting down...")
