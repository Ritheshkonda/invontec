import { useCallback, useState, useEffect, useRef } from 'react';
import { 
  FaPlay, FaSearch, FaFilter, FaCheck, FaTimes, 
  FaClipboardList, FaSyncAlt, FaTerminal 
} from 'react-icons/fa';

export default function TestExecution({ backendUrl }) {
  const [tests, setTests] = useState([]);
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState({});
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  
  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedModule, setSelectedModule] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');

  const terminalEndRef = useRef(null);
  const totalTests = tests.length;
  const passedTests = tests.filter(t => t.status === "PASS").length;
  const failedTests = tests.filter(t => t.status === "FAIL").length;
  const passRate = totalTests ? Math.round((passedTests / totalTests) * 100) : 0;
  const analyticsRunCount = (analytics.bar_chart || []).length;

  const normalizeLog = (log) => {
    if (typeof log === 'string') {
      return log;
    }

    const prefix = log.timestamp ? `[${log.timestamp}] ` : '';
    const status = log.status ? `${log.status}: ` : '';
    return `${prefix}${status}${log.message || ''}`;
  };

  const fetchJson = useCallback(async (path) => {
    const res = await fetch(`${backendUrl}${path}`);
    if (!res.ok) {
      throw new Error(`${path} returned ${res.status}`);
    }
    return res.json();
  }, [backendUrl]);

  const fetchTests = useCallback(async () => {
    const data = await fetchJson('/api/tests');
    setTests(Array.isArray(data) ? data : []);
  }, [fetchJson]);

  const fetchLogs = useCallback(async () => {
    const data = await fetchJson('/api/execution-logs');
    const nextLogs = Array.isArray(data) ? [...data].reverse().map(normalizeLog) : [];
    setLogs(nextLogs);
  }, [fetchJson]);

  const fetchSummary = useCallback(async () => {
    const data = await fetchJson('/api/summary');
    setSummary(data || {});
  }, [fetchJson]);

  const fetchAnalytics = useCallback(async () => {
    const data = await fetchJson('/api/analytics');
    setAnalytics(data || {});
  }, [fetchJson]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      await Promise.all([
        fetchTests(),
        fetchLogs(),
        fetchSummary(),
        fetchAnalytics()
      ]);
    } catch (e) {
      setError(e.message);
      console.warn("Failed to fetch execution data from API.", e);
    } finally {
      setLoading(false);
    }
  }, [fetchTests, fetchLogs, fetchSummary, fetchAnalytics]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchData();
    }, 0);
    const intervalId = setInterval(() => {
      fetchData();
    }, 5000);

    return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, [fetchData]);

  // Scroll to bottom of terminal when logs update
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  // Trigger test runner in backend and stream stdout logs
  const triggerTestRun = async () => {
    if (running) return;
    
    setRunning(true);
    setLogs(prev => [...prev, "Initializing test suite runner connection..."]);
    
    try {
      const response = await fetch(`${backendUrl}/api/run-tests`, {
        method: 'POST'
      });
      
      if (!response.body) {
        throw new Error("No response body received from stream.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        
        // Save the incomplete line back to the buffer
        buffer = lines.pop() || "";
        
        for (const line of lines) {
          if (line.trim().startsWith("data: ")) {
            const rawLog = line.replace("data: ", "").trim();
            if (rawLog) {
              setLogs(prev => [...prev, rawLog]);
            }
          }
        }
      }
      
      // Fetch fresh results after run completed
      await fetchData();
      
    } catch (e) {
      console.error("Log stream error:", e);
      setLogs(prev => [
        ...prev, 
        `Stream Connection Failed: ${e.message}`
      ]);
      setError(e.message);
    } finally {
      setRunning(false);
    }
  };

  // Filter test records
  const filteredTests = tests.filter(test => {
    const matchesSearch = 
      (test.test_id || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (test.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (test.module || '').toLowerCase().includes(searchTerm.toLowerCase());
      
    const matchesModule = selectedModule === 'All' || test.module === selectedModule;
    const matchesStatus = selectedStatus === 'All' || test.status === selectedStatus;
    
    return matchesSearch && matchesModule && matchesStatus;
  });

  // Extract unique modules dynamically
  const modulesList = ['All', ...new Set(tests.map(t => t.module))];

  // Helper to color individual console lines
  const getConsoleLineStyle = (line) => {
    if (line.includes("PASS") || line.includes("Passed:") || line.includes("✅")) {
      return "text-emerald-400";
    }
    if (line.includes("FAIL") || line.includes("Failed:") || line.includes("❌") || line.includes("ERROR")) {
      return "text-rose-500 font-semibold";
    }
    if (line.includes("Execution Started") || line.includes("Execution Completed") || line.includes("--- SUMMARY ---")) {
      return "text-sky-400 font-bold";
    }
    if (line.includes("Running TC")) {
      return "text-indigo-300";
    }
    return "text-slate-300";
  };

  return (
    <div className="space-y-6">
      
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Test Execution Suite</h1>
          <p className="text-slate-500 mt-1">Execute standard PyTest-Selenium suites and stream real-time results.</p>
        </div>
        
        <div className="flex gap-2">
          <button 
            onClick={fetchData}
            disabled={running}
            className="flex items-center justify-center p-3 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition shadow-sm disabled:opacity-50"
            title={`Refresh database (${analyticsRunCount} analytics rows)`}
          >
            <FaSyncAlt className={loading ? "animate-spin" : ""} />
          </button>
          
          <button 
            onClick={triggerTestRun}
            disabled={running}
            className={`flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-5 rounded-lg shadow-sm hover:shadow transition duration-150 text-sm disabled:bg-indigo-400`}
          >
            <FaPlay className={running ? 'animate-ping text-xs' : ''} />
            {running ? 'Executing Suite...' : 'Run Test Suite'}
          </button>
        </div>
      </div>

      {/* Filters Card */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search by Test Case ID, Description, or Module..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>
        
        <div className="flex gap-3">
          <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-1.5 bg-white">
            <FaFilter className="text-xs text-slate-400" />
            <select 
              value={selectedModule} 
              onChange={(e) => setSelectedModule(e.target.value)}
              className="text-sm bg-transparent outline-none cursor-pointer text-slate-600 font-medium"
            >
              {modulesList.map(mod => (
                <option key={mod} value={mod}>{mod === 'All' ? 'All Modules' : mod}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-1.5 bg-white">
            <FaClipboardList className="text-xs text-slate-400" />
            <select 
              value={selectedStatus} 
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-sm bg-transparent outline-none cursor-pointer text-slate-600 font-medium"
            >
              <option value="All">All Statuses</option>
              <option value="PASS">PASS Only</option>
              <option value="FAIL">FAIL Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden hover:shadow transition duration-150">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 text-xs font-bold uppercase tracking-wider">
                <th className="px-6 py-4">Test Case ID</th>
                <th className="px-6 py-4">Module</th>
                <th className="px-6 py-4">Description</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Execution Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-600">
              {filteredTests.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-slate-400 font-medium">
                    {error ? `API error: ${error}` : 'No matching test execution records found.'}
                  </td>
                </tr>
              ) : (
                filteredTests.map((test) => (
                  <tr key={test.id || test.test_id} className="hover:bg-slate-50/80 transition duration-100 cursor-pointer">
                    <td className="px-6 py-4 font-bold text-slate-800 tracking-tight">{test.test_id}</td>
                    <td className="px-6 py-4">
                      <span className="bg-slate-100 text-slate-700 font-semibold px-2.5 py-1 rounded text-xs">
                        {test.module}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-500 max-w-sm truncate">{test.description}</td>
                    <td className="px-6 py-4">
                      {test.status === 'PASS' ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 font-extrabold text-xs px-2.5 py-1 rounded-full border border-emerald-200">
                          <FaCheck className="text-[10px]" /> PASS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 font-extrabold text-xs px-2.5 py-1 rounded-full border border-rose-200">
                          <FaTimes className="text-[10px]" /> FAIL
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-700">{test.execution_time} sec</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Terminal and Summary split-screen */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6 space-y-4 hover:shadow transition duration-150">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <FaTerminal className="text-indigo-600" />
          <h2 className="text-lg font-bold text-slate-800">Execution Console</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          
          {/* Execution Log Terminal */}
          <div className="lg:col-span-2 bg-[#0D1117] rounded-xl p-5 border border-[#30363D] shadow-inner flex flex-col h-72">
            <div className="flex justify-between items-center text-xs text-slate-400 border-b border-[#30363D] pb-2 mb-3">
              <span className="font-mono">bash - stdout log stream</span>
              <span className="flex items-center gap-1">
                <span className={`w-2.5 h-2.5 rounded-full ${running ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'}`} />
                {running ? 'Active' : 'Idle'}
              </span>
            </div>
            
            <div className="flex-1 overflow-y-auto font-mono text-sm space-y-1 terminal-scrollbar pr-2">
              {logs.length === 0 ? (
                <div className="text-slate-500 italic py-10 text-center select-none">
                  {loading ? 'Loading execution logs...' : 'Console idle. Trigger "Run Test Suite" to watch live execution stream logs.'}
                </div>
              ) : (
                logs.map((log, idx) => (
                  <div key={idx} className={getConsoleLineStyle(log)}>
                    {log}
                  </div>
                ))
              )}
              <div ref={terminalEndRef} />
            </div>
          </div>

          {/* Execution Summary Terminal */}
          <div className="bg-[#0D1117] rounded-xl p-5 border border-[#30363D] flex flex-col justify-between h-72 text-slate-200" title={`Average execution time: ${summary.avg_execution_time ?? 0}s`}>
            <div>
              <div className="text-xs text-slate-400 border-b border-[#30363D] pb-2 mb-4 font-mono">
                Execution Summary
              </div>
              
              <div className="space-y-4 font-mono">
                <div className="flex items-center gap-3">
                  <span className="text-xl">📋</span>
                  <div>
                    <div className="text-xs text-slate-400 uppercase font-bold tracking-wider">Total Test Cases</div>
                    <div className="text-lg font-bold text-blue-400">{totalTests}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xl">✅</span>
                  <div>
                    <div className="text-xs text-slate-400 uppercase font-bold tracking-wider">Passed</div>
                    <div className="text-lg font-bold text-emerald-400">
                      {passedTests}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xl">❌</span>
                  <div>
                    <div className="text-xs text-slate-400 uppercase font-bold tracking-wider">Failed</div>
                    <div className="text-lg font-bold text-rose-500">
                      {failedTests}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xl">📊</span>
                  <div>
                    <div className="text-xs text-slate-400 uppercase font-bold tracking-wider">Pass Rate</div>
                    <div className={`text-lg font-bold ${passRate >= 80 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {passRate}%
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="text-[10px] text-slate-500 text-center font-mono border-t border-[#30363D] pt-2 mt-2">
              System Clock: {new Date().toLocaleTimeString()}
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
