from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
import random
import uuid

from core.database import get_db
from core.security import get_current_user
from models.user import User
from models.document import Document
from models.activity_log import ActivityLog
from pydantic import BaseModel

router = APIRouter(prefix="/api/simulation", tags=["Simulation"])

class AttackRequest(BaseModel):
    attack_type: str  # rapid_access, unauthorized_download, geo_anomaly

@router.post("/attack")
async def simulate_attack(
    request: AttackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Simulate an attack pattern to trigger Sentinel AI."""
    
    generated_logs = []
    
    if request.attack_type == "rapid_access":
        # Simulate accessing 10 random documents in very short time
        docs = db.query(Document).limit(10).all()
        if not docs:
            # Create dummy doc log if no docs exist
            docs = [{'id': uuid.uuid4(), 'name': 'classified_blueprints.pdf'}]
            
        for _ in range(15):
            doc = random.choice(docs)
            doc_id = str(doc.id) if hasattr(doc, 'id') else str(doc['id'])
            doc_name = doc.name if hasattr(doc, 'name') else doc['name']
            
            log = ActivityLog(
                user_id=current_user.id,
                user_email=current_user.email,
                user_role=current_user.role,
                action='VIEW',
                resource_type='DOCUMENT',
                resource_id=doc_id,
                resource_name=doc_name,
                timestamp=datetime.utcnow(),
                severity='LOW'
            )
            db.add(log)
            generated_logs.append(log)
            
    elif request.attack_type == "unauthorized_download":
        # Simulate failed download attempts on restricted docs
        for _ in range(5):
            log = ActivityLog(
                user_id=current_user.id,
                user_email=current_user.email,
                user_role=current_user.role,
                action='DOWNLOAD_DENIED',
                resource_type='DOCUMENT',
                resource_id=str(uuid.uuid4()),
                resource_name=f"TOP_SECRET_FILE_{random.randint(100,999)}.pdf",
                details={'reason': 'Insufficient Clearance', 'required': 5, 'actual': current_user.clearance_level},
                timestamp=datetime.utcnow(),
                severity='HIGH'
            )
            db.add(log)
            generated_logs.append(log)
            
    elif request.attack_type == "geo_anomaly":
        # Simulate access from weird locations
        locations = ['North Korea', 'Russia', 'Unknown Proxy', 'China']
        for loc in locations:
            log = ActivityLog(
                user_id=current_user.id,
                user_email=current_user.email,
                user_role=current_user.role,
                action='LOGIN_ATTEMPT',
                resource_type='SYSTEM',
                details={'location': loc, 'ip': f"{random.randint(1,255)}.{random.randint(1,255)}.{random.randint(1,255)}.{random.randint(1,255)}"},
                timestamp=datetime.utcnow(),
                severity='MEDIUM'
            )
            db.add(log)
            generated_logs.append(log)
            
    db.commit()
    
    return {
        "message": f"Simulated {request.attack_type} attack",
        "logs_generated": len(generated_logs)
    }
