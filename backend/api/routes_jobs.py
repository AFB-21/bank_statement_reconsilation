import os
import json
import asyncio
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel

from backend.database import get_db, SessionLocal
from backend.models import Job, Transaction
from backend.config import UPLOAD_DIR, EXPORT_DIR
from backend.services.matcher import AccountingUnitMatcher
from backend.services.extractor import extract_transactions_from_pdf
from backend.services.exporter import export_transactions_to_excel
from backend.api.websocket import manager

router = APIRouter(prefix="/api/jobs", tags=["Jobs"])

class TransactionOverrideRequest(BaseModel):
    excel_name: str
    moasase_no: str
    moasase_no_main: str
    note: Optional[str] = "تعديل يدوي بواسطة المحاسب"

class TransactionCreateRequest(BaseModel):
    page: Optional[int] = 1
    date: Optional[str] = ""
    gp: Optional[str] = ""
    credit: float
    sender_pdf: str
    excel_name: str
    moasase_no: str
    moasase_no_main: str
    note: Optional[str] = "إضافة يدوية"
    source_file: Optional[str] = "إدخال يدوي"

async def broadcast_progress(job_id: int, message: str, percent: int, stage: str = "processing"):
    await manager.broadcast({
        "type": "job_progress",
        "job_id": job_id,
        "message": message,
        "percent": percent,
        "stage": stage,
        "timestamp": datetime.now().isoformat(),
    })

def run_job_processing(job_id: int, saved_filepaths: List[str]):
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    
    db = SessionLocal()
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            return

        job.status = "processing"
        db.commit()

        loop.run_until_complete(broadcast_progress(job_id, "بدء تهيئة محرك المطابقة والدليل المرجعي...", 5, "initializing"))

        matcher = AccountingUnitMatcher.get_instance()
        all_transactions_data = []

        total_files = len(saved_filepaths)
        for f_idx, pdf_path in enumerate(saved_filepaths, 1):
            fname = os.path.basename(pdf_path)
            file_percent_base = int(((f_idx - 1) / total_files) * 70) + 10

            def on_extract_progress(msg, p):
                overall_p = file_percent_base + int((p / 100) * (70 / total_files))
                loop.run_until_complete(broadcast_progress(job_id, f"[{f_idx}/{total_files}] {msg}", overall_p, "extracting"))

            raw_txs = extract_transactions_from_pdf(pdf_path, matcher, on_extract_progress)

            # Match units
            match_step_base = file_percent_base + int(35 / total_files)
            for t_idx, t in enumerate(raw_txs):
                loop.run_until_complete(broadcast_progress(
                    job_id,
                    f"[{f_idx}/{total_files}] مطابقة العملية {t_idx + 1}/{len(raw_txs)}: {t.get('sender_pdf', '')[:30]}...",
                    match_step_base + int(((t_idx + 1) / max(len(raw_txs), 1)) * (35 / total_files)),
                    "matching"
                ))
                match_res = matcher.match(t.get("sender_pdf", ""))
                
                # Create DB transaction record
                tx_record = Transaction(
                    job_id=job.id,
                    source_file=fname,
                    page=t.get("page", 1),
                    date=t.get("date", ""),
                    gp=t.get("gp", ""),
                    credit=float(t.get("credit", 0.0)),
                    sender_pdf=t.get("sender_pdf", ""),
                    excel_name=match_res.get("excel_name", "غير محدد"),
                    moasase_no=str(match_res.get("moasase_no", "0")),
                    moasase_no_main=str(match_res.get("moasase_no_main", "0")),
                    note=match_res.get("note", ""),
                    match_type=match_res.get("match_type", "ai"),
                    is_overridden=False
                )
                db.add(tx_record)
                all_transactions_data.append(tx_record)

        db.commit()

        # Update Job summary stats
        job.total_transactions = len(all_transactions_data)
        job.total_credit = sum(t.credit for t in all_transactions_data)

        # Generate initial Excel report
        loop.run_until_complete(broadcast_progress(job_id, "جاري إعداد وتنسيق التقرير المحاسبي النهائي (Excel)...", 90, "exporting"))
        excel_filename = f"تقرير_مطابقة_رقم_{job.id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
        export_transactions_to_excel(all_transactions_data, excel_filename)
        job.excel_file = excel_filename
        job.status = "completed"
        db.commit()

        loop.run_until_complete(broadcast_progress(job_id, "تمت المعالجة والمطابقة بنجاح! جاهز للمراجعة والاعتماد.", 100, "completed"))

    except Exception as e:
        db.rollback()
        job = db.query(Job).filter(Job.id == job_id).first()
        if job:
            job.status = "failed"
            job.error_message = str(e)
            db.commit()
        loop.run_until_complete(broadcast_progress(job_id, f"حدث خطأ أثناء المعالجة: {str(e)}", 100, "failed"))
    finally:
        db.close()
        loop.close()


