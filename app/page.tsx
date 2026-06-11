'use client';

import { useEffect, useState, useCallback } from 'react';
import { Trophy, Calendar, RefreshCw, MapPin, Clock } from 'lucide-react';

interface Match {
  id: string;
  match_date: string;
  stadium: string;
  status: string;
  home_score: number;
  away_score: number;
  home_teams: { name: string; code: string; flag: string } | null;
  away_teams: { name: string; code: string; flag: string } | null;
}

export default function Home() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true); 
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // ✅ 1. Fungsi Murni: Hanya mengambil data & me-return hasilnya (Bebas dari setState)
  const loadMatchesData = useCallback(async (): Promise<Match[] | null> => {
    try {
      const res = await fetch('/api/matches?v=' + Math.random());
      const json = await res.json();
      return json.success ? json.data : null;
    } catch (err) {
      console.error('Gagal mengambil data matches:', err);
      return null;
    }
  }, []);

  // ✅ 2. useEffect dijamin bersih karena setState dibungkus di dalam blok .then() asinkronus
  useEffect(() => {
    let isMounted = true;

    // Ambil data pertama kali saat halaman dimuat
    loadMatchesData().then((data) => {
      if (isMounted && data) {
        setMatches(data);
      }
      if (isMounted) {
        setLoading(false);
      }
    });

    // Refresh otomatis dari Supabase internal setiap 60 detik
    const intervalLokal = setInterval(() => {
      loadMatchesData().then((data) => {
        if (isMounted && data) {
          setMatches(data);
        }
      });
    }, 60000); 

    return () => {
      isMounted = false;
      clearInterval(intervalLokal);
    };
  }, [loadMatchesData, refreshTrigger]);

  const filteredMatches = matches.filter((match) => {
    if (filterStatus === 'All') return true;
    return match.status === filterStatus;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans antialiased selection:bg-amber-500 selection:text-slate-900">
      
      {/* HEADER */}
      <header className="border-b border-slate-800/80 bg-slate-900/40 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-amber-500 to-yellow-400 p-2 rounded-xl shadow-lg shadow-amber-500/10">
              <Trophy className="text-slate-950 w-6 h-6 font-bold" />
            </div>
            <h1 className="text-lg md:text-xl font-black tracking-wider bg-gradient-to-r from-amber-400 via-yellow-200 to-white bg-clip-text text-transparent">
              WORLD CUP 2026 <span className="text-amber-500 font-light text-sm tracking-normal block md:inline md:ml-1">Tracker</span>
            </h1>
          </div>
          
          <button 
            onClick={() => {
              setLoading(true);
              setRefreshTrigger((prev) => prev + 1);
            }}
            disabled={loading}
            className="flex items-center gap-2 bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white px-4 py-2 rounded-xl text-sm font-medium transition-all border border-slate-700/50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh Manual</span>
          </button>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="max-w-7xl mx-auto px-4 py-10">
        
        <div className="text-center mb-12">
          <span className="bg-amber-500/10 text-amber-400 text-xs font-semibold uppercase tracking-widest px-4 py-1.5 rounded-full border border-amber-500/20 animate-pulse">
            ● Mode Live Auto-Refresh Aktif
          </span>
          <h2 className="text-3xl md:text-5xl font-black mt-4 tracking-tight">
            Pusat Informasi Turnamen 2026
          </h2>
        </div>

        {/* TAB FILTER */}
        <div className="flex justify-center items-center gap-2 bg-slate-900/60 p-1.5 rounded-2xl border border-slate-800/80 max-w-md mx-auto mb-10 overflow-x-auto">
          {['All', 'Live', 'Upcoming', 'Finished'].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-5 py-2 rounded-xl text-xs md:text-sm font-bold tracking-wide transition-all w-full whitespace-nowrap ${
                filterStatus === status
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/10'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              {status === 'All' ? 'Semua' : status}
            </button>
          ))}
        </div>

        {/* GRID CARDS */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-slate-400 text-sm font-medium animate-pulse">Mengambil data turnamen...</p>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-slate-800 rounded-3xl bg-slate-900/10">
            <Calendar className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <h3 className="text-lg font-bold">Tidak Ada Pertandingan</h3>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredMatches.map((match) => {
              const formattedDate = new Date(match.match_date).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              });
              const formattedTime = new Date(match.match_date).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div 
                  key={match.id}
                  className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition-all duration-300 flex flex-col justify-between"
                >
                  <div className="flex justify-between items-center mb-5">
                    <span className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-500" />
                      {match.stadium || 'TBD'}
                    </span>
                    <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-md tracking-wider ${
                      match.status === 'Live' 
                        ? 'bg-red-500/15 text-red-400 border border-red-500/20 animate-pulse'
                        : match.status === 'Finished'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                        : 'bg-slate-800 text-slate-400'
                    }`}>
                      {match.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 items-center justify-center my-2">
                    {/* Home Team */}
                    <div className="text-center flex flex-col items-center gap-2">
                      <div className="w-12 h-8 relative flex items-center justify-center bg-slate-900 rounded overflow-hidden border border-slate-800 shadow-sm">
                        <img 
                          src={match.home_teams?.flag || 'https://flagcdn.com/w80/xx.png'} 
                          alt={match.home_teams?.name || 'Home'}
                          className="w-full h-full object-contain p-0.5"
                          onError={(e) => { e.currentTarget.src = 'https://flagcdn.com/w80/xx.png'; }}
                        />
                      </div>
                      <div className="flex flex-col items-center">
                        <span className="text-base font-black tracking-wider text-white">
                          {match.home_teams?.code || 'TBD'}
                        </span>
                        <span className="text-[10px] font-medium text-slate-400 line-clamp-1">
                          {match.home_teams?.name}
                        </span>
                      </div>
                    </div>

                    {/* Score / VS */}
                    <div className="text-center">
                      {match.status === 'Upcoming' ? (
                        <div className="bg-slate-800/60 px-3 py-1.5 rounded-lg inline-block text-[11px] font-black tracking-tighter text-amber-400">
                          VS
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-2">
                          <span className="text-2xl font-black text-white">{match.home_score}</span>
                          <span className="text-slate-600 font-bold">:</span>
                          <span className="text-2xl font-black text-white">{match.away_score}</span>
                        </div>
                      )}
                    </div>

                    {/* Away Team */}
                    <div className="text-center flex flex-col items-center gap-2">
                      <div className="w-12 h-8 relative flex items-center justify-center bg-slate-900 rounded overflow-hidden border border-slate-800 shadow-sm">
                        <img 
                          src={match.away_teams?.flag || 'https://flagcdn.com/w80/xx.png'} 
                          alt={match.away_teams?.name || 'Away'}
                          className="w-full h-full object-contain p-0.5"
                          onError={(e) => { e.currentTarget.src = 'https://flagcdn.com/w80/xx.png'; }}
                        />
                      </div>
                      <div className="flex flex-col items-center">
                        <span className="text-base font-black tracking-wider text-white">
                          {match.away_teams?.code || 'TBD'}
                        </span>
                        <span className="text-[10px] font-medium text-slate-400 line-clamp-1">
                          {match.away_teams?.name}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-800/50 flex justify-between items-center text-[11px] text-slate-500">
                    <span className="flex items-center gap-1 font-medium">
                      <Calendar className="w-3 h-3" />
                      {formattedDate}
                    </span>
                    <span className="flex items-center gap-1 font-medium">
                      <Clock className="w-3 h-3" />
                      {formattedTime} WITA
                    </span>
                  </div>

                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}