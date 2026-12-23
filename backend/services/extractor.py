import os
import json
from typing import List, Dict, Any, Callable, Optional
from pydantic import BaseModel, Field
from google.genai import types

from backend.services.matcher import AccountingUnitMatcher

class TransactionItem(BaseModel):
    page: int = Field(description="رقم الصفحة في كشف الحساب")
    date: str = Field(description="تاريخ القيد بصيغة YYYY/MM/DD")
    gp: str = Field(description="رقم المدفوعة الذي يبدأ بـ GP")
    credit: float = Field(description="المبلغ الدائن (المحول) كرقم عشري")
    sender_pdf: str = Field(description="اسم الوحدة الحسابية المرسلة المكتوب بعد كلمة (الراسل) بدون أقواس")


class PageExtractionResult(BaseModel):
    transactions: List[TransactionItem]


def extract_transactions_from_pdf(
    pdf_path: str,
    matcher: AccountingUnitMatcher,
    progress_callback: Optional[Callable[[str, int], None]] = None
) -> List[Dict[str, Any]]:
    """استخراج العمليات الدائنة من ملف الـ PDF مباشرة مع دعم التقارير اللحظية"""
    file_basename = os.path.basename(pdf_path)
    cache_path = f"{pdf_path}_extracted.json"

    if progress_callback:
        progress_callback(f"فحص الذاكرة المؤقتة للملف {file_basename}...", 10)

    # 1. فحص كاش الملف إذا كان مستخرجاً سابقاً
    if os.path.exists(cache_path):
        try:
            if progress_callback:
                progress_callback(f"تم العثور على استخراج سابق لـ {file_basename}، جاري القراءة الفورية...", 40)
            with open(cache_path, "r", encoding="utf-8") as f:
                trans_list = json.load(f)
                return trans_list
        except Exception:
            pass

    # 2. قراءة الملف واستدعاء Gemini Multimodal
    if progress_callback:
        progress_callback(f"جاري إرسال بايتات {file_basename} للذكاء الاصطناعي لاستخراج الحركات الدائنة...", 30)

    with open(pdf_path, "rb") as f:
        pdf_bytes = f.read()

    pdf_part = types.Part.from_bytes(data=pdf_bytes, mime_type="application/pdf")

    prompt = """
    أنت محلل مالي دقيق لكشوف حسابات منظومة الدفع الإلكتروني الحكومية (e-finance).
    قم باستخراج جميع العمليات المالية الدائنة (التي فيها "المبلغ الدائن" أكبر من 0.00) والتي تتبع "الباب الموازني : الدائنون" فقط.
    
    قواعد صارمة:
    1. تجاهل أي حركة مدينة (المبلغ المدين أكبر من 0 مثل حركات المناقلة بالخصم).
    2. تجاهل تماماً أي جدول تحت عنوان "الباب الموازني : دائنون تمويل ذاتي" في نهاية الكشف.
    3. استخرج رقم الصفحة المطبوع في رأس كل صفحة بدقة.
    4. استخرج اسم الجهة الراسلة المكتوب بعد كلمة (الراسل ...) داخل عمود تفاصيل العمليات بدون أقواس.
    5. تأكد من عدم إسقاط أي حركة دائنة في أي صفحة.
    """

    if progress_callback:
        progress_callback(f"جاري معالجة وتحليل الجداول المحاسبية لـ {file_basename}...", 60)

    response = matcher.generate_with_retry(
        contents=[pdf_part, prompt],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=PageExtractionResult,
            temperature=0.0,
        ),
    )

    result_data = json.loads(response.text)
    raw_transactions = result_data.get("transactions", [])
    
    # Save cache for the PDF
    try:
        with open(cache_path, "w", encoding="utf-8") as f:
            json.dump(raw_transactions, f, ensure_ascii=False, indent=2)
    except Exception:
        pass

    if progress_callback:
        progress_callback(f"تم استخراج {len(raw_transactions)} حركة دائنة من {file_basename}", 100)

    return raw_transactions

