import { useState, useEffect } from 'react'
import axios from 'axios'
import { 
  Zap, 
  AlertTriangle, 
  CheckCircle, 
  TrendingUp, 
  Search,
  RefreshCcw,
  Moon,
  Sun
} from 'lucide-react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts'
import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export default function App() {
  const [data, setData] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [darkMode, setDarkMode] = useState(false)
  const [filter, setFilter] = useState('all')

  const [visibleLines, setVisibleLines] = useState({ actual: true, predicted: true })

  const handleLegendClick = (e) => {
    const { dataKey } = e
    setVisibleLines(prev => {
      const next = { ...prev, [dataKey === 'consumption_kwh' ? 'actual' : 'predicted']: !prev[dataKey === 'consumption_kwh' ? 'actual' : 'predicted'] }
      // If both would be hidden, reset to show both (normal state)
      if (!next.actual && !next.predicted) return { actual: true, predicted: true }
      return next
    })
  }

  const fetchData = async () => {
    try {
      setLoading(true)
      const response = await axios.get('/api/data')
      setData(response.data.data)
      setStats(response.data.stats)
      setError(null)
    } catch (err) {
      setError('Connection failed. Please check if the Flask server is running.')
      console.error('Error fetching data:', err)
    } finally {
      setTimeout(() => setLoading(false), 800)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const filteredData = filter === 'anomalies' 
    ? data.filter(d => d.is_anomaly)
    : filter === 'normal'
    ? data.filter(d => !d.is_anomaly)
    : data

  const households = [...new Set(data.map(d => d.household_id))]

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
          <p className="animate-pulse text-lg font-medium text-slate-600 dark:text-slate-400">Loading Energy Insights...</p>
        </div>
      </div>
    )
  }

  return (
    <div className={cn("min-h-screen w-full transition-colors duration-300", darkMode ? "dark bg-[#050810] text-slate-100" : "bg-slate-50 text-slate-900")}>
      <div className="mx-auto max-w-[1600px] px-4 py-8 lg:px-8">
        {/* Header */}
        <header className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="flex items-center gap-3 text-4xl font-extrabold tracking-tight text-blue-500 dark:text-blue-400">
              <Zap className="h-10 w-10 fill-blue-500/20" />
              Smart Energy Dashboard
            </h1>
            <p className="mt-2 text-lg text-slate-500 dark:text-slate-400 font-medium">Predictive Energy Management & Anomaly Analytics</p>
          </div>
          <div className="flex items-center gap-3">
             <button 
              onClick={() => setDarkMode(!darkMode)}
              className="rounded-full bg-white p-3 shadow-lg transition-all hover:scale-110 active:rotate-45 dark:bg-slate-800 dark:text-slate-100 dark:ring-1 dark:ring-slate-700"
            >
              {darkMode ? <Sun className="h-6 w-6" /> : <Moon className="h-6 w-6" />}
            </button>
            <button 
              onClick={fetchData}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-bold text-white shadow-lg transition-all hover:bg-blue-700 hover:shadow-blue-500/20 active:scale-95"
            >
              <RefreshCcw className="h-5 w-5" />
              Refresh Data
            </button>
          </div>
        </header>

        {error && (
          <div className="mb-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700 shadow-sm dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-400">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-6 w-6" />
              <span className="font-semibold">{error}</span>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        {stats && (
          <div className="mb-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard 
              title="AVERAGE CONSUMPTION" 
              value={`${stats.avg_consumption.toFixed(2)} kWh`} 
              icon={<TrendingUp className="text-blue-500" />} 
              trend={stats.avg_trend}
              darkMode={darkMode}
            />
            <StatCard 
              title="PEAK USAGE DETECTED" 
              value={`${stats.max_consumption.toFixed(2)} kWh`} 
              icon={<Zap className="text-amber-500" />} 
              trend={stats.peak_time}
              darkMode={darkMode}
            />
            <StatCard 
              title="DETECTED ANOMALIES" 
              value={stats.anomaly_count} 
              icon={<AlertTriangle className="text-red-500" />} 
              trend={stats.anomaly_count > 0 ? "Action required immediately" : "System stable"}
              highlight={stats.anomaly_count > 0}
              darkMode={darkMode}
            />
            <StatCard 
              title="TOTAL DATA RECORDS" 
              value={data.length} 
              icon={<CheckCircle className="text-emerald-500" />} 
              trend="Dynamically sampled labels"
              darkMode={darkMode}
            />
          </div>
        )}

        {/* Chart Section */}
        <section className="mb-10">
          <h2 className="mb-4 flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Search className="h-6 w-6 text-blue-500" />
            Consumption Trend Analysis
          </h2>
          <div className="overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-slate-200 dark:bg-[#0d1117] dark:ring-slate-800">
            <div className="h-[450px] p-8 lg:h-[550px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data}>
                  <defs>
                    <linearGradient id="colorActual" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorPred" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.15}/>
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#1e293b" : "#f1f5f9"} vertical={false} />
                  <XAxis 
                    dataKey="timestamp" 
                    tickFormatter={(t) => t.split(' ')[1]} 
                    stroke={darkMode ? "#475569" : "#64748b"}
                    fontSize={12}
                    tickMargin={10}
                  />
                  <YAxis 
                    stroke={darkMode ? "#475569" : "#64748b"} 
                    fontSize={12}
                    tickMargin={10}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip 
                    contentStyle={darkMode ? { backgroundColor: '#0d1117', borderColor: '#1e293b', borderRadius: '16px', color: '#f8fafc' } : { borderRadius: '16px', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend verticalAlign="top" height={40} onClick={handleLegendClick} style={{ cursor: 'pointer' }} />
                  <Area 
                    type="monotone" 
                    dataKey="consumption_kwh" 
                    name="Actual Consumption" 
                    stroke="#3b82f6" 
                    fillOpacity={1} 
                    fill="url(#colorActual)" 
                    strokeWidth={3}
                    hide={!visibleLines.actual}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="predicted_next" 
                    name="Predicted Usage" 
                    stroke="#f43f5e" 
                    fillOpacity={1} 
                    fill="url(#colorPred)" 
                    strokeWidth={2}
                    strokeDasharray="8 5"
                    hide={!visibleLines.predicted}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Table & Filtering */}
        <section>
          <div className="mb-4 flex flex-col md:flex-row md:items-center md:justify-between">
            <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              <AlertTriangle className="h-6 w-6 text-amber-500" />
              Detailed Energy Log & Insights
            </h2>
            <div className="mt-4 flex items-center gap-2 md:mt-0 bg-slate-100 dark:bg-[#0d1117] p-1.5 rounded-2xl ring-1 ring-slate-200 dark:ring-slate-800">
              <FilterButton active={filter === 'all'} onClick={() => setFilter('all')}>All Records</FilterButton>
              <FilterButton active={filter === 'anomalies'} onClick={() => setFilter('anomalies')}>Anomalies</FilterButton>
              <FilterButton active={filter === 'normal'} onClick={() => setFilter('normal')}>Normal</FilterButton>
            </div>
          </div>
          <div className="overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-slate-200 dark:bg-[#0d1117] dark:ring-slate-800">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 dark:bg-slate-800/20 dark:border-slate-800">
                    <th className="px-6 py-5 font-bold uppercase tracking-wider text-xs text-slate-500 dark:text-slate-300">HOUSEHOLD</th>
                    <th className="px-6 py-5 font-bold uppercase tracking-wider text-xs text-slate-500 dark:text-slate-300">TIMESTAMP</th>
                    <th className="px-6 py-5 font-bold uppercase tracking-wider text-xs text-slate-500 dark:text-slate-300 text-center">USAGE (KWH)</th>
                    <th className="px-6 py-5 font-bold uppercase tracking-wider text-xs text-slate-500 dark:text-slate-300 text-center">PREDICTED</th>
                    <th className="px-6 py-5 font-bold uppercase tracking-wider text-xs text-slate-500 dark:text-slate-300">STATUS</th>
                    <th className="px-6 py-5 font-bold uppercase tracking-wider text-xs text-slate-500 dark:text-slate-300">SMART RECOMMENDATION</th>
                </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                  {filteredData.map((row, idx) => (
                    <tr key={idx} className="group transition-colors hover:bg-slate-50/50 dark:hover:bg-blue-900/10">
                      <td className="px-6 py-5 font-semibold text-blue-600 dark:text-blue-400"># {row.household_id}</td>
                      <td className="px-6 py-5 text-slate-500 dark:text-slate-400">{row.timestamp.split(' ')[1]}</td>
                      <td className="px-6 py-5 text-center font-bold text-lg">{parseFloat(row.consumption_kwh).toFixed(2)}</td>
                      <td className="px-6 py-5 text-center text-slate-500 dark:text-slate-400 font-medium">{parseFloat(row.predicted_next).toFixed(2)}</td>
                      <td className="px-6 py-5">
                        {row.is_anomaly ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700 dark:bg-red-900/30 dark:text-red-400 border border-red-200 dark:border-red-900/50">
                            <AlertTriangle className="h-3.5 w-3.5" /> ANOMALY
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/50">
                            <CheckCircle className="h-3.5 w-3.5" /> NORMAL
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-5 text-sm text-slate-600 dark:text-slate-300">
                        <div className="flex flex-wrap gap-2">
                          {row.recommendations.split(' | ').map((rec, i) => (
                            <span key={i} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 font-medium dark:border-slate-700 dark:bg-slate-800 text-xs shadow-sm">
                              {rec}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredData.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <Search className="h-16 w-16 opacity-10" />
                <p className="mt-4 text-lg font-medium">No records matching selected criteria</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

function StatCard({ title, value, icon, trend, highlight = false, darkMode }) {
  return (
    <div className={cn(
      "rounded-3xl p-8 shadow-xl ring-1 transition-all duration-300 hover:shadow-2xl hover:-translate-y-1",
      darkMode ? "bg-[#0d1117] ring-slate-800" : "bg-white ring-slate-200 text-slate-900",
      highlight && "ring-2 ring-red-500/50"
    )}>
      <div className="mb-6 flex items-center justify-between">
        <span className="text-xs font-bold tracking-widest text-slate-400 uppercase">{title}</span>
        <div className="rounded-2xl bg-blue-500/10 p-3 ring-1 ring-blue-500/20">
          {icon}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-3xl font-black tracking-tight">{value}</span>
        <div className="flex items-center gap-2">
           <span className={cn("text-xs font-bold", highlight ? "text-red-500" : "text-blue-500")}>
             {trend}
           </span>
        </div>
      </div>
    </div>
  )
}

function FilterButton({ children, active, onClick }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "rounded-xl px-5 py-2 text-sm font-bold transition-all duration-300",
        active 
          ? "bg-blue-600 text-white shadow-xl shadow-blue-500/30" 
          : "text-slate-500 hover:text-blue-500 dark:text-slate-400 dark:hover:text-blue-400"
      )}
    >
      {children}
    </button>
  )
}