@router.post("/process")
async def create_and_process_job(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    title: Optional[str] = Form(None),
    db: Session = Depends(get_db)
):
    if not files:
        raise HTTPException(status_code=400, detail="يرجى رفع ملف كشف حساب PDF واحد على الأقل.")

    # Validate all are PDFs
    for f in files:
        if not f.filename.lower().endswith(".pdf"):
            raise HTTPException(status_code=400, detail=f"الملف {f.filename} ليس بصيغة PDF صالحة.")

    job_title = title.strip() if title and title.strip() else f"كشف حساب {datetime.now().strftime('%Y-%m-%d %H:%M')}"

    # Save uploaded files
    saved_filepaths = []
    file_names = []
    for f in files:
        safe_name = f"{datetime.now().strftime('%Y%m%d%H%M%S')}_{f.filename}"
        dest_path = os.path.join(UPLOAD_DIR, safe_name)
        with open(dest_path, "wb") as buffer:
            content = await f.read()
            buffer.write(content)
        saved_filepaths.append(dest_path)
        file_names.append(f.filename)

    # Create Job record
    job = Job(
        title=job_title,
        status="pending",
        total_files=len(saved_filepaths),
        files_list=json.dumps(file_names, ensure_ascii=False)
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    # Launch processing in background
    background_tasks.add_task(run_job_processing, job.id, saved_filepaths)

    return {
        "job_id": job.id,
        "title": job.title,
        "status": job.status,
        "total_files": job.total_files,
        "message": "بدأت المعالجة في الخلفية بنجاح."
    }


@router.get("")
def list_jobs(db: Session = Depends(get_db)):
    jobs = db.query(Job).order_by(Job.created_at.desc()).all()
    results = []
    for j in jobs:
        results.append({
            "id": j.id,
            "title": j.title,
            "created_at": j.created_at.isoformat() if j.created_at else None,
            "status": j.status,
            "error_message": j.error_message,
            "total_files": j.total_files,
            "total_transactions": j.total_transactions,
            "total_credit": j.total_credit,
            "has_excel": bool(j.excel_file),
            "files_list": json.loads(j.files_list) if j.files_list else [],
        })
    return results


@router.get("/{job_id}")
def get_job_details(job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="العملية غير موجودة.")

    txs = db.query(Transaction).filter(Transaction.job_id == job_id).all()
    
    # Calculate stats
    exact_count = sum(1 for t in txs if t.match_type in ["exact", "substring"])
    ai_count = sum(1 for t in txs if t.match_type == "ai" and not t.is_overridden)
    overridden_count = sum(1 for t in txs if t.is_overridden or t.match_type == "manual")

    return {
        "id": job.id,
        "title": job.title,
        "created_at": job.created_at.isoformat() if job.created_at else None,
        "status": job.status,
        "error_message": job.error_message,
        "total_files": job.total_files,
        "total_transactions": job.total_transactions,
        "total_credit": job.total_credit,
        "stats": {
            "exact_matches": exact_count,
            "ai_matches": ai_count,
            "overridden_matches": overridden_count,
        },
        "excel_file": job.excel_file,
        "files_list": json.loads(job.files_list) if job.files_list else [],
        "transactions": [
            {
                "id": t.id,
                "source_file": t.source_file,
                "page": t.page,
                "date": t.date,
                "gp": t.gp,
                "credit": t.credit,
                "sender_pdf": t.sender_pdf,
                "excel_name": t.excel_name,
                "moasase_no": t.moasase_no,
                "moasase_no_main": t.moasase_no_main,
                "note": t.note,
                "match_type": t.match_type,
                "is_overridden": t.is_overridden,
            }
            for t in txs
        ]
    }


@router.put("/{job_id}/transactions/{tx_id}")
def override_transaction(
    job_id: int,
    tx_id: int,
    req: TransactionOverrideRequest,
    db: Session = Depends(get_db)
):
    """تعديل يدوي للوحدة الحسابية وتحديث الكاش تلقائياً وإعادة إنشاء ملف الإكسيل"""
    tx = db.query(Transaction).filter(Transaction.id == tx_id, Transaction.job_id == job_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="العملية المالية غير موجودة.")

    # Update transaction
    tx.excel_name = req.excel_name
    tx.moasase_no = req.moasase_no
    tx.moasase_no_main = req.moasase_no_main
    tx.note = req.note or "تعديل واعتماد يدوي"
    tx.match_type = "manual"
    tx.is_overridden = True
    db.commit()

    # Update persistent cache
    matcher = AccountingUnitMatcher.get_instance()
    matcher.override_cache(
        raw_sender=tx.sender_pdf,
        excel_name=req.excel_name,
        moasase_no=req.moasase_no,
        moasase_no_main=req.moasase_no_main,
        note=tx.note
    )

    # Regenerate Job's Excel Report so downloads have the updated info
    job = db.query(Job).filter(Job.id == job_id).first()
    all_txs = db.query(Transaction).filter(Transaction.job_id == job_id).all()
    if job and all_txs:
        excel_filename = f"تقرير_مطابقة_رقم_{job.id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
        export_transactions_to_excel(all_txs, excel_filename)
        job.excel_file = excel_filename
        db.commit()

    return {
        "success": True,
        "message": "تم تعديل الوحدة الحسابية وتحديث الكاش وإعادة بناء ملف الإكسيل بنجاح.",
        "transaction": {
            "id": tx.id,
            "sender_pdf": tx.sender_pdf,
            "excel_name": tx.excel_name,
            "moasase_no": tx.moasase_no,
            "moasase_no_main": tx.moasase_no_main,
            "note": tx.note,
            "match_type": tx.match_type,
            "is_overridden": tx.is_overridden,
        }
    }


@router.post("/{job_id}/transactions")
def add_transaction(
    job_id: int,
    req: TransactionCreateRequest,
    db: Session = Depends(get_db)
):
    """إضافة حركة دائنة جديدة يدوياً إلى كشف الحساب وتحديث الإجماليات وملف الإكسيل والكاش"""
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="كشف الحساب غير موجود.")

    if req.credit <= 0:
        raise HTTPException(status_code=400, detail="يجب أن يكون المبلغ أكبر من صفر.")

    new_tx = Transaction(
        job_id=job.id,
        source_file=req.source_file or "إدخال يدوي",
        page=req.page or 1,
        date=req.date or datetime.now().strftime("%Y/%m/%d"),
        gp=req.gp or "",
        credit=float(req.credit),
        sender_pdf=req.sender_pdf.strip(),
        excel_name=req.excel_name.strip(),
        moasase_no=str(req.moasase_no).strip(),
        moasase_no_main=str(req.moasase_no_main).strip(),
        note=req.note or "إضافة يدوية",
        match_type="manual",
        is_overridden=True
    )
    db.add(new_tx)
    db.commit()
    db.refresh(new_tx)

    # Update cache with this association
    if req.sender_pdf and req.excel_name:
        matcher = AccountingUnitMatcher.get_instance()
        matcher.override_cache(
            raw_sender=req.sender_pdf.strip(),
            excel_name=req.excel_name.strip(),
            moasase_no=str(req.moasase_no).strip(),
            moasase_no_main=str(req.moasase_no_main).strip(),
            note="إضافة واعتماد يدوي"
        )

    # Recalculate job totals
    all_txs = db.query(Transaction).filter(Transaction.job_id == job_id).all()
    job.total_transactions = len(all_txs)
    job.total_credit = sum(t.credit for t in all_txs)

    # Regenerate Excel file
    excel_filename = f"تقرير_مطابقة_رقم_{job.id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    export_transactions_to_excel(all_txs, excel_filename)
    job.excel_file = excel_filename
    db.commit()

    return {
        "success": True,
        "message": "تمت إضافة العملية بنجاح وتحديث الإجماليات وملف الإكسيل.",
        "transaction": {
            "id": new_tx.id,
            "source_file": new_tx.source_file,
            "page": new_tx.page,
            "date": new_tx.date,
            "gp": new_tx.gp,
            "credit": new_tx.credit,
            "sender_pdf": new_tx.sender_pdf,
            "excel_name": new_tx.excel_name,
            "moasase_no": new_tx.moasase_no,
            "moasase_no_main": new_tx.moasase_no_main,
            "note": new_tx.note,
            "match_type": new_tx.match_type,
            "is_overridden": new_tx.is_overridden,
        },
        "job_stats": {
            "total_transactions": job.total_transactions,
            "total_credit": job.total_credit,
        }
    }


