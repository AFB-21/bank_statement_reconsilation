import React, { useState, useRef, useEffect } from 'react';
import { 
  UploadCloud, 
  FileText, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  ArrowLeft,
  Sparkles,
  ShieldAlert
} from 'lucide-react';
import { createAndProcessJob, fetchJobDetails } from '../api/client';

export default function NewJobView({ onJobCreated, settings }) {
  const [files, setFiles] = useState([]);
  const [title, setTitle] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [logs, setLogs] = useState([]);
  const [currentJobId, setCurrentJobId] = useState(null);
  const [completedJob, setCompletedJob] = useState(null);
  const [error, setError] = useState(null);

  const fileInputRef = useRef(null);
  const wsRef = useRef(null);
  const logContainerRef = useRef(null);

  // Auto-scroll logs
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs]);

  const handleFiles = (incomingFiles) => {
    const validPdfs = Array.from(incomingFiles).filter(
      (f) => f.name.toLowerCase().endsWith('.pdf')
    );
    if (validPdfs.length === 0) {
      alert('يرجى اختيار ملفات بصيغة PDF فقط.');
      return;
    }
    // Avoid duplicates
    setFiles((prev) => {
      const existingNames = new Set(prev.map((f) => f.name));
      const newUnique = validPdfs.filter((f) => !existingNames.has(f.name));
      return [...prev, ...newUnique];
    });
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const startReconciliation = async () => {
    if (files.length === 0) {
      alert('يرجى إضافة كشف حساب PDF واحد على الأقل.');
      return;
    }

    if (!settings?.has_api_key) {
      alert('تنبيه: مفتاح Google Gemini API غير مضبوط. يرجى إدخاله في تبويب الإعدادات أولاً.');
      return;
    }

    setError(null);
    setIsProcessing(true);
    setProgress(5);
    setStatusMessage('جاري رفع الملفات وبدء جلسة المطابقة...');
    setLogs(['[نظام] تم بدء الجلسة، جاري رفع الكشوفات إلى الخادم...']);
    setCompletedJob(null);

    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    if (title.trim()) {
      formData.append('title', title.trim());
    }

    try {
      const res = await createAndProcessJob(formData);
      const jobId = res.job_id;
      setCurrentJobId(jobId);

      // Connect WebSocket for live progress
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/jobs`;
      
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'job_progress' && data.job_id === jobId) {
            setProgress(data.percent || 0);
            setStatusMessage(data.message || '');
            setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString('ar-EG')}] ${data.message}`]);

            if (data.stage === 'completed') {
              // Fetch final job details
              fetchJobDetails(jobId).then((job) => {
                setCompletedJob(job);
                setIsProcessing(false);
              });
              ws.close();
            } else if (data.stage === 'failed') {
              setError(data.message);
              setIsProcessing(false);
              ws.close();
            }
          }
        } catch (e) {
          console.error('WS Parse Error:', e);
        }
      };

      ws.onerror = () => {
        // Fallback polling if WebSocket fails
        pollJobStatus(jobId);
      };

    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء رفع الملفات.');
      setIsProcessing(false);
    }
  };

  const pollJobStatus = (jobId) => {
    const interval = setInterval(async () => {
      try {
        const job = await fetchJobDetails(jobId);
        if (job.status === 'completed') {
          clearInterval(interval);
          setProgress(100);
          setStatusMessage('تمت المعالجة بنجاح!');
          setCompletedJob(job);
          setIsProcessing(false);
        } else if (job.status === 'failed') {
          clearInterval(interval);
          setError(job.error_message || 'فشلت المعالجة.');
          setIsProcessing(false);
        }
      } catch (err) {
        // keep polling
      }
    }, 2000);
  };

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 sm:px-6">
      
      {/* Page Title */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
          <Sparkles className="w-6 h-6 text-blue-600" />
          <span>مطابقة كشوف حسابات بنكية جديدة</span>
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          قم برفع ملفات PDF الخاصة بكشوف الحساب الصادرة عن منظومة الدفع الإلكتروني الحكومية (e-Finance). سيقوم النظام باستخراج الحركات الدائنة ومطابقتها آلياً.
        </p>
      </div>

      {!settings?.has_api_key && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm">تنبيه: مفتاح Gemini API غير مسجل</h4>
            <p className="text-xs text-amber-700 mt-0.5">
              يتطلب النظام مفتاح API صالح من Google Gemini لاستخراج الحركات الدائنة بدقة وتنسيقها. يرجى التوجه لتبويب <b>الإعدادات</b> لحفظ المفتاح.
            </p>
          </div>
        </div>
      )}

      {/* Main Form Box */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-6 sm:p-8">
        
        {/* Title Input */}
        <div className="mb-6">
          <label className="block text-sm font-bold text-slate-700 mb-2">
            عنوان العملية أو الفترة المحاسبية (اختياري)
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isProcessing}
            placeholder="مثال: كشف حساب البنك الأهلي - نوفمبر 2026"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm transition"
          />
        </div>

        {/* Drag and Drop Zone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !isProcessing && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all duration-200 ${
            isDragging
              ? 'border-blue-500 bg-blue-50/60 scale-[1.01]'
              : 'border-slate-300 hover:border-blue-400 hover:bg-slate-50/70'
          } ${isProcessing ? 'pointer-events-none opacity-60' : ''}`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
          />

          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <UploadCloud className="w-8 h-8" />
          </div>

          <h3 className="text-base font-bold text-slate-800 mb-1">
            اسحب وأفلت كشوفات الحساب (PDF) هنا، أو اضغط للاختيار من جهازك
          </h3>
          <p className="text-xs text-slate-500">
            يمكنك اختيار ملف واحد أو عدة ملفات بصيغة PDF في نفس الوقت
          </p>
        </div>

        {/* Selected Files List */}
        {files.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-bold text-slate-700">
                الملفات المحددة ({files.length}):
              </span>
              {!isProcessing && (
                <button
                  type="button"
                  onClick={() => setFiles([])}
                  className="text-xs text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
                >
                  إزالة الكل
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {files.map((file, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="font-semibold text-slate-800 truncate" title={file.name}>
                      {file.name}
                    </span>
                    <span className="text-slate-400 text-[11px] shrink-0">
                      ({(file.size / 1024 / 1024).toFixed(2)} ميجابايت)
                    </span>
                  </div>
                  {!isProcessing && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFile(idx);
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Button */}
        <div className="mt-8 flex justify-end">
          <button
            type="button"
            onClick={startReconciliation}
            disabled={isProcessing || files.length === 0}
            className={`flex items-center gap-2.5 px-7 py-3 rounded-xl font-bold text-sm text-white shadow-md transition-all cursor-pointer ${
              isProcessing || files.length === 0
                ? 'bg-slate-300 shadow-none cursor-not-allowed'
                : 'bg-blue-700 hover:bg-blue-800 shadow-blue-500/20 active:scale-98'
            }`}
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>جاري التحليل والمطابقة...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>بدء التحليل والمطابقة الذكية</span>
              </>
            )}
          </button>
        </div>

      </div>

      {/* Progress & Live Console Modal */}
      {isProcessing && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 sm:p-8 animate-in fade-in zoom-in duration-200">
            
            <div className="text-center mb-6">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mb-3">
                <Loader2 className="w-7 h-7 animate-spin" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                جاري معالجة ومطابقة كشوف الحسابات
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {statusMessage || 'يرجى الانتظار أثناء قراءة الجداول ومطابقة الوحدات الحسابية...'}
              </p>
            </div>

            {/* Progress Bar */}
            <div className="mb-6">
              <div className="flex justify-between text-xs font-bold text-slate-600 mb-1.5">
                <span>مستوى الإنجاز</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200">
                <div
                  className="bg-blue-700 h-full rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* Live Logs Console */}
            <div className="mb-4">
              <div className="text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <span>سجل الأوامر اللحظي:</span>
              </div>
              <div
                ref={logContainerRef}
                className="bg-slate-950 text-emerald-400 p-3.5 rounded-xl font-mono text-[11px] h-44 overflow-y-auto space-y-1 text-left dir-ltr leading-relaxed shadow-inner"
              >
                {logs.map((log, i) => (
                  <div key={i}>{log}</div>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-slate-400 text-center">
              يتم حفظ العمليات تلقائياً في قاعدة البيانات والذاكرة المؤقتة لمنع أي فقد للبيانات.
            </p>

          </div>
        </div>
      )}

      {/* Completion Success Card */}
      {completedJob && (
        <div className="mt-8 p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 animate-in fade-in duration-300">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-emerald-900">
                  🎉 اكتملت المعالجة بنجاح!
                </h3>
                <p className="text-xs text-emerald-700 mt-0.5">
                  تم استخراج <b>{completedJob.total_transactions}</b> عملية دائنة بإجمالي مبلغ{' '}
                  <b>{completedJob.total_credit?.toLocaleString('ar-EG', { minimumFractionDigits: 2 })} ج.م</b>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onJobCreated(completedJob.id)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-md transition cursor-pointer"
            >
              <span>الانتقال لجدول المراجعة والاعتماد</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="mt-8 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs">
            <h4 className="font-bold text-sm">حدث خطأ أثناء المعالجة</h4>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

    </div>
  );
}

