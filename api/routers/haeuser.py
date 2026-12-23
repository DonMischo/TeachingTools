from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload

from ..database import get_db
from ..models import Haus, HausMember, Class, Transaction
from ..auth import get_current_teacher, get_current_user
from ..upload_utils import read_image

router = APIRouter(prefix="/api/haeuser", tags=["haeuser"])

LOGO_ROOT = Path(__file__).parent.parent.parent / "data" / "haeuser"


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class HausCreate(BaseModel):
    name: str
    color: str = "#6366f1"


class HausMembersUpdate(BaseModel):
    class_ids: list[int]


class HausOut(BaseModel):
    id: int
    name: str
    color: str
    logo_path: str | None
    class_ids: list[int]
    total_points: int


# ---------------------------------------------------------------------------
# Helper
# ---------------------------------------------------------------------------

def haus_total_points(db: Session, haus_id: int) -> int:
    """Live sum of points across a house's member classes — a house has no
    stored point balance of its own, this is the source of truth other
    routers (e.g. Auction) must check before letting a house spend points."""
    class_ids = [m.class_id for m in db.query(HausMember).filter_by(haus_id=haus_id).all()]
    if not class_ids:
        return 0
    row = db.query(func.coalesce(func.sum(Transaction.points), 0)).filter(
        Transaction.class_id.in_(class_ids)
    ).scalar()
    return int(row)


def _haus_out(h: Haus, db: Session) -> HausOut:
    return _haeuser_out([h], db)[0]


def _haeuser_out(haeuser: list[Haus], db: Session) -> list[HausOut]:
    punkte = dict(
        db.query(Transaction.class_id, func.sum(Transaction.points))
        .filter(Transaction.class_id.in_({m.class_id for h in haeuser for m in h.members}))
        .group_by(Transaction.class_id).all()
    )
    return [HausOut(
        id=h.id,
        name=h.name,
        color=h.color,
        logo_path=h.logo_path,
        class_ids=[m.class_id for m in h.members],
        total_points=int(sum(punkte.get(m.class_id, 0) for m in h.members)),
    ) for h in haeuser]


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("", response_model=list[HausOut])
def list_haeuser(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return _haeuser_out(db.query(Haus).options(selectinload(Haus.members)).order_by(Haus.id).all(), db)


@router.post("", response_model=HausOut, status_code=201)
def create_haus(
    body: HausCreate,
    db: Session = Depends(get_db),
    _=Depends(get_current_teacher),
):
    h = Haus(name=body.name.strip(), color=body.color)
    db.add(h)
    db.commit()
    db.refresh(h)
    return _haus_out(h, db)


@router.put("/{haus_id}", response_model=HausOut)
def update_haus(
    haus_id: int,
    body: HausCreate,
    db: Session = Depends(get_db),
    _=Depends(get_current_teacher),
):
    h = db.get(Haus, haus_id)
    if not h:
        raise HTTPException(404, "Haus not found")
    h.name = body.name.strip()
    h.color = body.color
    db.commit()
    db.refresh(h)
    return _haus_out(h, db)


@router.delete("/{haus_id}", status_code=204)
def delete_haus(
    haus_id: int,
    db: Session = Depends(get_db),
    _=Depends(get_current_teacher),
):
    h = db.get(Haus, haus_id)
    if not h:
        raise HTTPException(404, "Haus not found")
    db.delete(h)
    db.commit()


@router.post("/{haus_id}/logo", response_model=HausOut)
def upload_logo(
    haus_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _=Depends(get_current_teacher),
):
    h = db.get(Haus, haus_id)
    if not h:
        raise HTTPException(404, "Haus not found")
    ext, data = read_image(file)
    logo_dir = LOGO_ROOT / str(haus_id)
    logo_dir.mkdir(parents=True, exist_ok=True)
    (logo_dir / f"logo{ext}").write_bytes(data)
    h.logo_path = f"/uploads/haeuser/{haus_id}/logo{ext}"
    db.commit()
    db.refresh(h)
    return _haus_out(h, db)


@router.put("/{haus_id}/members", response_model=HausOut)
def set_members(
    haus_id: int,
    body: HausMembersUpdate,
    db: Session = Depends(get_db),
    _=Depends(get_current_teacher),
):
    h = db.get(Haus, haus_id)
    if not h:
        raise HTTPException(404, "Haus not found")
    for cid in body.class_ids:
        if not db.get(Class, cid):
            raise HTTPException(400, f"Class {cid} not found")
    db.query(HausMember).filter_by(haus_id=haus_id).delete()
    for cid in body.class_ids:
        db.add(HausMember(haus_id=haus_id, class_id=cid))
    db.commit()
    db.refresh(h)
    return _haus_out(h, db)
