import { useState } from 'react';
import { FaChartPie, FaTerminal, FaRocket, FaBug, FaWrench } from 'react-icons/fa';
import Dashboard from './pages/Dashboard';
import TestExecution from './pages/TestExecution';
import ContinuousImprovement from './pages/ContinuousImprovement';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [backendUrl, setBackendUrl] = useState(import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000');
  const [showConfig, setShowConfig] = useState(false);

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard backendUrl={backendUrl} />;
      case 'execution':
        return <TestExecution backendUrl={backendUrl} />;
      case 'improvement':
        return <ContinuousImprovement backendUrl={backendUrl} />;
      default:
        return <Dashboard backendUrl={backendUrl} />;
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">

      {/* Sidebar Navigation */}
      <aside className="w-64 bg-slate-900 flex flex-col justify-between shadow-xl z-20">

        {/* Branding & Nav links */}
        <div>
          <div className="px-6 py-6 border-b border-slate-800 flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-lg text-white">
              <FaBug className="text-xl" />
            </div>
            <div>
              <span className="font-extrabold text-sm text-white tracking-tight block">CI Test Automation</span>
              <span className="text-[10px] font-bold text-indigo-400 block tracking-wider uppercase">Analytics Engine</span>
            </div>
          </div>

          <nav className="mt-6 px-4 space-y-1.5">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition duration-150 ${activeTab === 'dashboard'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
            >
              <FaChartPie className="text-lg" />
              Metrics Dashboard
            </button>

            <button
              onClick={() => setActiveTab('execution')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition duration-150 ${activeTab === 'execution'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
            >
              <FaTerminal className="text-lg" />
              Test Execution
            </button>

            <button
              onClick={() => setActiveTab('improvement')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition duration-150 ${activeTab === 'improvement'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
            >
              <FaRocket className="text-lg" />
              AI Improvement
            </button>
          </nav>
        </div>

        {/* Configurations link */}
        <div className="p-4 border-t border-slate-800">
          <button
            onClick={() => setShowConfig(!showConfig)}
            className="w-full flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-300 transition px-2 py-1.5"
          >
            <FaWrench />
            API Connection Config
          </button>
          {showConfig && (
            <div className="mt-2 bg-slate-850 p-2.5 rounded-lg border border-slate-800 space-y-1.5">
              <label className="text-[10px] text-slate-400 font-bold block">Backend URL:</label>
              <input
                type="text"
                value={backendUrl}
                onChange={(e) => setBackendUrl(e.target.value)}
                className="w-full text-xs font-semibold py-1 px-2 border border-slate-700 bg-slate-800 text-slate-200 rounded focus:outline-none focus:border-indigo-500"
              />
            </div>
          )}
        </div>

      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden">

        {/* Top Header Row */}
        <header className="h-16 bg-white border-b border-slate-100 flex items-center justify-between px-8 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-2 py-1 rounded bg-slate-100 text-slate-500 uppercase tracking-wider">
              Workspace
            </span>
            <span className="text-xs font-bold text-slate-400">/</span>
            <span className="text-xs font-bold text-slate-500">Continuous Improvement</span>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-extrabold text-slate-600">Local Environment</span>
            </div>
            <div className="h-4 w-px bg-slate-200" />
            <div className="text-xs font-bold text-slate-400 select-none">
              v1.0.0
            </div>
          </div>
        </header>

        {/* Dynamic Pages scroll container */}
        <div className="flex-1 overflow-y-auto p-8 max-w-7xl w-full mx-auto">
          {renderContent()}
        </div>

      </main>

    </div>
  );
}
