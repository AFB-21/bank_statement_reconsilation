import React, { useState } from 'react';
import { 
  X, 
  PlusCircle, 
  Search, 
  Building2, 
  Check, 
  Calendar, 
  Hash, 
  DollarSign, 
  FileText, 
  Loader2, 
  AlertCircle 
} from 'lucide-react';
import { searchGuide } from '../api/client';

export default function AddTransactionModal({ onClose, onAdd }) {
  const todayStr = new Date().toISOString().split('T')[0].replace(/-/g, '/');

  const [senderPdf, setSenderPdf] = useState('');
  const [guideQuery, setGuideQuery] = useState('');
  const [guideResults, setGuideResults] = useState([]);
  const [loadingGuide, setLoadingGuide] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState(null);

  const [credit, setCredit] = useState('');
  const [gp, setGp] = useState('');
  const [date, setDate] = useState(todayStr);
  const [page, setPage] = useState(1);
  const [note, setNote] = useState('إضافة يدوية');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGuideSearch = async (val) => {
    setGuideQuery(val);
    if (!val.trim()) {
      setGuideResults([]);
      return;
    }
    setLoadingGuide(true);
    try {
      const data = await searchGuide(val.trim(), 20);
      setGuideResults(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingGuide(false);
    }
  };

  const handleSelectUnit = (unit) => {
    setSelectedUnit(unit);
    // If senderPdf is empty, auto-fill it with unit name
    if (!senderPdf.trim()) {
      setSenderPdf(unit.wehda_hesabia);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!senderPdf.trim()) {
      setErrorMsg('يرجى كتابة اسم الجهة الراسلة.');
      return;
    }

    if (!selectedUnit) {
      setErrorMsg('يرجى اختيار الوحدة الحسابية المعتمدة من نتائج البحث.');
      return;
    }

    const creditNum = parseFloat(credit);
    if (isNaN(creditNum) || creditNum <= 0) {
      setErrorMsg('يرجى إدخال مبلغ دائن صحيح أكبر من صفر.');
      return;
    }

    setSaving(true);
    try {
      await onAdd({
        sender_pdf: senderPdf.trim(),
        excel_name: selectedUnit.wehda_hesabia,
        moasase_no: selectedUnit.moasase_no,
        moasase_no_main: selectedUnit.moasase_no_main,
        credit: creditNum,
        gp: gp.trim(),
        date: date.trim() || todayStr,
        page: parseInt(page) || 1,
        note: note.trim() || 'إضافة يدوية',
        source_file: 'إدخال يدوي',
      });
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'فشلت إضافة العملية.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 sm:p-7 animate-in fade-in zoom-in duration-150 flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <PlusCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                إضافة حركة دائنة يدوياً
              </h3>
              <p className="text-xs text-slate-500">
                إدراج عملية تحويل غير مسجلة وإضافتها لكشف الحساب وتقارير الإكسيل
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-4 py-4 pr-1 pl-1">
          
          {/* Row 1: Amount & GP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                المبلغ المحول (ج.م) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={credit}
                  onChange={(e) => setCredit(e.target.value)}
                  placeholder="مثال: 25000.50"
                  required
                  className="w-full pr-3 pl-8 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">ج.م</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                رقم المدفوعة (GP)
              </label>
              <input
                type="text"
                value={gp}
                onChange={(e) => setGp(e.target.value)}
                placeholder="مثال: GP26110300123"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Row 2: Date & Page */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                تاريخ القيد
              </label>
              <input
                type="text"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                placeholder="YYYY/MM/DD"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                رقم الصفحة بكشف الحساب
              </label>
              <input
                type="number"
                min="1"
                value={page}
                onChange={(e) => setPage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Row 3: Sender Name (as in statement) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              اسم الجهة الراسلة (كما وردت بالكشف أو المستند) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={senderPdf}
              onChange={(e) => setSenderPdf(e.target.value)}
              placeholder="مثال: مستشفى قويسنا المركزي"
              required
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* Row 4: Search & Match Official Accounting Unit */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              الوحدة الحسابية المعتمدة والأكواد المؤسسية <span className="text-rose-500">*</span>
            </label>
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-2.5" />
              <input
                type="text"
                value={guideQuery}
                onChange={(e) => handleGuideSearch(e.target.value)}
                placeholder="ابحث في دليل الوحدات بالاسم أو الكود لاختيار الوحدة المعتمدة..."
                className="w-full pr-10 pl-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* Results dropdown/box */}
            <div className="border border-slate-200 rounded-xl max-h-36 overflow-y-auto divide-y divide-slate-100 bg-slate-50/60">
              {loadingGuide ? (
                <div className="p-3 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  <span>جاري البحث في الدليل...</span>
                </div>
              ) : guideResults.length === 0 ? (
                <div className="p-3 text-center text-[11px] text-slate-400">
                  {guideQuery ? 'لم يتم العثور على وحدات مطابقة' : 'اكتب للبحث في دليل الـ 775 وحدة'}
                </div>
              ) : (
                guideResults.map((u, i) => {
                  const isSel = selectedUnit?.moasase_no === u.moasase_no;
                  return (
                    <div
                      key={i}
                      onClick={() => handleSelectUnit(u)}
                      className={`p-2.5 text-xs flex items-center justify-between cursor-pointer transition ${
                        isSel ? 'bg-blue-100/80 font-bold border-r-3 border-r-blue-700' : 'hover:bg-white'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{u.wehda_hesabia}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          فرعي: {u.moasase_no} | رئيسي: {u.moasase_no_main}
                        </div>
                      </div>
                      {isSel && <Check className="w-4 h-4 text-blue-700 shrink-0" />}
                    </div>
                  );
                })
              )}
            </div>

            {/* Selected confirmation */}
            {selectedUnit && (
              <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between">
                <div>
                  <span className="font-bold">الوحدة المختارة: </span>
                  <span>{selectedUnit.wehda_hesabia}</span>
                  <span className="font-mono text-emerald-700 mr-2">(فرعي: {selectedUnit.moasase_no})</span>
                </div>
                <Check className="w-4 h-4 text-emerald-600" />
              </div>
            )}
          </div>

          {/* Row 5: Note */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              ملاحظة محاسبية
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* Modal Footer */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving || !selectedUnit || !credit}
              className={`flex items-center gap-1.5 px-6 py-2 rounded-xl text-xs font-bold text-white shadow-sm transition cursor-pointer ${
                saving || !selectedUnit || !credit
                  ? 'bg-slate-300 cursor-not-allowed'
                  : 'bg-blue-700 hover:bg-blue-800'
              }`}
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري الإضافة...</span>
                </>
              ) : (
                <>
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>إضافة العملية واعتمادها</span>
                </>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}

