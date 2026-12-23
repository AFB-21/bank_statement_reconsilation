import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import NewJobView from './components/NewJobView';
import ReviewView from './components/ReviewView';
import HistoryView from './components/HistoryView';
import GuideView from './components/GuideView';
import SettingsView from './components/SettingsView';
import { fetchSettings } from './api/client';

export default function App() {
  const [activeTab, setActiveTab] = useState('new');
  const [activeJobId, setActiveJobId] = useState(null);
  const [settings, setSettings] = useState(null);

  const loadSettings = async () => {
    try {
      const data = await fetchSettings();
      setSettings(data);
    } catch (err) {
      console.error('Failed to load settings:', err);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleJobCreated = (jobId) => {
    setActiveJobId(jobId);
    setActiveTab('review');
  };

  const handleSelectJobFromHistory = (jobId) => {
    setActiveJobId(jobId);
    setActiveTab('review');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        settings={settings}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {activeTab === 'new' && (
          <NewJobView
            onJobCreated={handleJobCreated}
            settings={settings}
          />
        )}

        {activeTab === 'review' && (
          <ReviewView
            activeJobId={activeJobId}
            onSelectJob={(id) => setActiveJobId(id)}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            onSelectJob={handleSelectJobFromHistory}
          />
        )}

        {activeTab === 'guide' && (
          <GuideView />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onSettingsUpdated={loadSettings}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 px-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            نظام مطابقة كشوف الحسابات الحكومية المصرية — مدعوم بنماذج Google Gemini
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            e-Finance Reconciliation Platform v2.0
          </span>
        </div>
      </footer>
    </div>
  );
}
