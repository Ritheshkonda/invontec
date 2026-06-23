import { useCallback, useEffect, useState } from 'react';
import { 
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, LineChart, Line, CartesianGrid 
} from 'recharts';
import { 
  FaCheckCircle, FaClock, FaBug, 
  FaExclamationTriangle, FaPercent, FaSlidersH, FaSyncAlt 
} from 'react-icons/fa';

export default function Dashboard({ backendUrl }) {
  const [loading, setLoading] = useState(true);
  const [tests, setTests] = useState([]);
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState({});
  const [analytics, setAnalytics] = useState({});
  const [recommendations, setRecommendations] = useState({});
  const [error, setError] = useState('');

  const totalTests = tests.length;
  const passedTests = tests.filter(t => t.status === "PASS").length;
  const failedTests = tests.filter(t => t.status === "FAIL").length;
  const calculatedPassRate = totalTests ? Math.round((passedTests / totalTests) * 100) : 0;
  const pieChartData = analytics.pie_chart || [
    { name: "PASS", value: passedTests, color: "#10B981" },
    { name: "FAIL", value: failedTests, color: "#EF4444" }
  ];
  const barChartData = analytics.bar_chart || tests.map(t => ({
    test_id: t.test_id,
    module: t.module,
    execution_time: t.execution_time
  }));
  const trendsChartData = analytics.trends_chart || [];
  const heatmapChartData = analytics.heatmap_chart || [];
  const latestTrend = trendsChartData[trendsChartData.length - 1] || {};
  const passRate = summary.pass_rate ?? calculatedPassRate;
  const avgExecutionTime = summary.avg_execution_time ?? 0;
  const flakyCount = recommendations.flaky_tests ? recommendations.flaky_tests.length : 0;
  const highRiskModules = recommendations.prioritized_regression
    ? [...new Set(recommendations.prioritized_regression
      .filter(t => t.priority_level === 'CRITICAL' || t.priority_level === 'HIGH')
      .map(t => t.module))]
      .join(", ") || "None"
    : "None";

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
    setLogs(Array.isArray(data) ? data : []);
  }, [fetchJson]);

  const fetchSummary = useCallback(async () => {
    const data = await fetchJson('/api/summary');
    setSummary(data || {});
  }, [fetchJson]);

  const fetchAnalytics = useCallback(async () => {
    const data = await fetchJson('/api/analytics');
    setAnalytics(data || {});
  }, [fetchJson]);

  const fetchRecommendations = useCallback(async () => {
    const data = await fetchJson('/api/recommendations');
    setRecommendations(data || {});
  }, [fetchJson]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      await Promise.all([
        fetchTests(),
        fetchLogs(),
        fetchSummary(),
        fetchAnalytics(),
        fetchRecommendations()
      ]);
    } catch (e) {
      setError(e.message);
      console.warn("Failed fetching dashboard data from backend API.", e);
    } finally {
      setLoading(false);
    }
  }, [fetchTests, fetchLogs, fetchSummary, fetchAnalytics, fetchRecommendations]);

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">QA Automation Dashboard</h1>
          <p className="text-slate-500 mt-1">{error ? `API error: ${error}` : 'Real-time indicators and performance analysis of the automated testing suite.'}</p>
        </div>
        <button 
          onClick={fetchData}
          title={`Refresh metrics and logs (${logs.length})`}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 px-4 rounded-lg shadow-sm hover:shadow transition duration-150 text-sm"
        >
          <FaSyncAlt className={`${loading ? 'animate-spin' : ''}`} />
          Refresh Metrics
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-5">
        
        {/* Coverage */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 flex items-center justify-between hover:shadow-md transition duration-200">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Automation Coverage</p>
            <p className="text-2xl font-extrabold text-slate-800">{latestTrend.coverage || 0}%</p>
          </div>
          <div className="p-3 rounded-lg bg-indigo-50 text-indigo-600">
            <FaPercent className="text-xl" />
          </div>
        </div>

        {/* Pass Rate */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 flex items-center justify-between hover:shadow-md transition duration-200">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Pass Rate %</p>
            <p className="text-2xl font-extrabold text-slate-800">{passRate}%</p>
          </div>
          <div className={`p-3 rounded-lg ${passRate >= 80 ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
            <FaCheckCircle className="text-xl" />
          </div>
        </div>

        {/* Defect Density */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 flex items-center justify-between hover:shadow-md transition duration-200">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Defect Density</p>
            <p className="text-2xl font-extrabold text-slate-800">
              {heatmapChartData.reduce((sum, d) => sum + (d.occurrences > 0 ? 1 : 0), 0)} Modules
            </p>
          </div>
          <div className="p-3 rounded-lg bg-rose-50 text-rose-600">
            <FaBug className="text-xl" />
          </div>
        </div>

        {/* Avg Execution Time */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 flex items-center justify-between hover:shadow-md transition duration-200">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Avg Execution Time</p>
            <p className="text-2xl font-extrabold text-slate-800">{avgExecutionTime}s</p>
          </div>
          <div className="p-3 rounded-lg bg-blue-50 text-blue-600">
            <FaClock className="text-xl" />
          </div>
        </div>

        {/* Flaky Tests */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 flex items-center justify-between hover:shadow-md transition duration-200">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Flaky Tests</p>
            <p className="text-2xl font-extrabold text-slate-800">{flakyCount}</p>
          </div>
          <div className="p-3 rounded-lg bg-amber-50 text-amber-600">
            <FaSlidersH className="text-xl" />
          </div>
        </div>

        {/* High-Risk Modules */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 flex items-center justify-between hover:shadow-md transition duration-200">
          <div className="space-y-1 overflow-hidden">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">High-Risk Modules</p>
            <p className="text-sm font-extrabold text-slate-800 truncate" title={highRiskModules}>{highRiskModules}</p>
          </div>
          <div className="p-3 rounded-lg bg-red-50 text-red-500">
            <FaExclamationTriangle className="text-xl" />
          </div>
        </div>

      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Chart 1: Pass vs Fail Pie Chart */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 flex flex-col hover:shadow transition duration-150">
          <h2 className="text-lg font-bold text-slate-800 mb-4">Pass vs Fail Ratio (Latest Run)</h2>
          <div className="flex-1 min-h-[300px] flex items-center justify-center">
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {pieChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.name === 'PASS' ? '#10B981' : '#EF4444'} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => [`${value} Test Cases`, 'Count']} />
                <Legend verticalAlign="bottom" height={36} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Execution Time Bar Chart */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 flex flex-col hover:shadow transition duration-150">
          <h2 className="text-lg font-bold text-slate-800 mb-4">Execution Time by Test Case</h2>
          <div className="flex-1 min-h-[300px]">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={barChartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="test_id" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis label={{ value: 'Seconds', angle: -90, position: 'insideLeft', fill: '#64748B' }} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(value, name, props) => [`${value} sec`, `${props.payload.module} Module`]} />
                <Bar dataKey="execution_time" radius={[4, 4, 0, 0]}>
                  {barChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.execution_time > 3.0 ? '#F59E0B' : '#3B82F6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Test Trends Line Chart */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 flex flex-col hover:shadow transition duration-150">
          <h2 className="text-lg font-bold text-slate-800 mb-4">Historical Trends (Pass Rate & Coverage)</h2>
          <div className="flex-1 min-h-[300px]">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={trendsChartData} margin={{ top: 10, right: 20, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} domain={[0, 100]} />
                <Tooltip formatter={(value) => [`${value}%`]} />
                <Legend />
                <Line type="monotone" dataKey="pass_rate" name="Pass Rate" stroke="#10B981" strokeWidth={3} activeDot={{ r: 8 }} />
                <Line type="monotone" dataKey="coverage" name="Coverage" stroke="#6366F1" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Module-wise Defect Heatmap Grid */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 flex flex-col hover:shadow transition duration-150">
          <h2 className="text-lg font-bold text-slate-800">Module-wise Defect Heatmap</h2>
          <p className="text-xs text-slate-400 mb-4">Heatmap representations of defect counts per module (red intensity indicates danger level).</p>
          
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-3 items-center justify-center">
            {heatmapChartData.map((m, idx) => {
              const count = m.occurrences;
              let bgClass = "bg-emerald-50 border-emerald-200 text-emerald-800";
              let badgeColor = "bg-emerald-100 text-emerald-800";
              if (count >= 5) {
                bgClass = "bg-red-100 border-red-300 text-red-900";
                badgeColor = "bg-red-200 text-red-900";
              } else if (count >= 2) {
                bgClass = "bg-amber-100 border-amber-300 text-amber-900";
                badgeColor = "bg-amber-200 text-amber-900";
              } else if (count > 0) {
                bgClass = "bg-orange-50 border-orange-200 text-orange-800";
                badgeColor = "bg-orange-100 text-orange-800";
              }

              return (
                <div 
                  key={idx} 
                  className={`border rounded-xl p-4 flex flex-col justify-between h-28 relative shadow-sm hover:scale-[1.03] transition duration-200 ${bgClass}`}
                >
                  <div className="flex justify-between items-start">
                    <span className="font-bold text-sm truncate w-32">{m.module}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeColor}`}>
                      {count > 0 ? `${m.severity}` : 'CLEAN'}
                    </span>
                  </div>
                  <div className="mt-3">
                    <span className="text-2xl font-black">{count}</span>
                    <span className="text-xs block opacity-85 truncate">
                      {count > 0 ? m.root_cause : "No active defects"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
