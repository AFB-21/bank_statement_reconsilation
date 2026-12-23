import os
from pathlib import Path
from dotenv import load_dotenv

# تنظيف المتغيرات السحابية لمنع تعارض الحسابات
for env_var in [
    "GOOGLE_APPLICATION_CREDENTIALS",
    "GCLOUD_PROJECT",
    "GOOGLE_CLOUD_PROJECT",
]:
    os.environ.pop(env_var, None)

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

UPLOAD_DIR = BASE_DIR / "uploads"
EXPORT_DIR = BASE_DIR / "exports"
UPLOAD_DIR.mkdir(exist_ok=True)
EXPORT_DIR.mkdir(exist_ok=True)

DEFAULT_GUIDE_PATH = BASE_DIR / "الوحدات الحسابية و اكوادها المؤسسية.xlsx"
CACHE_FILE_PATH = BASE_DIR / "unit_aliases_cache.json"
DATABASE_URL = f"sqlite:///{BASE_DIR / 'reconciliation.db'}"

MODEL_NAME = "gemini-3.5-flash-lite"
FALLBACK_MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite"]

def get_api_key() -> str:
    return (os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or "").strip()

def set_api_key(key: str):
    os.environ["GEMINI_API_KEY"] = key.strip()
    # Update or append to .env
    env_file = BASE_DIR / ".env"
    lines = []
    found = False
    if env_file.exists():
        with open(env_file, "r", encoding="utf-8") as f:
            lines = f.readlines()
        for idx, line in enumerate(lines):
            if line.strip().startswith("GEMINI_API_KEY="):
                lines[idx] = f"GEMINI_API_KEY={key.strip()}\n"
                found = True
                break
    if not found:
        lines.append(f"GEMINI_API_KEY={key.strip()}\n")
    with open(env_file, "w", encoding="utf-8") as f:
        f.writelines(lines)

