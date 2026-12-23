import React, { useState, useEffect } from 'react';
import { Search, X, Check, Building2, Hash, AlertCircle, Loader2 } from 'lucide-react';
import { searchGuide } from '../api/client';

export default function OverrideModal({ transaction, onClose, onSave }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState(null);
  const [customNote, setCustomNote] = useState('تعديل واعتماد يدوي بواسطة المحاسب');
  const [saving, setSaving] = useState(false);

  // Prepopulate query with sender name cleaned
  useEffect(() => {
    if (transaction) {
      const initialSearch = transaction.sender_pdf || '';
      setQuery(initialSearch);
      performSearch(initialSearch);
    }
  }, [transaction]);

  const performSearch = async (searchTerm) => {
    if (!searchTerm.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const data = await searchGuide(searchTerm, 30);
      setResults(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleQueryChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    const timeout = setTimeout(() => {
      performSearch(val);
    }, 250);
    return () => clearTimeout(timeout);
  };

  const handleConfirm = async () => {
    if (!selectedUnit) {
      alert('يرجى اختيار وحدة حسابية من القائمة أولاً.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        excel_name: selectedUnit.wehda_hesabia,
        moasase_no: selectedUnit.moasase_no,
        moasase_no_main: selectedUnit.moasase_no_main,
        note: customNote,
      });
      onClose();
    } catch (err) {
      alert(err.message || 'فشل حفظ التعديل.');
    } finally {
      setSaving(false);
    }
  };

  if (!transaction) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 sm:p-7 animate-in fade-in zoom-in duration-150 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              تعديل ومطابقة الوحدة الحسابية
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              اختيار الوحدة الرسمية وتعيين أكوادها المؤسسية في الدليل وحفظها في الكاش الدائم
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Transaction Context */}
        <div className="my-4 p-3.5 rounded-xl bg-blue-50/60 border border-blue-100 text-xs text-blue-900">
          <div className="font-semibold text-slate-700 mb-1">البيانات الواردة في كشف الحساب:</div>
          <div className="grid grid-cols-2 gap-2 text-slate-800">
            <div>
              <span className="text-slate-500">اسم الراسل (PDF): </span>
              <b className="text-blue-900 font-bold">{transaction.sender_pdf}</b>
            </div>
            <div>
              <span className="text-slate-500">المبلغ: </span>
              <b>{transaction.credit?.toLocaleString('ar-EG', { minimumFractionDigits: 2 })} ج.م</b>
            </div>
            <div>
              <span className="text-slate-500">رقم المدفوعة: </span>
              <span className="font-mono">{transaction.gp}</span>
            </div>
            <div>
              <span className="text-slate-500">المطابقة الحالية: </span>
              <span>{transaction.excel_name} ({transaction.moasase_no})</span>
            </div>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative mb-3">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
          <input
            type="text"
            value={query}
            onChange={handleQueryChange}
            placeholder="ابحث باسم الوحدة الحسابية أو الكود المؤسسي..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            autoFocus
          />
        </div>

        {/* Search Results List */}
        <div className="flex-1 overflow-y-auto min-h-[220px] max-h-[300px] border border-slate-200 rounded-xl divide-y divide-slate-100 bg-slate-50/50">
          {loading ? (
            <div className="flex items-center justify-center h-40 text-slate-400 text-xs gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>جاري البحث في الدليل المرجعي...</span>
            </div>
          ) : results.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-slate-400 text-xs">
              <AlertCircle className="w-6 h-6 mb-1 text-slate-300" />
              <span>لم يتم العثور على نتائج تطابق "{query}"</span>
            </div>
          ) : (
            results.map((unit, idx) => {
              const isSelected = selectedUnit?.moasase_no === unit.moasase_no;
              return (
                <div
                  key={idx}
                  onClick={() => setSelectedUnit(unit)}
                  className={`p-3 transition cursor-pointer flex items-center justify-between text-xs ${
                    isSelected
                      ? 'bg-blue-100/70 border-r-4 border-r-blue-700'
                      : 'hover:bg-white bg-white/70'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-blue-600" />
                      <span>{unit.wehda_hesabia}</span>
                    </div>
                    <div className="flex items-center gap-4 text-slate-500 text-[11px] font-mono">
                      <span>الفرعي: <b>{unit.moasase_no}</b></span>
                      <span>الرئيسي: <b>{unit.moasase_no_main}</b></span>
                    </div>
                  </div>

                  {isSelected && (
                    <div className="w-6 h-6 rounded-full bg-blue-700 text-white flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Note input */}
        <div className="mt-3">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            ملاحظة التعديل المحاسبي (ستظهر في تقرير الإكسيل):
          </label>
          <input
            type="text"
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-1 focus:ring-blue-500 outline-none"
          />
        </div>

        {/* Footer Actions */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
          <div className="text-[11px] text-slate-500">
            {selectedUnit ? (
              <span className="text-emerald-700 font-semibold">
                تم اختيار: {selectedUnit.wehda_hesabia}
              </span>
            ) : (
              'اختر الوحدة المناسبة من القائمة أعلاه'
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={!selectedUnit || saving}
              className={`flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold text-white shadow-sm transition cursor-pointer ${
                !selectedUnit || saving
                  ? 'bg-slate-300 cursor-not-allowed'
                  : 'bg-blue-700 hover:bg-blue-800'
              }`}
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري الحفظ...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>اعتماد وتحديث الكاش</span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

