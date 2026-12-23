import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  Key, 
  Database, 
  Save, 
  Trash2, 
  CheckCircle2, 
  ShieldCheck, 
  AlertCircle, 
  Loader2, 
  Search,
  Cpu,
  Archive
} from 'lucide-react';
import { fetchSettings, updateApiKey, fetchCacheList, deleteCacheItem } from '../api/client';

export default function SettingsView({ settings, onSettingsUpdated }) {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [keySuccess, setKeySuccess] = useState(null);

  const [cacheItems, setCacheItems] = useState([]);
  const [cacheTotal, setCacheTotal] = useState(0);
  const [cachePage, setCachePage] = useState(1);
  const [cacheSearch, setCacheSearch] = useState('');
  const [cacheLoading, setCacheLoading] = useState(false);

  useEffect(() => {
    loadCache(1, '');
  }, []);

  const loadCache = async (page = 1, search = '') => {
    setCacheLoading(true);
    try {
      const data = await fetchCacheList(search, page);
      setCacheItems(data.items || []);
      setCacheTotal(data.total || 0);
      setCachePage(data.page || 1);
    } catch (err) {
      console.error(err);
    } finally {
      setCacheLoading(false);
    }
  };

  const handleSaveApiKey = async (e) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;

    setSavingKey(true);
    setKeySuccess(null);
    try {
      const res = await updateApiKey(apiKeyInput.trim());
      setKeySuccess(res.message);
      setApiKeyInput('');
      if (onSettingsUpdated) onSettingsUpdated();
    } catch (err) {
      alert(err.message || 'فشل تحديث المفتاح');
    } finally {
      setSavingKey(false);
    }
  };

  const handleDeleteCache = async (senderPdf) => {
    if (!window.confirm(`هل أنت متأكد من حذف المطابقة لـ "${senderPdf}" من الذاكرة المؤقتة؟`)) {
      return;
    }
    try {
      await deleteCacheItem(senderPdf);
      await loadCache(cachePage, cacheSearch);
      if (onSettingsUpdated) onSettingsUpdated();
    } catch (err) {
      alert(err.message || 'فشل حذف العنصر.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-8">
      
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
          <Settings className="w-6 h-6 text-blue-600" />
          <span>إعدادات النظام والذاكرة المؤقتة</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          إدارة مفاتيح الذكاء الاصطناعي (Google Gemini)، ومراجعة الذاكرة المؤقتة لأسماء الجهات المطابقة.
        </p>
      </div>

      {/* API Key Configuration Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-7">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Key className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              مفتاح Google Gemini API Key
            </h3>
            <p className="text-xs text-slate-500">
              المفتاح المستخدم في فك جداول الـ PDF واستدعاء نماذج الذكاء الاصطناعي للمطابقة
            </p>
          </div>
        </div>

        <div className="mb-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
          <span className="text-slate-600 font-semibold">حالة المفتاح الحالية:</span>
          {settings?.has_api_key ? (
            <div className="flex items-center gap-2 font-mono text-emerald-800 font-bold bg-emerald-50 px-3 py-1 rounded-md border border-emerald-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>{settings.masked_api_key}</span>
            </div>
          ) : (
            <span className="text-rose-700 font-bold bg-rose-50 px-3 py-1 rounded-md border border-rose-200">
              غير مضبوط (مطلوب)
            </span>
          )}
        </div>

        {keySuccess && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{keySuccess}</span>
          </div>
        )}

        <form onSubmit={handleSaveApiKey} className="flex gap-3">
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="الصق مفتاح API الجديد هنا (يبدأ بـ AIzaSy...)"
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={savingKey || !apiKeyInput.trim()}
            className="flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs shadow-sm transition disabled:opacity-40 cursor-pointer"
          >
            {savingKey ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>حفظ وتفعيل</span>
          </button>
        </form>
      </div>

      {/* Model Specs Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-7">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              نماذج الذكاء الاصطناعي وسياسة التحمل (Resilience)
            </h3>
            <p className="text-xs text-slate-500">
              التبديل التلقائي الذكي لتفادي انقطاعات الخدمة وحدود الحصة المجانية
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-slate-500 font-semibold block mb-1">النموذج الافتراضي الأساسي:</span>
            <span className="font-mono font-bold text-slate-900 text-sm">gemini-3.5-flash-lite</span>
            <p className="text-[11px] text-slate-500 mt-1">سريع وخفيف وذو حصة طلبات يومية واسعة جداً.</p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-slate-500 font-semibold block mb-1">النموذج البديل التلقائي (Fallback):</span>
            <span className="font-mono font-bold text-slate-900 text-sm">gemini-3.5-flash</span>
            <p className="text-[11px] text-slate-500 mt-1">يتم التبديل إليه فورياً في حال استنفاد الحصة أو ضغط السيرفرات (429 / 503).</p>
          </div>
        </div>
      </div>

      {/* Cache Manager Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                الذاكرة المؤقتة لأسماء الوحدات (Unit Aliases Cache)
              </h3>
              <p className="text-xs text-slate-500">
                تحتوي على <b>{cacheTotal}</b> مطابقة محفوظة تسرّع المعالجة وتمنع استهلاك الحصص
              </p>
            </div>
          </div>
        </div>

        {/* Search Cache */}
        <div className="relative mb-4">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-2.5" />
          <input
            type="text"
            value={cacheSearch}
            onChange={(e) => {
              setCacheSearch(e.target.value);
              loadCache(1, e.target.value);
            }}
            placeholder="بحث في أسماء الجهات أو الأكواد المحفوظة في الكاش..."
            className="w-full pr-10 pl-4 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
          />
        </div>

        {/* Cache Table */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto max-h-[360px]">
            <table className="w-full text-right border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-100 z-10 shadow-xs">
                <tr className="text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                  <th className="py-2.5 px-3">الاسم الوارد بالكشف (PDF)</th>
                  <th className="py-2.5 px-3">الاسم المعتمد بالدليل</th>
                  <th className="py-2.5 px-3 text-center">الكود الفرعي</th>
                  <th className="py-2.5 px-3 text-center">الكود الرئيسي</th>
                  <th className="py-2.5 px-3 text-center w-14">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cacheLoading ? (
                  <tr>
                    <td colSpan="5" className="py-8 text-center text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-blue-600" />
                      <span>جاري تحميل بيانات الكاش...</span>
                    </td>
                  </tr>
                ) : cacheItems.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-8 text-center text-slate-400">
                      لا توجد عناصر تطابق معايير البحث.
                    </td>
                  </tr>
                ) : (
                  cacheItems.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition">
                      <td className="py-2 px-3 font-semibold text-slate-800">
                        {item.sender_pdf}
                      </td>
                      <td className="py-2 px-3 font-bold text-blue-900">
                        {item.excel_name}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-bold text-slate-700">
                        {item.moasase_no}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-slate-500">
                        {item.moasase_no_main}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteCache(item.sender_pdf)}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title="حذف هذه المطابقة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

    </div>
  );
}

