from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
import os
import shutil

from core.database import get_db
from core.security import get_current_user
from models.user import User
from models.document import Document
from models.activity_log import ActivityLog
from models.emergency_access import EmergencyAccess
from models.ai_decision import AIDecision
from models.escalation import EscalationRequest
from config import settings

router = APIRouter(prefix="/api/admin", tags=["Admin"])

DEMO_EMAILS = [
    'director@cmrl.gov.in',
    'supervisor@cmrl.gov.in',
    'engineer@cmrl.gov.in',
    'analyst@cmrl.gov.in',
    'staff@cmrl.gov.in'
]

@router.post("/reset-system")
async def reset_system(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Type: DESTRUCTIVE
    Deletes all data except demo users.
    """
    if current_user.role != 'DIRECTOR' and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Only Director can perform this action")
    
    # 1. Clear Tables
    # Delete non-demo users
    db.query(User).filter(User.email.notin_(DEMO_EMAILS)).delete(synchronize_session=False)
    
    # Delete all documents (Cascade should handle related tables like AIDecision, EmergencyAccess if set up correctly, 
    # but let's be explicit for safety or if cascade is missing)
    db.query(Document).delete()
    db.query(ActivityLog).delete()
    db.query(EmergencyAccess).delete()
    db.query(AIDecision).delete()
    db.query(EscalationRequest).delete()
    
    db.commit()
    
    # 2. Clear File Storage
    try:
        # iterate over files in UPLOAD_DIR and delete them
        if os.path.exists(settings.UPLOAD_DIR):
            for filename in os.listdir(settings.UPLOAD_DIR):
                file_path = os.path.join(settings.UPLOAD_DIR, filename)
                try:
                    if os.path.isfile(file_path) or os.path.islink(file_path):
                        os.unlink(file_path)
                    elif os.path.isdir(file_path):
                        shutil.rmtree(file_path)
                except Exception as e:
                    print(f'Failed to delete {file_path}. Reason: {e}')
    except Exception as e:
        print(f"Error clearing storage: {e}")
        
    # Log the reset (this will be the only log)
    log = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='SYSTEM_RESET',
        resource_type='SYSTEM',
        details={'reason': 'Admin initiated factory reset'}
    )
    db.add(log)
    db.commit()
    
    return {"message": "System reset successfully. All non-demo data cleared."}
