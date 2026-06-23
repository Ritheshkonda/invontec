import { useCallback, useEffect, useState } from 'react';
import { 
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, 
  CartesianGrid, Tooltip 
} from 'recharts';
import { 
  FaSyncAlt, FaExclamationTriangle, FaListOl, 
  FaShieldAlt, FaRocket 
} from 'react-icons/fa';

export default function ContinuousImprovement({ backendUrl }) {
  const [loading, setLoading] = useState(true);
  const [healthScore, setHealthScore] = useState(0);
  const [recommendations, setRecommendations] = useState([]);
  const [flakyTests, setFlakyTests] = useState([]);
  const [prioritizedSuite, setPrioritizedSuite] = useState([]);
  const [healthHistory, setHealthHistory] = useState([]);
  const [error, setError] = useState('');

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch(`${backendUrl}/api/recommendations`);
      if (!res.ok) {
        throw new Error(`/api/recommendations returned ${res.status}`);
      }
      const data = await res.json();
      setHealthScore(data.health_score || 0);
      setRecommendations(data.recommendations || []);
      setFlakyTests(data.flaky_tests || []);
      setPrioritizedSuite(data.prioritized_regression || []);
      setHealthHistory(data.health_history || []);
    } catch (e) {
      setError(e.message);
      console.warn("Failed fetching AI advisor recommendations.", e);
    } finally {
      setLoading(false);
    }
  }, [backendUrl]);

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

  // Color helper for badges
  const getBadgeStyle = (status) => {
    switch (status) {
      case '🔴': return 'bg-rose-50 border-rose-200 text-rose-800';
      case '🟡': return 'bg-amber-50 border-amber-200 text-amber-800';
      case '🟢': return 'bg-emerald-50 border-emerald-200 text-emerald-800';
      default: return 'bg-slate-50 border-slate-200 text-slate-800';
    }
  };

  // Color helper for prioritization levels
  const getPriorityStyle = (level) => {
    switch (level) {
      case 'CRITICAL': return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'HIGH': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'MEDIUM': return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'LOW': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      default: return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">AI Continuous Improvement</h1>
          <p className="text-slate-500 mt-1">{error ? `API error: ${error}` : 'Autonomous recommendations and risk predictions generated from historical runs.'}</p>
        </div>
        <button 
          onClick={fetchData}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 px-4 rounded-lg shadow-sm hover:shadow transition duration-150 text-sm"
        >
          <FaSyncAlt className={`${loading ? 'animate-spin' : ''}`} />
          Run Engine Analysis
        </button>
      </div>

      {/* Health Score & Recommendations Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Radial Health Score Card */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6 flex flex-col items-center justify-center text-center hover:shadow transition duration-150">
          <h2 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
            <FaShieldAlt className="text-indigo-600" />
            Automation Health Score
          </h2>
          
          <div className="relative w-44 h-44 flex items-center justify-center">
            {/* SVG Progress Circle */}
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="88"
                cy="88"
                r="78"
                className="stroke-slate-100"
                strokeWidth="12"
                fill="transparent"
              />
              <circle
                cx="88"
                cy="88"
                r="78"
                className="stroke-indigo-600 transition-all duration-1000 ease-out"
                strokeWidth="12"
                fill="transparent"
                strokeDasharray={2 * Math.PI * 78}
                strokeDashoffset={2 * Math.PI * 78 * (1 - healthScore / 100)}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute text-center">
              <span className="text-5xl font-black text-slate-800 tracking-tight">{healthScore}%</span>
              <span className="text-xs block text-slate-400 font-bold uppercase mt-1">Health Score</span>
            </div>
          </div>

          <p className="text-xs text-slate-400 mt-6 leading-relaxed max-w-[240px]">
            Based on test pass rate, frequency of flaky tests, defect count, and code coverage stability factors.
          </p>
        </div>

        {/* Actionable Recommendations list */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-100 shadow-sm p-6 hover:shadow transition duration-150 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <FaRocket className="text-indigo-600" />
              Optimization Recommendations
            </h2>
            
            <div className="space-y-3">
              {recommendations.map((rec, idx) => (
                <div 
                  key={idx} 
                  className={`border-l-4 p-4 rounded-r-xl border border-y-slate-100 border-r-slate-100 flex items-start gap-3 hover:bg-slate-50/50 transition duration-100 ${getBadgeStyle(rec.status)}`}
                >
                  <span className="text-lg select-none mt-0.5">{rec.status}</span>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider block opacity-75">{rec.category || 'System'}</span>
                    <span className="text-sm font-semibold text-slate-700 block mt-0.5">{rec.message}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>

      {/* ML Failure Prediction & Prioritization Suite */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Regression Priority List */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6 hover:shadow transition duration-150">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-1">
            <FaListOl className="text-indigo-600" />
            ML Regression Test Prioritizer
          </h2>
          <p className="text-xs text-slate-400 mb-4">Regression execution order optimized using RandomForestClassifier probability models.</p>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-semibold text-xs uppercase">
                  <th className="py-2">Test ID</th>
                  <th className="py-2">Module</th>
                  <th className="py-2">Risk Level</th>
                  <th className="py-2 text-right">Fail Probability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-600 font-medium">
                {prioritizedSuite.map((t, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="py-2.5 font-bold text-slate-800">{t.test_id}</td>
                    <td className="py-2.5">{t.module}</td>
                    <td className="py-2.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getPriorityStyle(t.priority_level)}`}>
                        {t.priority_level}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-bold text-indigo-600">
                      {Math.round(t.failure_probability * 100)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Flaky Tests & Trends Split */}
        <div className="space-y-6">
          
          {/* Flaky Tests Alert Panel */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6 hover:shadow transition duration-150">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-1">
              <FaExclamationTriangle className="text-amber-500" />
              Flaky Tests Quarantine Zone
            </h2>
            <p className="text-xs text-slate-400 mb-4">Identified by calculating sequential pass/fail transition matrices.</p>
            
            {flakyTests.length === 0 ? (
              <div className="text-center p-6 border border-dashed border-slate-200 rounded-lg text-slate-400 font-semibold text-sm">
                No flaky tests detected in the current history cycle! 🟢
              </div>
            ) : (
              <div className="space-y-3">
                {flakyTests.map((t, idx) => (
                  <div key={idx} className="flex justify-between items-center p-3 rounded-lg border border-amber-100 bg-amber-50/30 text-slate-700">
                    <div>
                      <span className="font-bold text-slate-800 text-sm">{t.test_id}</span>
                      <span className="text-xs text-slate-500 ml-2">({t.module} Module)</span>
                      <span className="block text-[10px] text-slate-400 font-medium mt-0.5">
                        Transitions: {t.transitions} over {t.runs} historical runs
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-amber-700 block">Flakiness Ratio</span>
                      <span className="text-sm font-extrabold text-amber-800">{Math.round(t.flakiness_ratio * 100)}%</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Historical Health Scores Trend */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6 hover:shadow transition duration-150">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Continuous Improvement Timeline</h2>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={healthHistory} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="cycle" tick={{ fill: '#64748B', fontSize: 10 }} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 10 }} domain={[40, 100]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="health_score" name="Health Score" stroke="#6366F1" strokeWidth={3} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="coverage" name="Coverage" stroke="#10B981" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
