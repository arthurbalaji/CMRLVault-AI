from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from datetime import datetime

from core.database import get_db
from core.security import get_current_user
from core.permissions import can_view_all_ai_decisions, can_edit_ai_decisions
from models.user import User
from models.ai_decision import AIDecision
from models.activity_log import ActivityLog
from schemas.common import AIDecisionResponse, OverrideRequest

router = APIRouter(prefix="/api/ai-decisions", tags=["AI Decisions"])


@router.get("", response_model=List[AIDecisionResponse])
async def list_ai_decisions(
    agent_type: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List AI decisions with optional filtering."""
    # Build query
    query = db.query(AIDecision)
    
    # Role-based filtering
    if not can_view_all_ai_decisions(current_user.role):
        query = query.filter(AIDecision.user_id == current_user.id)
    
    # Filter by agent type
    if agent_type and agent_type != 'ALL':
        query = query.filter(AIDecision.agent_type == agent_type.upper())
    
    # Order and limit
    decisions = query.order_by(desc(AIDecision.timestamp)).limit(200).all()
    
    return [AIDecisionResponse(**d.to_dict()) for d in decisions]


@router.get("/{decision_id}", response_model=AIDecisionResponse)
async def get_ai_decision(
    decision_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific AI decision."""
    decision = db.query(AIDecision).filter(AIDecision.id == decision_id).first()
    
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found")
    
    # Check access
    if not can_view_all_ai_decisions(current_user.role):
        if str(decision.user_id) != str(current_user.id):
            raise HTTPException(status_code=403, detail="Not authorized")
    
    return AIDecisionResponse(**decision.to_dict())


@router.post("/{decision_id}/override", response_model=AIDecisionResponse)
async def override_ai_decision(
    decision_id: str,
    request: OverrideRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Override an AI decision (Director only)."""
    if not can_edit_ai_decisions(current_user.role):
        raise HTTPException(status_code=403, detail="Only Directors can override AI decisions")
    
    decision = db.query(AIDecision).filter(AIDecision.id == decision_id).first()
    
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found")
    
    # Store original decision
    decision.original_decision = decision.decision.copy()
    
    # Apply override
    decision.decision = request.decision
    decision.overridden = True
    decision.reviewed = True
    decision.reviewed_by = current_user.id
    decision.reviewed_at = datetime.utcnow()
    decision.notes = request.notes
    decision.updated_at = datetime.utcnow()
    
    db.commit()
    db.refresh(decision)
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='OVERRIDE',
        resource_type='AI_DECISION',
        resource_id=str(decision.id),
        resource_name=f"{decision.agent_type} - {decision.document_name}",
        details={
            'agentType': decision.agent_type,
            'originalDecision': decision.original_decision,
            'newDecision': request.decision,
            'notes': request.notes
        },
        severity='HIGH'
    )
    db.add(activity)
    db.commit()
    
    return AIDecisionResponse(**decision.to_dict())


@router.post("/{decision_id}/review")
async def mark_reviewed(
    decision_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Mark an AI decision as reviewed."""
    if not can_view_all_ai_decisions(current_user.role):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    decision = db.query(AIDecision).filter(AIDecision.id == decision_id).first()
    
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found")
    
    decision.reviewed = True
    decision.reviewed_by = current_user.id
    decision.reviewed_at = datetime.utcnow()
    db.commit()
    
    return {"message": "Decision marked as reviewed"}
