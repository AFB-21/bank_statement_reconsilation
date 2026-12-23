import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, 
  AlertTriangle, 
  Edit3, 
  Download, 
  Search, 
  Filter, 
  Sparkles, 
  FileSpreadsheet, 
  Building2,
  Calendar,
  Layers,
  ArrowUpDown,
  Check,
  RefreshCw,
  PlusCircle,
  Trash2
} from 'lucide-react';
import { 
  fetchJobs, 
  fetchJobDetails, 
  overrideTransaction, 
  addTransaction, 
  deleteTransaction, 
  getExcelExportUrl 
} from '../api/client';
import OverrideModal from './OverrideModal';
import AddTransactionModal from './AddTransactionModal';

export default function ReviewView({ activeJobId, onSelectJob }) {
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(activeJobId || null);
  const [jobData, setJobData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all', 'ai', 'exact', 'manual'
  const [modalTransaction, setModalTransaction] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Load jobs list
  useEffect(() => {
    loadJobs();
  }, []);

  // When activeJobId changes from parent
  useEffect(() => {
    if (activeJobId) {
      setSelectedJobId(activeJobId);
    }
  }, [activeJobId]);

  // Load specific job data when selectedJobId changes
  useEffect(() => {
    if (selectedJobId) {
      loadJobDetails(selectedJobId);
    }
  }, [selectedJobId]);

  const loadJobs = async () => {
    try {
      const data = await fetchJobs();
      setJobs(data);
      if (!selectedJobId && data.length > 0) {
        setSelectedJobId(data[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadJobDetails = async (id) => {
    setLoading(true);
    try {
      const data = await fetchJobDetails(id);
      setJobData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleOverrideSave = async (overridePayload) => {
    if (!jobData || !modalTransaction) return;

    try {
      const res = await overrideTransaction(jobData.id, modalTransaction.id, overridePayload);
      
      // Update local transactions list
      const updatedTxs = jobData.transactions.map((t) => {
        if (t.id === modalTransaction.id) {
          return {
            ...t,
            excel_name: overridePayload.excel_name,
            moasase_no: overridePayload.moasase_no,
            moasase_no_main: overridePayload.moasase_no_main,
            note: overridePayload.note,
            match_type: 'manual',
            is_overridden: true,
          };
        }
        return t;
      });

      // Recalculate stats
      const exactCount = updatedTxs.filter((t) => t.match_type in ['exact', 'substring']).length;
      const aiCount = updatedTxs.filter((t) => t.match_type === 'ai' && !t.is_overridden).length;
      const overriddenCount = updatedTxs.filter((t) => t.is_overridden || t.match_type === 'manual').length;

      setJobData({
        ...jobData,
        transactions: updatedTxs,
        stats: {
          exact_matches: exactCount,
          ai_matches: aiCount,
          overridden_matches: overriddenCount,
        }
      });

      showToast('تم اعتماد التعديل وتحديث الكاش وملف الإكسيل بنجاح.');
    } catch (err) {
      alert(err.message || 'حدث خطأ أثناء حفظ التعديل.');
    }
  };

  const handleAddTransactionSave = async (newTxPayload) => {
    if (!jobData) return;
    try {
      const res = await addTransaction(jobData.id, newTxPayload);
      const addedTx = res.transaction;
      const updatedTxs = [addedTx, ...(jobData.transactions || [])];

      // Recalculate stats
      const exactCount = updatedTxs.filter((t) => t.match_type in ['exact', 'substring']).length;
      const aiCount = updatedTxs.filter((t) => t.match_type === 'ai' && !t.is_overridden).length;
      const overriddenCount = updatedTxs.filter((t) => t.is_overridden || t.match_type === 'manual').length;

      setJobData({
        ...jobData,
        total_transactions: res.job_stats?.total_transactions ?? updatedTxs.length,
        total_credit: res.job_stats?.total_credit ?? updatedTxs.reduce((acc, t) => acc + (t.credit || 0), 0),
        transactions: updatedTxs,
        stats: {
          exact_matches: exactCount,
          ai_matches: aiCount,
          overridden_matches: overriddenCount,
        }
      });

      showToast('تمت إضافة الحركة بنجاح وتحديث الإجماليات وملف الإكسيل.');
    } catch (err) {
      alert(err.message || 'فشلت إضافة الحركة.');
    }
  };

  const handleDeleteTransaction = async (tx) => {
    if (!jobData) return;
    const formattedAmount = (tx.credit || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2 });
    if (!window.confirm(`هل أنت متأكد من حذف هذه الحركة؟\nالمبلغ: ${formattedAmount} ج.م\nالجهة: ${tx.sender_pdf}`)) {
      return;
    }

    try {
      const res = await deleteTransaction(jobData.id, tx.id);
      const updatedTxs = (jobData.transactions || []).filter((t) => t.id !== tx.id);

      // Recalculate stats
      const exactCount = updatedTxs.filter((t) => t.match_type in ['exact', 'substring']).length;
      const aiCount = updatedTxs.filter((t) => t.match_type === 'ai' && !t.is_overridden).length;
      const overriddenCount = updatedTxs.filter((t) => t.is_overridden || t.match_type === 'manual').length;

      setJobData({
        ...jobData,
        total_transactions: res.job_stats?.total_transactions ?? updatedTxs.length,
        total_credit: res.job_stats?.total_credit ?? updatedTxs.reduce((acc, t) => acc + (t.credit || 0), 0),
        transactions: updatedTxs,
        stats: {
          exact_matches: exactCount,
          ai_matches: aiCount,
          overridden_matches: overriddenCount,
        }
      });

      showToast('تم حذف الحركة بنجاح وتحديث الإجماليات وملف الإكسيل.');
    } catch (err) {
      alert(err.message || 'فشل حذف الحركة.');
    }
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Filter and search transactions
  const filteredTransactions = (jobData?.transactions || []).filter((tx) => {
    // Filter Type
    if (filterType === 'ai') {
      if (tx.match_type !== 'ai' || tx.is_overridden) return false;
    } else if (filterType === 'exact') {
      if (tx.match_type !== 'exact' && tx.match_type !== 'substring') return false;
    } else if (filterType === 'manual') {
      if (!tx.is_overridden && tx.match_type !== 'manual') return false;
    }

    // Search query
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const inSender = (tx.sender_pdf || '').toLowerCase().includes(q);
      const inExcel = (tx.excel_name || '').toLowerCase().includes(q);
      const inGp = (tx.gp || '').toLowerCase().includes(q);
      const inSubCode = (tx.moasase_no || '').toLowerCase().includes(q);
      const inMainCode = (tx.moasase_no_main || '').toLowerCase().includes(q);
      return inSender || inExcel || inGp || inSubCode || inMainCode;
    }

    return true;
  });

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-bottom duration-200">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header & Job Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>مراجعة واعتماد كشف الحساب</span>
            {jobData && (
              <span className="text-xs bg-blue-100 text-blue-800 font-bold px-2.5 py-0.5 rounded-full">
                عملية #{jobData.id}
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            فحص وتدقيق نتائج المطابقة، إمكانية تعديل الوحدة الحسابية، وتصدير التقرير التنفيذي النهائي.
          </p>
        </div>

        {/* Job Selector Dropdown */}
        <div className="flex items-center gap-3">
          <label className="text-xs font-bold text-slate-600 shrink-0">اختيار العملية:</label>
          <select
            value={selectedJobId || ''}
            onChange={(e) => {
              const newId = Number(e.target.value);
              setSelectedJobId(newId);
              if (onSelectJob) onSelectJob(newId);
            }}
            className="px-3 py-2 bg-white rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                #{j.id} - {j.title} ({new Date(j.created_at).toLocaleDateString('ar-EG')})
              </option>
            ))}
          </select>
          <button
            onClick={() => loadJobDetails(selectedJobId)}
            className="p-2 rounded-xl bg-white border border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
            title="تحديث البيانات"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
          <div className="w-8 h-8 mx-auto border-3 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs text-slate-500 font-semibold">جاري تحميل بيانات كشف الحساب...</p>
        </div>
      ) : !jobData ? (
        <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
          <Layers className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">لا توجد عمليات سابقة</h3>
          <p className="text-xs text-slate-400 mt-1">ابدأ برفع كشف حساب جديد من التبويب الأول.</p>
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 mb-6">
            
            {/* Total Credit */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 block mb-1">
                إجمالي المبالغ الدائنة
              </span>
              <div className="text-lg font-black text-blue-900 tracking-tight">
                {jobData.total_credit?.toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                <span className="text-xs font-semibold text-slate-500 mr-1.5">ج.م</span>
              </div>
            </div>

            {/* Total Transactions */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 block mb-1">
                عدد العمليات المستخرجة
              </span>
              <div className="text-lg font-black text-slate-900 tracking-tight">
                {jobData.total_transactions}
                <span className="text-xs font-semibold text-slate-500 mr-1.5">حركة دائنة</span>
              </div>
            </div>

            {/* Exact Matches */}
            <div className="bg-emerald-50/60 p-4 rounded-2xl border border-emerald-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold text-emerald-800">
                  تطابق تام ومباشر
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-lg font-black text-emerald-900 tracking-tight">
                {jobData.stats?.exact_matches || 0}
                <span className="text-xs font-semibold text-emerald-700 mr-1.5">وحدة</span>
              </div>
            </div>

            {/* AI Matches */}
            <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold text-amber-900">
                  مطابقة الذكاء الاصطناعي
                </span>
                <Sparkles className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-lg font-black text-amber-950 tracking-tight">
                {jobData.stats?.ai_matches || 0}
                <span className="text-xs font-semibold text-amber-800 mr-1.5">بحاجة لمراجعة</span>
              </div>
            </div>

            {/* Manual Overridden */}
            <div className="bg-blue-50/70 p-4 rounded-2xl border border-blue-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold text-blue-900">
                  تعديل واعتماد يدوي
                </span>
                <Edit3 className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-lg font-black text-blue-950 tracking-tight">
                {jobData.stats?.overridden_matches || 0}
                <span className="text-xs font-semibold text-blue-800 mr-1.5">معدلة</span>
              </div>
            </div>

          </div>

          {/* Action Toolbar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs mb-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث برقم GP، اسم الوحدة، الكود المؤسسي..."
                className="w-full pr-10 pl-4 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
              <button
                onClick={() => setFilterType('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  filterType === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                الكل ({jobData.transactions?.length || 0})
              </button>

              <button
                onClick={() => setFilterType('ai')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  filterType === 'ai'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/60'
                }`}
              >
                <AlertTriangle className="w-3 h-3" />
                <span>بحاجة لمراجعة ({jobData.stats?.ai_matches || 0})</span>
              </button>

              <button
                onClick={() => setFilterType('exact')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  filterType === 'exact'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/60'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>تطابق تام ({jobData.stats?.exact_matches || 0})</span>
              </button>

              <button
                onClick={() => setFilterType('manual')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  filterType === 'manual'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200/60'
                }`}
              >
                <Edit3 className="w-3 h-3" />
                <span>تم التعديل ({jobData.stats?.overridden_matches || 0})</span>
              </button>
            </div>

            {/* Action Buttons: Add Transaction + Export Excel */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shadow-md shadow-blue-700/20 transition cursor-pointer shrink-0"
              >
                <PlusCircle className="w-4 h-4" />
                <span>إضافة حركة يدوياً</span>
              </button>

              <a
                href={getExcelExportUrl(jobData.id)}
                download
                className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-md shadow-emerald-700/20 transition cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>تحميل التقرير النهائي (Excel)</span>
              </a>
            </div>

          </div>

          {/* Interactive Transactions Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-800 text-white font-bold border-b border-slate-700 text-[11px]">
                    <th className="py-3.5 px-3 text-center w-10">م</th>
                    <th className="py-3.5 px-3 text-center">الصفحة</th>
                    <th className="py-3.5 px-3 text-center">التاريخ</th>
                    <th className="py-3.5 px-3 text-center">رقم المدفوعة (GP)</th>
                    <th className="py-3.5 px-3 text-left">المبلغ المحول (ج.م)</th>
                    <th className="py-3.5 px-4 min-w-[180px]">اسم الوحدة بالـ PDF</th>
                    <th className="py-3.5 px-4 min-w-[200px]">اسم الوحدة المطابق (بالإكسيل)</th>
                    <th className="py-3.5 px-3 text-center">الكود الفرعي</th>
                    <th className="py-3.5 px-3 text-center">الكود الرئيسي</th>
                    <th className="py-3.5 px-3 text-center">حالة المطابقة</th>
                    <th className="py-3.5 px-3 text-center w-28">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan="11" className="py-12 text-center text-slate-400">
                        لا توجد عمليات تطابق معايير البحث والفلترة الحالية.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((tx, idx) => {
                      const isAi = tx.match_type === 'ai' && !tx.is_overridden;
                      const isManual = tx.is_overridden || tx.match_type === 'manual';
                      const isExact = !isAi && !isManual;

                      return (
                        <tr
                          key={tx.id}
                          className={`transition ${
                            isAi
                              ? 'bg-amber-50/40 hover:bg-amber-50/70'
                              : isManual
                              ? 'bg-blue-50/30 hover:bg-blue-50/60'
                              : idx % 2 === 1
                              ? 'bg-slate-50/60 hover:bg-slate-100/60'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 px-3 text-center text-slate-400 font-mono text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-3 text-center text-slate-600 font-mono">
                            {tx.page}
                          </td>
                          <td className="py-3 px-3 text-center text-slate-600 font-mono text-[11px]">
                            {tx.date}
                          </td>
                          <td className="py-3 px-3 text-center font-mono font-semibold text-slate-700">
                            {tx.gp || '-'}
                          </td>
                          <td className="py-3 px-3 text-left font-mono font-bold text-slate-900 dir-ltr">
                            {tx.credit?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {tx.sender_pdf}
                          </td>
                          <td className="py-3 px-4 font-bold text-blue-950">
                            {tx.excel_name}
                          </td>
                          <td className="py-3 px-3 text-center font-mono font-bold text-blue-800">
                            {tx.moasase_no}
                          </td>
                          <td className="py-3 px-3 text-center font-mono text-slate-500">
                            {tx.moasase_no_main}
                          </td>
                          <td className="py-3 px-3 text-center">
                            {isManual ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                                <Check className="w-3 h-3 text-blue-600" />
                                <span>تعديل يدوي</span>
                              </span>
                            ) : isExact ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>تطابق تام</span>
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 cursor-help"
                                title={tx.note}
                              >
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                <span>ذكاء اصطناعي</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setModalTransaction(tx)}
                                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-bold text-[11px] border border-slate-200 transition cursor-pointer flex items-center justify-center gap-1"
                                title="تعديل ومطابقة الوحدة الحسابية"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>تعديل</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTransaction(tx)}
                                className="p-1 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 transition cursor-pointer flex items-center justify-center"
                                title="حذف هذه العملية"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Footer info */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <span>
                عرض <b>{filteredTransactions.length}</b> من أصل <b>{jobData.transactions?.length || 0}</b> عملية
              </span>
              <span className="text-[11px]">
                الأكواد المميزة بالأصفر تعتمد على استنتاج الذكاء الاصطناعي ويمكنك مراجعتها وتعديلها بنقرة واحدة.
              </span>
            </div>

          </div>
        </>
      )}

      {/* Override Modal */}
      {modalTransaction && (
        <OverrideModal
          transaction={modalTransaction}
          onClose={() => setModalTransaction(null)}
          onSave={handleOverrideSave}
        />
      )}

      {/* Add Transaction Modal */}
      {showAddModal && (
        <AddTransactionModal
          onClose={() => setShowAddModal(false)}
          onAdd={handleAddTransactionSave}
        />
      )}

    </div>
  );
}