@router.delete("/{job_id}/transactions/{tx_id}")
def delete_transaction(
    job_id: int,
    tx_id: int,
    db: Session = Depends(get_db)
):
    """حذف حركة دائنة من كشف الحساب وتحديث الإجماليات وملف الإكسيل"""
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="كشف الحساب غير موجود.")

    tx = db.query(Transaction).filter(Transaction.id == tx_id, Transaction.job_id == job_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="العملية المالية غير موجودة.")

    db.delete(tx)
    db.commit()

    # Recalculate job totals
    all_txs = db.query(Transaction).filter(Transaction.job_id == job_id).all()
    job.total_transactions = len(all_txs)
    job.total_credit = sum(t.credit for t in all_txs)

    # Regenerate Excel file if there are remaining transactions
    if all_txs:
        excel_filename = f"تقرير_مطابقة_رقم_{job.id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
        export_transactions_to_excel(all_txs, excel_filename)
        job.excel_file = excel_filename
    else:
        job.excel_file = None
    db.commit()

    return {
        "success": True,
        "message": "تم حذف العملية بنجاح وتحديث الإجماليات وملف الإكسيل.",
        "deleted_id": tx_id,
        "job_stats": {
            "total_transactions": job.total_transactions,
            "total_credit": job.total_credit,
        }
    }


@router.get("/{job_id}/export")
def download_excel_report(job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job or not job.excel_file:
        raise HTTPException(status_code=404, detail="ملف التقرير غير متوفر لهذه العملية.")

    excel_path = os.path.join(EXPORT_DIR, job.excel_file)
    if not os.path.exists(excel_path):
        # Regenerate if missing on disk
        all_txs = db.query(Transaction).filter(Transaction.job_id == job_id).all()
        if not all_txs:
            raise HTTPException(status_code=404, detail="لا توجد بيانات لتوليد التقرير.")
        excel_path = export_transactions_to_excel(all_txs, job.excel_file)

    return FileResponse(
        excel_path,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=job.excel_file
    )


@router.delete("/{job_id}")
def delete_job(job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="العملية غير موجودة.")

    # Remove excel file if exists
    if job.excel_file:
        excel_path = os.path.join(EXPORT_DIR, job.excel_file)
        if os.path.exists(excel_path):
            try:
                os.remove(excel_path)
            except Exception:
                pass

    db.delete(job)
    db.commit()
    return {"success": True, "message": "تم حذف العملية بنجاح."}

