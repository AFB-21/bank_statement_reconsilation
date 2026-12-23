import React, { useState, useEffect, useRef } from 'react';
import { 
  BookOpen, 
  Search, 
  Upload, 
  Building2, 
  CheckCircle2, 
  Loader2, 
  FileSpreadsheet,
  ChevronRight,
  ChevronLeft
} from 'lucide-react';
import { fetchGuideStats, fetchGuideList, uploadGuideExcel } from '../api/client';

export default function GuideView() {
  const [stats, setStats] = useState(null);
  const [units, setUnits] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(null);

  const fileInputRef = useRef(null);

  useEffect(() => {
    loadStats();
    loadUnits(1, '');
  }, []);

  const loadStats = async () => {
    try {
      const data = await fetchGuideStats();
      setStats(data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadUnits = async (p = 1, s = '') => {
    setLoading(true);
    try {
      const res = await fetchGuideList(p, 50, s);
      setUnits(res.items || []);
      setTotal(res.total || 0);
      setPage(res.page || 1);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearch(val);
    setPage(1);
    loadUnits(1, val);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      alert('يرجى اختيار ملف إكسيل بصيغة .xlsx فقط.');
      return;
    }

    setUploading(true);
    setUploadSuccess(null);
    try {
      const res = await uploadGuideExcel(file);
      setUploadSuccess(res.message);
      await loadStats();
      await loadUnits(1, search);
    } catch (err) {
      alert(err.message || 'فشل رفع ملف الدليل.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const totalPages = Math.ceil(total / 50) || 1;

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-blue-600" />
            <span>دليل الوحدات الحسابية والأكواد المؤسسية</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            الدليل الحكومي الرسمي المعتمد لمطابقة الجهات وتعيين الأكواد الفرعية والرئيسية.
          </p>
        </div>

        {/* Upload Guide Button */}
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx"
            className="hidden"
            onChange={handleFileUpload}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs shadow-md transition cursor-pointer"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري معالجة وتحديث الدليل...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>تحديث ملف الدليل (.xlsx)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {uploadSuccess && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2 text-xs font-semibold animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{uploadSuccess}</span>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 block mb-1">
            إجمالي الوحدات الحسابية المسجلة
          </span>
          <div className="text-xl font-black text-slate-900 tracking-tight">
            {stats?.total_units || 0}
            <span className="text-xs font-semibold text-slate-500 mr-1.5">جهة حكومية</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 block mb-1">
            حالة الدليل في الذاكرة
          </span>
          <div className="text-sm font-bold text-emerald-700 flex items-center gap-1.5 mt-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>محمل وجاهز للمطابقة اللحظية</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 block mb-1">
            ملف الإكسيل النشط
          </span>
          <div className="text-xs font-mono text-slate-700 truncate mt-1" title={stats?.file_path}>
            الوحدات الحسابية و اكوادها المؤسسية.xlsx
          </div>
        </div>
      </div>

      {/* Search Input */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs mb-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={handleSearchChange}
            placeholder="بحث فوري في الدليل باسم الوحدة أو الكود المؤسسي الفرعي أو الرئيسي..."
            className="w-full pr-10 pl-4 py-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
          />
        </div>
      </div>

      {/* Guide Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                <th className="py-3.5 px-4 text-center w-14">م</th>
                <th className="py-3.5 px-4">اسم الوحدة الحسابية المعتمد</th>
                <th className="py-3.5 px-4 text-center">الكود المؤسسي الفرعي</th>
                <th className="py-3.5 px-4 text-center">الكود المؤسسي الرئيسي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan="4" className="py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
                    <span>جاري تحميل قائمة الوحدات...</span>
                  </td>
                </tr>
              ) : units.length === 0 ? (
                <tr>
                  <td colSpan="4" className="py-12 text-center text-slate-400">
                    لا توجد وحدات تطابق معايير البحث.
                  </td>
                </tr>
              ) : (
                units.map((u, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-4 text-center font-mono text-slate-400 text-[11px]">
                      {(page - 1) * 50 + idx + 1}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>{u.wehda_hesabia}</span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-blue-800">
                      {u.moasase_no}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-600">
                      {u.moasase_no_main}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <div>
            إجمالي النتائج: <b>{total}</b> وحدة (صفحة <b>{page}</b> من <b>{totalPages}</b>)
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (page > 1) {
                  const p = page - 1;
                  setPage(p);
                  loadUnits(p, search);
                }
              }}
              disabled={page <= 1}
              className="p-1.5 rounded-lg border border-slate-300 disabled:opacity-40 hover:bg-white cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                if (page < totalPages) {
                  const p = page + 1;
                  setPage(p);
                  loadUnits(p, search);
                }
              }}
              disabled={page >= totalPages}
              className="p-1.5 rounded-lg border border-slate-300 disabled:opacity-40 hover:bg-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}

