import os
import shutil
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from backend.config import get_api_key, set_api_key, MODEL_NAME, FALLBACK_MODELS, CACHE_FILE_PATH, BASE_DIR
from backend.services.matcher import AccountingUnitMatcher

router = APIRouter(prefix="/api/settings", tags=["Settings"])

class ApiKeyRequest(BaseModel):
    api_key: str

@router.get("")
def get_settings():
    key = get_api_key()
    masked = f"{key[:8]}...{key[-4:]}" if len(key) > 12 else ("مضبوط" if key else "غير مضبوط")
    matcher = AccountingUnitMatcher.get_instance()
    
    return {
        "has_api_key": bool(key),
        "masked_api_key": masked,
        "model_name": MODEL_NAME,
        "fallback_models": FALLBACK_MODELS,
        "cache_count": len(matcher.cache) if hasattr(matcher, "cache") else 0,
        "guide_count": len(matcher.df_guide) if hasattr(matcher, "df_guide") else 0,
    }

@router.post("/api-key")
def update_api_key(req: ApiKeyRequest):
    new_key = req.api_key.strip()
    if not new_key:
        raise HTTPException(status_code=400, detail="مفتاح API لا يمكن أن يكون فارغاً.")
    set_api_key(new_key)
    return {"success": True, "message": "تم حفظ وتحديث مفتاح Google Gemini بنجاح."}

@router.get("/cache")
def list_cache(search: Optional[str] = Query(None), page: int = Query(1, ge=1), per_page: int = Query(50, ge=10, le=200)):
    matcher = AccountingUnitMatcher.get_instance()
    items = []
    
    for sender, data in matcher.cache.items():
        if search:
            s_clean = search.lower()
            if (s_clean not in sender.lower() and 
                s_clean not in str(data.get("excel_name", "")).lower() and
                s_clean not in str(data.get("moasase_no", "")).lower()):
                continue
        items.append({
            "sender_pdf": sender,
            "excel_name": data.get("excel_name", ""),
            "moasase_no": data.get("moasase_no", ""),
            "moasase_no_main": data.get("moasase_no_main", ""),
            "note": data.get("note", ""),
            "match_type": data.get("match_type", "exact"),
        })

    total = len(items)
    start = (page - 1) * per_page
    end = start + per_page
    
    return {
        "total": total,
        "page": page,
        "per_page": per_page,
        "items": items[start:end]
    }

@router.delete("/cache/{sender_name}")
def delete_cache_item(sender_name: str):
    matcher = AccountingUnitMatcher.get_instance()
    if sender_name in matcher.cache:
        del matcher.cache[sender_name]
        matcher.save_cache()
        return {"success": True, "message": f"تم حذف '{sender_name}' من الذاكرة المؤقتة."}
    raise HTTPException(status_code=404, detail="العنصر غير موجود في الذاكرة المؤقتة.")

@router.post("/cache/backup")
def backup_cache():
    if os.path.exists(CACHE_FILE_PATH):
        backup_file = BASE_DIR / f"unit_aliases_cache_backup_{os.path.getmtime(CACHE_FILE_PATH)}.json"
        shutil.copy2(CACHE_FILE_PATH, backup_file)
        return {"success": True, "message": f"تم إنشاء نسخة احتياطية في {backup_file.name}"}
    return {"success": False, "message": "لا يوجد ملف كاش لإنشاء نسخة احتياطية منه."}

