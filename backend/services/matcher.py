import os
import re
import json
import time
from typing import List, Dict, Any, Optional
from difflib import get_close_matches
import pandas as pd
from pydantic import BaseModel, Field
from google import genai
from google.genai import types, errors

from backend.config import (
    get_api_key,
    DEFAULT_GUIDE_PATH,
    CACHE_FILE_PATH,
    MODEL_NAME,
    FALLBACK_MODELS
)

def normalize_arabic(text: str) -> str:
    """توحيد الحروف العربية وإزالة الكلمات الزائدة لضمان دقة المطابقة"""
    if not isinstance(text, str):
        return ""
    text = text.strip()
    text = re.sub(r"[أإآ]", "ا", text)
    text = re.sub(r"ة", "ه", text)
    text = re.sub(r"ى", "ي", text)
    text = re.sub(r"^(و\s*\.\s*ح|وح|و\.ح|الوحدة الحسابية|لـ)\s+", "", text)
    text = re.sub(r"\b(و\s*\.\s*ح|وح|و\.ح)\b", "", text)
    text = re.sub(r"^ال", "", text)
    text = re.sub(r"[\.\-\(\)\/،,_]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


class AIMatchResult(BaseModel):
    matched_name: str = Field(description="اسم الوحدة الحسابية المطابق من القائمة المعطاة")
    moasase_no: str = Field(description="الكود المؤسسي الفرعي")
    moasase_no_main: str = Field(description="الكود المؤسسي الرئيسي")
    note: str = Field(description="توضيح مختصر لسبب اختيار هذه الوحدة")


class AccountingUnitMatcher:
    _instance = None

    def __init__(self, excel_path: Optional[str] = None):
        self.excel_path = excel_path or str(DEFAULT_GUIDE_PATH)
        self.load_guide(self.excel_path)
        self.cache = self.load_cache()

    @classmethod
    def get_instance(cls, excel_path: Optional[str] = None):
        if cls._instance is None:
            cls._instance = AccountingUnitMatcher(excel_path)
        return cls._instance

    def reload(self, excel_path: Optional[str] = None):
        if excel_path:
            self.excel_path = excel_path
        self.load_guide(self.excel_path)
        self.cache = self.load_cache()

    def load_guide(self, excel_path: str):
        if not os.path.exists(excel_path):
            self.df_guide = pd.DataFrame(columns=["wehda_hesabia", "moasase_no", "moasase_no_main", "norm_name"])
            return

        self.df_guide = pd.read_excel(excel_path)
        self.df_guide["wehda_hesabia"] = self.df_guide["wehda_hesabia"].astype(str).str.strip()
        self.df_guide["moasase_no"] = self.df_guide["moasase_no"].astype(str).str.strip().str.replace(r"\.0$", "", regex=True)
        self.df_guide["moasase_no_main"] = self.df_guide["moasase_no_main"].astype(str).str.strip().str.replace(r"\.0$", "", regex=True)
        self.df_guide["norm_name"] = self.df_guide["wehda_hesabia"].apply(normalize_arabic)

    def load_cache(self) -> dict:
        if os.path.exists(CACHE_FILE_PATH):
            try:
                with open(CACHE_FILE_PATH, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                return {}
        return {}

    def save_cache(self):
        try:
            with open(CACHE_FILE_PATH, "w", encoding="utf-8") as f:
                json.dump(self.cache, f, ensure_ascii=False, indent=2)
        except Exception as e:
            print(f"Error saving cache: {e}")

    def get_client(self):
        api_key = get_api_key()
        if not api_key:
            raise ValueError("مفتاح GEMINI_API_KEY غير معين. يرجى ضبط المفتاح من صفحة الإعدادات أو ملف .env.")
        return genai.Client(api_key=api_key, vertexai=False)

    def generate_with_retry(self, contents, config, model_name=MODEL_NAME, max_retries=4):
        client = self.get_client()
        models_to_try = [model_name] + [m for m in FALLBACK_MODELS if m != model_name]
        last_error = None

        for current_model in models_to_try:
            for attempt in range(max_retries):
                try:
                    return client.models.generate_content(
                        model=current_model,
                        contents=contents,
                        config=config,
                    )
                except errors.ServerError as e:
                    wait_time = (attempt + 1) * 3
                    time.sleep(wait_time)
                    last_error = e
                except errors.ClientError as e:
                    err_str = str(e)
                    if "429" in err_str:
                        if "RESOURCE_EXHAUSTED" in err_str or "quota" in err_str.lower() or "free_tier" in err_str:
                            last_error = e
                            break
                        else:
                            time.sleep(12)
                            last_error = e
                    else:
                        raise e

        raise Exception(f"فشل الاتصال بنماذج الذكاء الاصطناعي: {last_error}")

    def ask_ai_agent(self, pdf_sender_name: str, candidates_df: pd.DataFrame) -> dict:
        candidates_list = candidates_df[["wehda_hesabia", "moasase_no", "moasase_no_main"]].to_dict(orient="records")
        prompt = f"""
        أنت خبير في دليل الوحدات الحسابية الحكومية المصرية.
        ورد في كشف الحساب البنكي تحويل من وحدة مكتوبة باسم: "{pdf_sender_name}"
        
        المطلوب اختيار الوحدة الحسابية الصحيحة المطابقة لها من القائمة التالية المستخرجة من دليل الإكسيل:
        {json.dumps(candidates_list, ensure_ascii=False, indent=2)}

        معلومات مساعدة للمطابقة الإدارية:
        - "جامعة العاصمة" في مستشفى بدر هي المسمى المرتبط بـ "مستشفى بدر العام" التابع لجامعة حلوان (30900201).
        - "مستشفى كفر شكر التخصصي" مسجل بالدليل باسم "و.ح مستشفي كفر شكر المركزي بمحافظة القليوبية" (13107201).
        - "مستشفى التضامن ببورسعيد" أصبحت تتبع "و.ح مجمع الشفاء الطبى" (32110504) بهيئة الرعاية الصحية ببورسعيد.
        - إذا كان الاسم لصناديق خاصة بمستشفيات جامعية ولا يوجد حساب صناديق منفصل للمستشفى، اختر الوحدة الحسابية لمستشفيات تلك الجامعة.
        """

        response = self.generate_with_retry(
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=AIMatchResult,
                temperature=0.0,
            ),
        )
        return json.loads(response.text)

    def match(self, pdf_sender_name: str) -> dict:
        pdf_sender_name = str(pdf_sender_name).strip()

        # 1. فحص الذاكرة المؤقتة (Cache)
        if pdf_sender_name in self.cache:
            res = dict(self.cache[pdf_sender_name])
            if "match_type" not in res:
                res["match_type"] = "exact" if res.get("note") == "تطابق تام" else "ai"
            return res

        norm_s = normalize_arabic(pdf_sender_name)

        # 2. المرحلة 1: تطابق تام بعد المعالجة
        if not self.df_guide.empty:
            exact = self.df_guide[self.df_guide["norm_name"] == norm_s]
            if len(exact) == 1:
                r = exact.iloc[0]
                res = {
                    "excel_name": r["wehda_hesabia"],
                    "moasase_no": str(r["moasase_no"]),
                    "moasase_no_main": str(r["moasase_no_main"]),
                    "note": "تطابق تام",
                    "match_type": "exact",
                }
                self.cache[pdf_sender_name] = res
                self.save_cache()
                return res

            # 3. المرحلة 2: تطابق احتواء نصي وحيد
            contains = self.df_guide[
                self.df_guide["norm_name"].apply(
                    lambda x: (norm_s in x or x in norm_s) if (x and len(x) > 5) else False
                )
            ]
            if len(contains) == 1:
                r = contains.iloc[0]
                res = {
                    "excel_name": r["wehda_hesabia"],
                    "moasase_no": str(r["moasase_no"]),
                    "moasase_no_main": str(r["moasase_no_main"]),
                    "note": "تطابق تام (احتواء فريد)",
                    "match_type": "substring",
                }
                self.cache[pdf_sender_name] = res
                self.save_cache()
                return res

            # 4. المرحلة 3: تجميع أقرب المرشحين واستدعاء الذكاء الاصطناعي
            stop_words = {
                "مستشفي", "اداره", "مديريه", "منطقه", "الشئون", "الصحيه",
                "العامه", "هيئه", "التامين", "الصحي", "جامعه", "كليه",
                "مركز", "الطبيه", "المركزي", "العام",
            }
            words = [w for w in norm_s.split() if len(w) > 3 and w not in stop_words]
            candidates = pd.DataFrame()
            if words:
                pattern = "|".join([re.escape(w) for w in words])
                candidates = self.df_guide[
                    self.df_guide["norm_name"].str.contains(pattern, na=False)
                ].head(25)

            if len(candidates) < 5:
                close_names = get_close_matches(
                    norm_s, self.df_guide["norm_name"].tolist(), n=15, cutoff=0.35
                )
                fuzzy_candidates = self.df_guide[self.df_guide["norm_name"].isin(close_names)]
                candidates = pd.concat([candidates, fuzzy_candidates]).drop_duplicates(subset=["moasase_no"]).head(30)

            try:
                ai_res = self.ask_ai_agent(pdf_sender_name, candidates)
                res = {
                    "excel_name": ai_res["matched_name"],
                    "moasase_no": str(ai_res["moasase_no"]),
                    "moasase_no_main": str(ai_res["moasase_no_main"]),
                    "note": ai_res["note"],
                    "match_type": "ai",
                }
                self.cache[pdf_sender_name] = res
                self.save_cache()
                return res
            except Exception as e:
                # Fallback if AI call fails
                return {
                    "excel_name": "غير محدد",
                    "moasase_no": "0",
                    "moasase_no_main": "0",
                    "note": f"تعذر المطابقة آلياً: {str(e)}",
                    "match_type": "ai",
                }

        return {
            "excel_name": "غير محدد",
            "moasase_no": "0",
            "moasase_no_main": "0",
            "note": "الدليل المرجعي فارغ أو غير موجود",
            "match_type": "ai",
        }

    def override_cache(self, raw_sender: str, excel_name: str, moasase_no: str, moasase_no_main: str, note: str = "تعديل واعتماد يدوي"):
        self.cache[raw_sender] = {
            "excel_name": excel_name,
            "moasase_no": str(moasase_no),
            "moasase_no_main": str(moasase_no_main),
            "note": note,
            "match_type": "manual",
        }
        self.save_cache()

    def search_guide(self, query: str, limit: int = 25) -> List[Dict[str, Any]]:
        if self.df_guide.empty or not query:
            return self.df_guide.head(limit)[["wehda_hesabia", "moasase_no", "moasase_no_main"]].to_dict(orient="records")

        q_clean = normalize_arabic(query.strip())
        q_raw = query.strip()

        # Search by code or by name
        mask = (
            self.df_guide["norm_name"].str.contains(re.escape(q_clean), na=False) |
            self.df_guide["wehda_hesabia"].str.contains(re.escape(q_raw), na=False) |
            self.df_guide["moasase_no"].str.contains(re.escape(q_raw), na=False) |
            self.df_guide["moasase_no_main"].str.contains(re.escape(q_raw), na=False)
        )
        matches = self.df_guide[mask].head(limit)
        return matches[["wehda_hesabia", "moasase_no", "moasase_no_main"]].to_dict(orient="records")

