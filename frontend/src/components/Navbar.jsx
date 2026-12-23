import React from 'react';
import { 
  FileSpreadsheet, 
  PlusCircle, 
  CheckSquare, 
  History, 
  BookOpen, 
  Settings, 
  ShieldCheck, 
  AlertTriangle 
} from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, settings }) {
  const navItems = [
    { id: 'new', label: 'كشف حساب جديد', icon: PlusCircle },
    { id: 'review', label: 'المراجعة والاعتماد', icon: CheckSquare },
    { id: 'history', label: 'سجل العمليات والأرشيف', icon: History },
    { id: 'guide', label: 'دليل الوحدات الحسابية', icon: BookOpen },
    { id: 'settings', label: 'الإعدادات والذاكرة', icon: Settings },
  ];

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-18">
          
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-900 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                  نظام المطابقة المحاسبية الذكية
                </h1>
                <span className="text-[11px] bg-blue-50 text-blue-700 font-semibold px-2 py-0.5 rounded-full border border-blue-200">
                  e-Finance
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                استخراج ومطابقة كشوف الحسابات الحكومية بالذكاء الاصطناعي
              </p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex items-center gap-1 sm:gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-blue-700 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Status Indicator */}
          <div className="hidden lg:flex items-center gap-3 pl-2 border-r border-slate-200 pr-4">
            {settings?.has_api_key ? (
              <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>الذكاء الاصطناعي متصل</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>مفتاح API غير مضبوط</span>
              </div>
            )}
          </div>

        </div>
      </div>
    </header>
  );
}

