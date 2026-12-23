import React, { useState, useEffect } from 'react';
import { 
  History, 
  Download, 
  Trash2, 
  ExternalLink, 
  Calendar, 
  FileText, 
  Layers, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  RefreshCw
} from 'lucide-react';
import { fetchJobs, deleteJob, getExcelExportUrl } from '../api/client';

export default function HistoryView({ onSelectJob }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadJobs();
  }, []);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const data = await fetchJobs();
      setJobs(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, title) => {
    if (!window.confirm(`هل أنت متأكد من حذف العملية "${title}" رقم #${id} نهائياً؟`)) {
      return;
    }
    try {
      await deleteJob(id);
      setJobs((prev) => prev.filter((j) => j.id !== id));
    } catch (err) {
      alert(err.message || 'فشل حذف العملية.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <History className="w-6 h-6 text-blue-600" />
            <span>سجل العمليات والأرشيف المحاسبي</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            استعراض كافة كشوف الحسابات السابقة التي تمت معالجتها، مع إمكانية مراجعتها وإعادة تنزيل تقاريرها بأي وقت.
          </p>
        </div>

        <button
          onClick={loadJobs}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>تحديث السجل</span>
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-3" />
          <p className="text-xs text-slate-500 font-semibold">جاري تحميل سجل العمليات...</p>
        </div>
      ) : jobs.length === 0 ? (
        <div className="bg-white rounded-2xl p-16 text-center border border-slate-200 shadow-xs">
          <Layers className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">لا يوجد سجل عمليات حتى الآن</h3>
          <p className="text-xs text-slate-400 mt-1">
            عند رفع ومعالجة أول كشف حساب، سيظهر في هذا السجل التاريخي تلقائياً.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                  <th className="py-3.5 px-4 text-center w-12">#</th>
                  <th className="py-3.5 px-4">عنوان العملية</th>
                  <th className="py-3.5 px-4 text-center">تاريخ المعالجة</th>
                  <th className="py-3.5 px-4 text-center">الملفات</th>
                  <th className="py-3.5 px-4 text-center">عدد العمليات</th>
                  <th className="py-3.5 px-4 text-left">إجمالي المبالغ (ج.م)</th>
                  <th className="py-3.5 px-4 text-center">الحالة</th>
                  <th className="py-3.5 px-4 text-center w-36">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-400">
                      {job.id}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {job.title}
                    </td>
                    <td className="py-3.5 px-4 text-center text-slate-500 font-mono text-[11px]">
                      {job.created_at ? new Date(job.created_at).toLocaleString('ar-EG') : '-'}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                        <FileText className="w-3 h-3 text-slate-400" />
                        <span>{job.total_files} كشوفات</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-800 font-mono">
                      {job.total_transactions}
                    </td>
                    <td className="py-3.5 px-4 text-left font-mono font-bold text-blue-900 dir-ltr">
                      {job.total_credit?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {job.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>مكتمل</span>
                        </span>
                      ) : job.status === 'failed' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                          <AlertCircle className="w-3 h-3 text-rose-600" />
                          <span>فشل</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                          <Loader2 className="w-3 h-3 animate-spin text-amber-600" />
                          <span>قيد المعالجة</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectJob(job.id)}
                          className="p-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                          title="فتح للمراجعة والتدقيق"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                        {job.has_excel && (
                          <a
                            href={getExcelExportUrl(job.id)}
                            download
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
                            title="تحميل ملف الإكسيل النهائي"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(job.id, job.title)}
                          className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                          title="حذف العملية"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}

