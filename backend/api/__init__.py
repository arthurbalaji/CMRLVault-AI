from api.auth import router as auth_router
from api.documents import router as documents_router
from api.users import router as users_router
from api.emergency import router as emergency_router
from api.ai_decisions import router as ai_decisions_router
from api.activity import router as activity_router
from api.escalations import router as escalations_router
from api.sentinel import router as sentinel_router
from api.admin import router as admin_router
from api.simulation import router as simulation_router
from api.agents import router as agents_router

__all__ = [
    'auth_router',
    'documents_router',
    'users_router',
    'emergency_router',
    'ai_decisions_router',
    'activity_router',
    'escalations_router',
    'sentinel_router',
    'admin_router',
    'simulation_router',
    'agents_router'
]
