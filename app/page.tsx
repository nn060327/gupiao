"use client";

import { useState, useEffect } from "react";
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Area
} from "recharts";
import { Search, Activity, AlertCircle, Plus, X, Loader2, Clock, Calendar } from "lucide-react";

// Types
interface AnalysisData {
  symbol: string;
  currentPrice: number;
  analysis: {
    signal: "STRONG BUY" | "SELL" | "HOLD" | "BUY" | "STRONG SELL";
    summary: string;
    details: {
      rsiStatus: string;
      macdStatus: string;
      trend: string;
    };
    ma5: number | null;
    ma10: number | null;
    rsi: number | null;
    macd: number | null;
  };
  // Updated Structure
  historyLong: Array<{
    date: string | Date;
    close: number;
    ma5: number | null;
    ma10: number | null;
  }>;
  historyShort: Array<{
    date: string | Date;
    close: number;
    volume?: number;
  }>;
}

interface StockItem {
  symbol: string;
  name: string;
}

interface SearchResult {
  symbol: string;
  shortName: string;
  regularMarketVolume: number;
  quoteType: string;
  currency: string;
}

export default function Dashboard() {
  // --- Main State ---
  const [query, setQuery] = useState("");
  const [symbol, setSymbol] = useState("GC=F");
  const [data, setData] = useState<AnalysisData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // --- Quick Access State (Tags) ---
  const [quickStocks, setQuickStocks] = useState<StockItem[]>([]);

  // --- Smart Search State ---
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);

  // --- Initialization ---
  useEffect(() => {
    const saved = localStorage.getItem("my_stocks");
    if (saved) {
      setQuickStocks(JSON.parse(saved));
    } else {
      setQuickStocks([
        { name: "黄金期货", symbol: "GC=F" },
        { name: "紫金矿业", symbol: "601899.SS" },
        { name: "山东黄金", symbol: "600547.SS" },
        { name: "中国铝业", symbol: "601600.SS" },
        { name: "江西铜业", symbol: "600362.SS" },
        { name: "洛阳钼业", symbol: "603993.SS" },
      ]);
    }
  }, []);

  useEffect(() => {
    if (quickStocks.length > 0) {
      localStorage.setItem("my_stocks", JSON.stringify(quickStocks));
    }
  }, [quickStocks]);

  // --- Data Fetching ---
  const fetchData = async (sym: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/stock-analysis?symbol=${sym}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "获取数据失败");
      setData(json);
    } catch (err: any) {
      setError(err.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(symbol);
  }, [symbol]);

  // --- Handlers ---
  const handleMainSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setSymbol(query.trim().toUpperCase());
    }
  };

  const handleAddTag = (item: SearchResult) => {
    if (quickStocks.find(s => s.symbol === item.symbol)) return;
    const newItem = { name: item.shortName, symbol: item.symbol };
    const newTags = [...quickStocks, newItem];
    setQuickStocks(newTags);
    setSymbol(item.symbol);
    setShowResults(false);
    setSearchQuery("");
  };

  const handleDeleteTag = (symToDelete: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newTags = quickStocks.filter(s => s.symbol !== symToDelete);
    setQuickStocks(newTags);
  };

  const handleSmartSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setSearchResults([]);
    setShowResults(true);

    try {
      const res = await fetch(`/api/stock-search?query=${searchQuery}`);
      const json = await res.json();
      if (json.results) {
        setSearchResults(json.results);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearching(false);
    }
  };

  // --- UI Helpers ---
  const formatPrice = (price: number) => `${price.toFixed(2)}`;

  const getSignalColor = (signal: string) => {
    if (signal.includes("BUY")) return "bg-emerald-500/20 text-emerald-400 border-emerald-500/50";
    if (signal.includes("SELL")) return "bg-red-500/20 text-red-400 border-red-500/50";
    return "bg-yellow-500/20 text-yellow-400 border-yellow-500/50";
  };

  const getSignalText = (signal: string) => {
    switch (signal) {
      case "STRONG BUY": return "强势买入";
      case "BUY": return "建议买入";
      case "STRONG SELL": return "强势卖出";
      case "SELL": return "建议卖出";
      default: return "观望";
    }
  };

  const getQuoteTypeCN = (type: string) => {
    switch (type) {
      case "EQUITY": return "股票";
      case "ETF": return "ETF基金";
      case "FUTURE": return "期货";
      case "INDEX": return "指数";
      case "CURRENCY": return "汇率";
      case "MUTUALFUND": return "互惠基金";
      default: return type;
    }
  };

  const formatVolume = (vol: number) => {
    if (vol > 100000000) return `${(vol / 100000000).toFixed(1)}亿`;
    if (vol > 10000) return `${(vol / 10000).toFixed(1)}万`;
    return vol.toString();
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6 md:p-10 font-sans text-slate-100 selection:bg-indigo-500/30" onClick={() => setShowResults(false)}>
      <div className="max-w-7xl mx-auto space-y-8">

        {/* Header Row */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex flex-col gap-4 w-full md:w-auto">
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-amber-200 to-yellow-500 bg-clip-text text-transparent">
                贵金属趋势大师 V3
              </h1>
              <p className="text-slate-400 mt-1">黄金与有色金属 AI 智能分析看板</p>
            </div>

            <form onSubmit={handleMainSearch} className="relative w-full md:w-80">
              <input
                type="text"
                placeholder="直接输入代码 (如 601899.SS)..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-800 rounded-lg focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 outline-none transition-all placeholder:text-slate-600"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <Search className="absolute left-3 top-3 w-5 h-5 text-slate-500" />
              <button type="submit" className="hidden" />
            </form>
          </div>

          <div className="relative w-full md:w-96" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">添加代码 (Add Symbol)</span>
            </div>
            <form onSubmit={handleSmartSearch} className="relative">
              <input
                type="text"
                placeholder="输入代码添加 (如 601899)..."
                className="w-full pl-4 pr-12 py-2.5 bg-slate-800/50 border border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 outline-none transition-all text-sm placeholder:text-slate-500"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setShowResults(true)}
              />
              <button
                type="submit"
                className="absolute right-2 top-2 p-1 bg-indigo-600 rounded hover:bg-indigo-500 transition-colors"
              >
                {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              </button>
            </form>

            {showResults && searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 max-h-80 overflow-y-auto">
                {searchResults.map((item) => (
                  <div
                    key={item.symbol}
                    onClick={() => handleAddTag(item)}
                    className="p-3 hover:bg-slate-800 cursor-pointer border-b border-slate-800 last:border-0 flex justify-between items-center group"
                  >
                    <div>
                      <div className="font-bold text-slate-200 group-hover:text-amber-400 transition-colors">{item.shortName}</div>
                      <div className="text-xs text-slate-500">{item.symbol} · {getQuoteTypeCN(item.quoteType)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-400">成交量</div>
                      <div className="font-mono text-sm text-emerald-400">{formatVolume(item.regularMarketVolume)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-3">
          {quickStocks.map((qs) => (
            <div
              key={qs.symbol}
              onClick={() => { setSymbol(qs.symbol); }}
              className={`group relative flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all border cursor-pointer ${symbol === qs.symbol ? 'bg-amber-500 text-slate-950 border-amber-500' : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-amber-500/50 hover:text-amber-400'}`}
            >
              <span>{qs.name}</span>
              <button
                onClick={(e) => handleDeleteTag(qs.symbol, e)}
                className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-red-500/20 hover:text-red-500 rounded-full transition-all"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 gap-6 animate-pulse">
            <div className="h-[400px] bg-slate-900 rounded-xl border border-slate-800/50"></div>
          </div>
        ) : error ? (
          <div className="p-6 bg-red-950/20 border border-red-900/50 rounded-xl flex items-center gap-3 text-red-400">
            <AlertCircle className="w-6 h-6" />
            <span>{error}</span>
          </div>
        ) : data ? (
          <div className="space-y-6">

            {/* Top Stats & Insight Row */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Insight Card */}
              <div className="md:col-span-8 bg-slate-900/50 backdrop-blur-sm border border-slate-800/60 rounded-xl p-6 shadow-xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Activity className="w-24 h-24 text-amber-500" />
                </div>
                <div className="space-y-4 relative z-10">
                  <div className="flex items-center justify-between">
                    <h3 className="text-slate-400 uppercase text-xs font-bold tracking-wider">AI 深度分析</h3>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getSignalColor(data.analysis.signal)}`}>
                      {getSignalText(data.analysis.signal)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="px-2 py-1 bg-slate-800 rounded text-slate-300 border border-slate-700">RSI: {data.analysis.details.rsiStatus}</span>
                    <span className="px-2 py-1 bg-slate-800 rounded text-slate-300 border border-slate-700">MACD: {data.analysis.details.macdStatus}</span>
                    <span className="px-2 py-1 bg-slate-800 rounded text-slate-300 border border-slate-700">Trend: {data.analysis.details.trend}</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed text-sm bg-slate-800/30 p-3 rounded-lg border border-slate-700/50">
                    {data.analysis.summary}
                  </p>
                </div>
              </div>

              {/* Price Stats */}
              <div className="md:col-span-4 grid grid-rows-2 gap-4">
                <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-6 flex flex-col justify-center">
                  <div className="text-slate-500 text-sm">当前价格</div>
                  <div className="text-4xl font-bold text-white mt-2">{formatPrice(data.currentPrice)}</div>
                  <div className="text-xs text-slate-500 mt-1">{data.symbol}</div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
                    <div className="text-slate-500 text-xs">MA5</div>
                    <div className="text-lg font-mono text-emerald-400">{data.analysis.ma5?.toFixed(2)}</div>
                  </div>
                  <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
                    <div className="text-slate-500 text-xs">MA10</div>
                    <div className="text-lg font-mono text-cyan-400">{data.analysis.ma10?.toFixed(2)}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* 1. Short Term Chart */}
              <div className="bg-slate-900/50 backdrop-blur-sm border border-slate-800/60 rounded-xl p-6 shadow-xl">
                <div className="flex items-center gap-2 mb-6 border-b border-slate-800/50 pb-4">
                  <Clock className="w-5 h-5 text-sky-400" />
                  <h2 className="text-lg font-semibold text-slate-100">短期脉搏 <span className="text-sm font-normal text-slate-500 ml-2">(近5日/分钟级)</span></h2>
                </div>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={data.historyShort}>
                      <defs>
                        <linearGradient id="colorShort" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                      <XAxis
                        dataKey="date"
                        stroke="#475569"
                        tickFormatter={(str) => {
                          const d = new Date(str);
                          return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${d.getMinutes() < 10 ? '0' : ''}${d.getMinutes()}`;
                        }}
                        tick={{ fontSize: 10 }}
                        minTickGap={30}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        stroke="#475569"
                        tick={{ fontSize: 10 }}
                        width={50}
                      />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                        itemStyle={{ color: '#cbd5e1' }}
                        labelFormatter={(label) => new Date(label).toLocaleString("zh-CN")}
                      />
                      <Area
                        type="monotone"
                        dataKey="close"
                        stroke="#38bdf8"
                        fill="url(#colorShort)"
                        strokeWidth={2}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 2. Long Term Chart */}
              <div className="bg-slate-900/50 backdrop-blur-sm border border-slate-800/60 rounded-xl p-6 shadow-xl">
                <div className="flex items-center gap-2 mb-6 border-b border-slate-800/50 pb-4">
                  <Calendar className="w-5 h-5 text-amber-500" />
                  <h2 className="text-lg font-semibold text-slate-100">长期趋势 <span className="text-sm font-normal text-slate-500 ml-2">(6个月/日线)</span></h2>
                </div>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={data.historyLong}>
                      <defs>
                        <linearGradient id="colorLong" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                      <XAxis
                        dataKey="date"
                        stroke="#475569"
                        tickFormatter={(str) => new Date(str).toLocaleDateString("zh-CN", { month: 'numeric', day: 'numeric' })}
                        tick={{ fontSize: 10 }}
                        minTickGap={30}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        stroke="#475569"
                        tick={{ fontSize: 10 }}
                        width={50}
                      />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                        itemStyle={{ color: '#cbd5e1' }}
                        labelFormatter={(label) => new Date(label).toLocaleDateString("zh-CN")}
                      />
                      <Line
                        type="monotone"
                        dataKey="close"
                        stroke="#f59e0b"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="ma5"
                        stroke="#10b981"
                        strokeWidth={1}
                        dot={false}
                        strokeDasharray="5 5"
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>

              </div>
            </div>

          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500">
            <Activity className="w-12 h-12 mb-4 opacity-20" />
            <p>输入股票代码或点击上方快捷按钮开始分析</p>
          </div>
        )}
      </div>
    </div>
  );
}
