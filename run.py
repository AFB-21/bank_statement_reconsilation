import sys
import os
import time
import webbrowser
import threading
import uvicorn

def open_browser():
    time.sleep(1.5)
    url = "http://127.0.0.1:8000"
    print(f"\n🌐 فتح واجهة النظام في المتصفح تلقائياً: {url}\n")
    webbrowser.open(url)

def main():
    print("=" * 65)
    print(" 🏦 نظام المطابقة والتحليل الذكي لكشوف الحسابات الحكومية (e-Finance)")
    print("=" * 65)
    print("🚀 جاري تشغيل خادم الويب...")
    print("📍 العنوان المحلي: http://127.0.0.1:8000")
    print("📖 وثائق الـ API: http://127.0.0.1:8000/docs")
    print("⏹️  للإيقاف: اضغط Ctrl + C في هذه النافذة")
    print("=" * 65 + "\n")

    # Open browser automatically in a separate thread
    threading.Thread(target=open_browser, daemon=True).start()

    # Start FastAPI server via uvicorn
    uvicorn.run(
        "backend.main:app",
        host="127.0.0.1",
        port=8000,
        log_level="info",
        reload=False
    )

if __name__ == "__main__":
    main()

