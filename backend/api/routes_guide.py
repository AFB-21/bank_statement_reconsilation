import os
from typing import Optional
from fastapi import APIRouter, HTTPException, UploadFile, File, Query
from backend.services.matcher import AccountingUnitMatcher
from backend.config import DEFAULT_GUIDE_PATH, BASE_DIR

router = APIRouter(prefix="/api/guide", tags=["Guide"])

@router.get("/search")
def search_guide(q: str = Query("", description="نص البحث أو الكود"), limit: int = Query(25, ge=1, le=100)):
    matcher = AccountingUnitMatcher.get_instance()
    results = matcher.search_guide(query=q, limit=limit)
    return results

@router.get("/stats")
def guide_stats():
    matcher = AccountingUnitMatcher.get_instance()
    total_rows = len(matcher.df_guide) if hasattr(matcher, "df_guide") else 0
    return {
        "file_path": str(matcher.excel_path),
        "total_units": total_rows,
        "is_loaded": total_rows > 0,
        "columns": matcher.df_guide.columns.tolist() if total_rows > 0 else [],
    }

@router.get("/list")
def list_guide(page: int = Query(1, ge=1), per_page: int = Query(50, ge=10, le=200), search: Optional[str] = Query(None)):
    matcher = AccountingUnitMatcher.get_instance()
    df = matcher.df_guide
    if df.empty:
        return {"total": 0, "page": page, "per_page": per_page, "items": []}

    if search and search.strip():
        items = matcher.search_guide(search, limit=500)
        total = len(items)
        start = (page - 1) * per_page
        end = start + per_page
        return {
            "total": total,
            "page": page,
            "per_page": per_page,
            "items": items[start:end]
        }

    total = len(df)
    start = (page - 1) * per_page
    end = start + per_page
    slice_df = df.iloc[start:end]
    items = slice_df[["wehda_hesabia", "moasase_no", "moasase_no_main"]].to_dict(orient="records")

    return {
        "total": total,
        "page": page,
        "per_page": per_page,
        "items": items
    }

@router.post("/upload")
async def upload_guide_excel(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="يرجى رفع ملف بصيغة إكسيل (.xlsx) فقط.")

    # Save to the base directory as updated guide
    target_path = BASE_DIR / "الوحدات الحسابية و اكوادها المؤسسية.xlsx"
    backup_path = BASE_DIR / f"الوحدات_الحسابية_نسخة_احتياطية.xlsx"
    
    if target_path.exists():
        try:
            import shutil
            shutil.copy2(target_path, backup_path)
        except Exception:
            pass

    content = await file.read()
    with open(target_path, "wb") as f:
        f.write(content)

    # Reload matcher with new guide
    matcher = AccountingUnitMatcher.get_instance()
    matcher.reload(str(target_path))

    return {
        "success": True,
        "message": f"تم تحديث دليل الوحدات الحسابية بنجاح. إجمالي الوحدات المحملة: {len(matcher.df_guide)}",
        "total_units": len(matcher.df_guide)
    }

