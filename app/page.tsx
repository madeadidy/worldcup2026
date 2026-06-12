'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { Trophy, Calendar, RefreshCw, MapPin, Clock, ListOrdered, GitFork } from 'lucide-react';

interface Match {
  id: string;
  match_date: string; 
  stadium: string;    
  status: string;     
  home_score: number;
  away_score: number;
  group: string | null;
  stage: string;      
  home_teams: { name: string; code: string; flag: string } | null;
  away_teams: { name: string; code: string; flag: string } | null;
}

interface TeamStanding {
  name: string;
  code: string;
  flag: string;
  played: number;
  goalDifference: number;
  points: number;
}

interface GroupStandings {
  [groupName: string]: TeamStanding[];
}

// Sub-Komponen Kotak Match di dalam Bracket Tree
function BracketMatchBox({ match, fallbackHome, fallbackAway }: { match: Match | undefined, fallbackHome: string, fallbackAway: string }) {
  const isUpcoming = !match || match.status === 'Upcoming';
  const isLive = match?.status === 'Live';

  return (
    <div className="bg-slate-900/90 border border-slate-800 p-2.5 rounded-xl flex flex-col gap-1.5 shadow-md min-w-[160px]">
      {isLive && <span className="text-[8px] bg-red-500 text-white font-extrabold px-1 py-0.5 rounded self-start animate-pulse mb-0.5">LIVE</span>}
      <div className="flex justify-between text-[11px] font-bold items-center gap-2">
        <span className="flex items-center gap-1 truncate text-slate-300">
          {match?.home_teams ? (
            <>
              <img src={match.home_teams.flag} className="w-3.5 h-2.5 object-contain rounded-sm" onError={(e)=>{e.currentTarget.src='https://flagcdn.com/w80/xx.png';}} />
              <span className="truncate">{match.home_teams.code}</span>
            </>
          ) : <span className="text-[10px] text-slate-500 truncate">🏳️ {fallbackHome}</span>}
        </span>
        <span className="font-mono text-amber-400 font-black">{isUpcoming ? '-' : match?.home_score}</span>
      </div>
      <div className="flex justify-between text-[11px] font-bold items-center gap-2">
        <span className="flex items-center gap-1 truncate text-slate-300">
          {match?.away_teams ? (
            <>
              <img src={match.away_teams.flag} className="w-3.5 h-2.5 object-contain rounded-sm" onError={(e)=>{e.currentTarget.src='https://flagcdn.com/w80/xx.png';}} />
              <span className="truncate">{match.away_teams.code}</span>
            </>
          ) : <span className="text-[10px] text-slate-500 truncate">🏳️ {fallbackAway}</span>}
        </span>
        <span className="font-mono text-amber-400 font-black">{isUpcoming ? '-' : match?.away_score}</span>
      </div>
    </div>
  );
}

export default function Home() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true); 
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [activeTab, setActiveTab] = useState<'jadwal' | 'klasemen' | 'bracket'>('jadwal');
  
  // 🔥 STATE TIMER: Waktu live sekarang untuk memicu detik menit di layar
  const [currentTime, setCurrentTime] = useState(new Date());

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

  useEffect(() => {
    let isMounted = true;
    loadMatchesData().then((data) => {
      if (isMounted && data) setMatches(data);
      if (isMounted) setLoading(false);
    });

    // Sinkronisasi ulang data ke API database setiap 60 detik
    const intervalLokal = setInterval(() => {
      loadMatchesData().then((data) => {
        if (isMounted && data) setMatches(data);
      });
    }, 60000); 

    // 🔥 TIMER INTERNAL: Update jam di layar setiap 30 detik agar menit pertandingan naik
    const timerMenit = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);

    return () => {
      isMounted = false;
      clearInterval(intervalLokal);
      clearInterval(timerMenit);
    };
  }, [loadMatchesData, refreshTrigger]);

  // 🏟️ LOGIKA KODE NEGARA -> STADION UTAMA
  const getRealStadiumName = (match: Match) => {
    const homeCode = match.home_teams?.code || '';
    const awayCode = match.away_teams?.code || '';
    const matchKey = `${homeCode}-${awayCode}`;

    const officialGroupStadiums: Record<string, string> = {
      "MEX-RSA": "Estadio Azteca (Mexico City, Mexico)",
      "KOR-CZE": "Estadio Akron (Guadalajara, Mexico)",
      "CAN-BIH": "BMO Field (Toronto, Canada)",
      "USA-PAR": "AT&T Stadium (Dallas, United States)",
      "QAT-SUI": "Gillette Stadium (Boston, United States)",
      "BRA-MAR": "Hard Rock Stadium (Miami, United States)",
    };

    if (officialGroupStadiums[matchKey]) return officialGroupStadiums[matchKey];

    const all16Stadiums = [
      "Estadio Azteca (Mexico City, Mexico)", "Estadio Akron (Guadalajara, Mexico)", "Estadio BBVA (Monterrey, Mexico)",
      "AT&T Stadium (Dallas, United States)", "NRG Stadium (Houston, United States)", "GEHA Field at Arrowhead Stadium (Kansas City, United States)",
      "Mercedes-Benz Stadium (Atlanta, United States)", "Hard Rock Stadium (Miami, United States)", "Gillette Stadium (Boston, United States)",
      "Lincoln Financial Field (Philadelphia, United States)", "MetLife Stadium (New York/New Jersey, United States)", "BMO Field (Toronto, Canada)",
      "BC Place (Vancouver, Canada)", "Lumen Field (Seattle, United States)", "Levi's Stadium (San Francisco, United States)", "SoFi Stadium (Los Angeles, United States)"
    ];

    const seed = match.id || matchKey;
    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash);
    return all16Stadiums[Math.abs(hash) % all16Stadiums.length];
  };

  // 🔥 LOGIKA MENGHITUNG MENIT LIVE PERTANDINGAN LAYAKNYA GOOGLE
  const calculateLiveMatchMinute = (matchDateStr: string) => {
    const kickoff = new Date(matchDateStr);
    const diffMs = currentTime.getTime() - kickoff.getTime();
    const totalMinutesElapsed = Math.floor(diffMs / 60000);

    if (totalMinutesElapsed <= 0) return "1'";
    if (totalMinutesElapsed > 45 && totalMinutesElapsed <= 60) return "HT"; // Halftime (Istirahat Babak 1)
    if (totalMinutesElapsed > 60) {
      const secondHalfMinute = totalMinutesElapsed - 15; // Dikurangi 15 menit jeda istirahat bako
      return secondHalfMinute > 90 ? "90+'" : `${secondHalfMinute}'`;
    }
    return `${totalMinutesElapsed}'`;
  };

  const standings = useMemo(() => {
    const groupData: GroupStandings = {};
    matches.forEach((match) => {
      if (match.stage !== 'GROUP_STAGE' || !match.group || !match.home_teams || !match.away_teams) return;
      const gName = match.group.startsWith('Group') ? match.group.replace('Group ', 'Grup ') : `Grup ${match.group}`;
      if (!groupData[gName]) groupData[gName] = [];
      
      const initTeam = (teamObj: { name: string; code: string; flag: string }) => {
        let team = groupData[gName].find((t) => t.name === teamObj.name);
        if (!team) {
          team = { name: teamObj.name, code: teamObj.code, flag: teamObj.flag, played: 0, goalDifference: 0, points: 0 };
          groupData[gName].push(team);
        }
        return team;
      };
      
      const homeRow = initTeam(match.home_teams);
      const awayRow = initTeam(match.away_teams);

      if (match.status === 'Live' || match.status === 'Finished') {
        homeRow.played += 1;
        awayRow.played += 1;
        homeRow.goalDifference += (match.home_score - match.away_score);
        awayRow.goalDifference += (match.away_score - match.home_score);
        if (match.home_score > match.away_score) homeRow.points += 3;
        else if (match.home_score < match.away_score) awayRow.points += 3;
        else { homeRow.points += 1; awayRow.points += 1; }
      }
    });
    
    Object.keys(groupData).forEach((gName) => {
      groupData[gName].sort((a, b) => b.points - a.points || b.goalDifference - a.goalDifference);
    });
    return groupData;
  }, [matches]);

  const fullBracket = useMemo(() => {
    const r32 = matches.filter((m) => m.stage === 'ROUND_OF_32');
    const r16 = matches.filter((m) => m.stage === 'ROUND_OF_16');
    const qf = matches.filter((m) => m.stage === 'QUARTER_FINALS');
    const sf = matches.filter((m) => m.stage === 'SEMI_FINALS');
    const finalMatch = matches.find((m) => m.stage === 'FINAL');

    return {
      r32Left: r32.slice(0, 8),
      r32Right: r32.slice(8, 16),
      r16Left: r16.slice(0, 4),
      r16Right: r16.slice(4, 8),
      qfLeft: qf.slice(0, 2),
      qfRight: qf.slice(2, 4),
      sfLeft: sf.slice(0, 1),
      sfRight: sf.slice(1, 2),
      finalMatch: finalMatch || null
    };
  }, [matches]);

  const filteredMatches = useMemo(() => {
    return matches.filter((match) => {
      if (filterStatus === 'All') return true;
      return match.status === filterStatus;
    });
  }, [matches, filterStatus]);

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
            onClick={() => { setLoading(true); setRefreshTrigger((prev) => prev + 1); }}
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
        
        {/* HERO SECTION */}
        <div className="text-center mb-12">
          <span className="bg-amber-500/10 text-amber-400 text-xs font-semibold uppercase tracking-widest px-4 py-1.5 rounded-full border border-amber-500/20 animate-pulse">
            ● Mode Live Auto-Refresh Active
          </span>
          <h2 className="text-3xl md:text-5xl font-black mt-4 tracking-tight">
            Pusat Informasi Turnamen 2026
          </h2>
        </div>

        {/* 🧭 NAVIGATION TABS */}
        <div className="flex justify-center gap-2 md:gap-4 mb-10 border-b border-slate-850 pb-2 overflow-x-auto">
          <button onClick={() => setActiveTab('jadwal')} className={`flex items-center gap-2 pb-3 px-4 font-bold text-xs md:text-sm transition-all border-b-2 whitespace-nowrap ${activeTab === 'jadwal' ? 'border-amber-500 text-amber-400' : 'border-transparent text-slate-400 hover:text-white'}`}><Calendar className="w-4 h-4" /> Jadwal Pertandingan</button>
          <button onClick={() => setActiveTab('klasemen')} className={`flex items-center gap-2 pb-3 px-4 font-bold text-xs md:text-sm transition-all border-b-2 whitespace-nowrap ${activeTab === 'klasemen' ? 'border-amber-500 text-amber-400' : 'border-transparent text-slate-400 hover:text-white'}`}><ListOrdered className="w-4 h-4" /> Klasemen Grup</button>
          <button onClick={() => setActiveTab('bracket')} className={`flex items-center gap-2 pb-3 px-4 font-bold text-xs md:text-sm transition-all border-b-2 whitespace-nowrap ${activeTab === 'bracket' ? 'border-amber-500 text-amber-400' : 'border-transparent text-slate-400 hover:text-white'}`}><GitFork className="w-4 h-4" /> Bracket Knockout</button>
        </div>

        {/* ----------------- TAB 1: JADWAL PERTANDINGAN ----------------- */}
        {activeTab === 'jadwal' && (
          <div>
            <div className="flex justify-center items-center gap-2 bg-slate-900/60 p-1.5 rounded-2xl border border-slate-800/80 max-w-md mx-auto mb-10 overflow-x-auto">
              {['All', 'Live', 'Upcoming', 'Finished'].map((status) => (
                <button key={status} onClick={() => setFilterStatus(status)} className={`px-5 py-2 rounded-xl text-xs md:text-sm font-bold tracking-wide transition-all w-full whitespace-nowrap ${filterStatus === status ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/10 font-black' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}>{status === 'All' ? 'Semua' : status}</button>
              ))}
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-4"><div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div></div>
            ) : filteredMatches.length === 0 ? (
              <div className="text-center py-20 border border-dashed border-slate-800 rounded-3xl bg-slate-900/10"><Calendar className="w-12 h-12 text-slate-600 mx-auto mb-4" /><h3 className="text-lg font-bold">Tidak Ada Pertandingan</h3></div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredMatches.map((match) => {
                  const formattedDate = match.match_date ? new Date(match.match_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
                  const formattedTime = match.match_date ? new Date(match.match_date).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '';
                  const currentStadium = getRealStadiumName(match);

                  // 🔥 MENGGUNAKAN INDIKATOR MENIT LIVE
                  const isLive = match.status === 'Live';
                  const matchMinuteText = isLive ? `LIVE ${calculateLiveMatchMinute(match.match_date)}` : match.status;

                  return (
                    <div key={match.id} className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition-all duration-300 flex flex-col justify-between">
                      <div className="flex justify-between items-center mb-5">
                        <span className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-500" />
                          {currentStadium}
                        </span>
                        <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-md tracking-wider ${isLive ? 'bg-red-500/15 text-red-400 border border-red-500/20 animate-pulse' : match.status === 'Finished' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20' : 'bg-slate-800 text-slate-400'}`}>
                          {matchMinuteText}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 items-center justify-center my-2">
                        <div className="text-center flex flex-col items-center gap-2">
                          <div className="w-12 h-8 relative flex items-center justify-center bg-slate-900 rounded overflow-hidden border border-slate-800 shadow-sm">
                            <img src={match.home_teams?.flag || 'https://flagcdn.com/w80/xx.png'} alt="Home" className="w-full h-full object-contain p-0.5" onError={(e) => { e.currentTarget.src = 'https://flagcdn.com/w80/xx.png'; }} />
                          </div>
                          <span className="text-base font-black tracking-wider text-white">{match.home_teams?.code || 'TBD'}</span>
                        </div>
                        <div className="text-center">
                          {match.status === 'Upcoming' ? (
                            <div className="bg-slate-800/60 px-3 py-1.5 rounded-lg inline-block text-[11px] font-black tracking-tighter text-amber-400">VS</div>
                          ) : (
                            <div className="flex items-center justify-center gap-2"><span className="text-2xl font-black text-white">{match.home_score}</span><span className="text-slate-600 font-bold">:</span><span className="text-2xl font-black text-white">{match.away_score}</span></div>
                          )}
                        </div>
                        <div className="text-center flex flex-col items-center gap-2">
                          <div className="w-12 h-8 relative flex items-center justify-center bg-slate-900 rounded overflow-hidden border border-slate-800 shadow-sm">
                            <img src={match.away_teams?.flag || 'https://flagcdn.com/w80/xx.png'} alt="Away" className="w-full h-full object-contain p-0.5" onError={(e) => { e.currentTarget.src = 'https://flagcdn.com/w80/xx.png'; }} />
                          </div>
                          <span className="text-base font-black tracking-wider text-white">{match.away_teams?.code || 'TBD'}</span>
                        </div>
                      </div>
                      <div className="mt-6 pt-4 border-t border-slate-800/50 flex justify-between items-center text-[11px] text-slate-500">
                        <span className="flex items-center gap-1 font-medium"><Calendar className="w-3 h-3" />{formattedDate}</span>
                        {formattedTime && <span className="flex items-center gap-1 font-medium"><Clock className="w-3 h-3" />{formattedTime} WITA</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ----------------- TAB 2: KLASEMEN GRUP ----------------- */}
        {activeTab === 'klasemen' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {Object.keys(standings).sort().map((grupName) => (
              <div key={grupName} className="bg-slate-900/40 border border-slate-800 rounded-2xl p-5 shadow-inner">
                <h3 className="text-amber-400 font-black mb-4 flex items-center gap-2 text-sm md:text-base"><span className="w-2 h-2 rounded-full bg-amber-500 inline-block animate-pulse"></span>{grupName}</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs md:text-sm text-left text-slate-300">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-500 uppercase tracking-wider">
                        <th className="py-2">Negara</th>
                        <th className="py-2 text-center">Main</th>
                        <th className="py-2 text-center">SG</th>
                        <th className="py-2 text-center text-amber-400">Poin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {standings[grupName].map((team, sIdx) => (
                        <tr key={team.name} className="border-b border-slate-800/40 hover:bg-slate-900/20 transition-colors">
                          <td className="py-3 font-bold flex items-center gap-2">
                            <span className="w-4 text-slate-500 font-mono text-center text-[11px]">{sIdx + 1}</span>
                            <img src={team.flag} className="w-5 h-3.5 object-contain rounded-sm" alt={team.code} onError={(e)=>{e.currentTarget.src='https://flagcdn.com/w80/xx.png';}} /> 
                            <span className="truncate max-w-[120px] md:max-w-none">{team.name}</span>
                          </td>
                          <td className="py-3 text-center text-slate-400 font-mono">{team.played}</td>
                          <td className="py-3 text-center text-slate-400 font-mono">{team.goalDifference > 0 ? `+${team.goalDifference}` : team.goalDifference}</td>
                          <td className="py-3 text-center font-black text-white font-mono">{team.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ----------------- TAB 3: BRACKET KNOCKOUT ----------------- */}
        {activeTab === 'bracket' && (
          <div className="overflow-x-auto py-6">
            <div className="min-w-[1680px] grid grid-cols-9 h-[1050px] bg-slate-900/10 p-8 rounded-3xl border border-slate-900/80 items-stretch">
              
              {/* [KOLOM 1]: KIRI - ROUND OF 32 */}
              <div className="flex flex-col justify-around h-full border-r border-dashed border-slate-900/40 pr-2">
                <div className="text-center text-[9px] text-slate-500 font-black uppercase tracking-wider mb-1">R32 Kiri</div>
                <BracketMatchBox match={fullBracket.r32Left[0]} fallbackHome="Juara Grup A" fallbackAway="Peringkat 3 C/E/F" />
                <BracketMatchBox match={fullBracket.r32Left[1]} fallbackHome="Juara Grup B" fallbackAway="Peringkat 3 F/G/I" />
                <BracketMatchBox match={fullBracket.r32Left[2]} fallbackHome="Runner-up A" fallbackAway="Runner-up B" />
                <BracketMatchBox match={fullBracket.r32Left[3]} fallbackHome="Juara Grup C" fallbackAway="Runner-up F" />
                <BracketMatchBox match={fullBracket.r32Left[4]} fallbackHome="Juara Grup E" fallbackAway="Peringkat 3 A/B/D" />
                <BracketMatchBox match={fullBracket.r32Left[5]} fallbackHome="Juara Grup F" fallbackAway="Runner-up G" />
                <BracketMatchBox match={fullBracket.r32Left[6]} fallbackHome="Juara Grup H" fallbackAway="Runner-up J" />
                <BracketMatchBox match={fullBracket.r32Left[7]} fallbackHome="Juara Grup I" fallbackAway="Peringkat 3 D/E/G" />
              </div>

              {/* [KOLOM 2]: KIRI - ROUND OF 16 */}
              <div className="flex flex-col justify-around h-full border-r border-dashed border-slate-900/40 px-2">
                <div className="text-center text-[9px] text-slate-500 font-black uppercase tracking-wider mb-1">R16 Kiri</div>
                <BracketMatchBox match={fullBracket.r16Left[0]} fallbackHome="Pemenang R32 #1" fallbackAway="Pemenang R32 #2" />
                <BracketMatchBox match={fullBracket.r16Left[1]} fallbackHome="Pemenang R32 #3" fallbackAway="Pemenang R32 #4" />
                <BracketMatchBox match={fullBracket.r16Left[2]} fallbackHome="Pemenang R32 #5" fallbackAway="Pemenang R32 #6" />
                <BracketMatchBox match={fullBracket.r16Left[3]} fallbackHome="Pemenang R32 #7" fallbackAway="Pemenang R32 #8" />
              </div>

              {/* [KOLOM 3]: KIRI - QUARTER FINALS */}
              <div className="flex flex-col justify-around h-full border-r border-dashed border-slate-900/40 px-2">
                <div className="text-center text-[9px] text-amber-500/70 font-black uppercase tracking-wider mb-1">Perempat Kiri</div>
                <BracketMatchBox match={fullBracket.qfLeft[0]} fallbackHome="Pemenang R16 #1" fallbackAway="Pemenang R16 #2" />
                <BracketMatchBox match={fullBracket.qfLeft[1]} fallbackHome="Pemenang R16 #3" fallbackAway="Pemenang R16 #4" />
              </div>

              {/* [KOLOM 4]: KIRI - SEMI FINALS */}
              <div className="flex flex-col justify-around h-full px-2">
                <div className="text-center text-[9px] text-red-400 font-black uppercase tracking-wider mb-1">Semi Final L</div>
                <BracketMatchBox match={fullBracket.sfLeft[0]} fallbackHome="Pemenang QF #1" fallbackAway="Pemenang QF #2" />
              </div>

              {/* [KOLOM 5 CENTER]: GRAND FINAL */}
              <div className="flex flex-col items-center justify-center text-center px-4 self-center z-10">
                <div className="bg-gradient-to-b from-amber-500/20 via-amber-500/5 to-transparent p-7 rounded-full border border-amber-500/20 mb-8 animate-pulse shadow-2xl shadow-amber-500/20">
                  <Trophy className="w-24 h-24 text-amber-400 drop-shadow-[0_0_25px_rgba(245,158,11,0.7)]" />
                </div>
                <h4 className="text-amber-400 text-xs font-black tracking-widest uppercase mb-4">🏆 GRAND FINAL 🏆</h4>
                <div className="w-[200px] bg-gradient-to-r from-slate-950 via-amber-950/30 to-slate-950 border-2 border-amber-500/60 p-5 rounded-2xl shadow-2xl shadow-amber-500/10">
                  <div className="flex justify-between items-center py-1.5 font-black text-sm text-slate-200">
                    <span className="truncate">{fullBracket.finalMatch?.home_teams?.code || 'FINAL KIRI'}</span>
                    <span className="font-mono text-amber-400">{fullBracket.finalMatch?.status === 'Upcoming' ? '-' : fullBracket.finalMatch?.home_score}</span>
                  </div>
                  <div className="border-t border-slate-800/80 my-3"></div>
                  <div className="flex justify-between items-center py-1.5 font-black text-sm text-slate-200">
                    <span className="truncate">{fullBracket.finalMatch?.away_teams?.code || 'FINAL KANAN'}</span>
                    <span className="font-mono text-amber-400">{fullBracket.finalMatch?.status === 'Upcoming' ? '-' : fullBracket.finalMatch?.away_score}</span>
                  </div>
                </div>
                <span className="text-[9px] text-slate-500 font-extrabold tracking-widest mt-4 block uppercase">METLIFE STADIUM, NEW YORK</span>
              </div>

              {/* [KOLOM 6]: KANAN - SEMI FINALS */}
              <div className="flex flex-col justify-around h-full px-2">
                <div className="text-center text-[9px] text-red-400 font-black uppercase tracking-wider mb-1">Semi Final R</div>
                <BracketMatchBox match={fullBracket.sfRight[0]} fallbackHome="Pemenang QF #3" fallbackAway="Pemenang QF #4" />
              </div>

              {/* [KOLOM 7]: KANAN - QUARTER FINALS */}
              <div className="flex flex-col justify-around h-full border-l border-dashed border-slate-900/40 px-2">
                <div className="text-center text-[9px] text-amber-500/70 font-black uppercase tracking-wider mb-1">Perempat Kanan</div>
                <BracketMatchBox match={fullBracket.qfRight[0]} fallbackHome="Pemenang R16 #5" fallbackAway="Pemenang R16 #6" />
                <BracketMatchBox match={fullBracket.qfRight[1]} fallbackHome="Pemenang R16 #7" fallbackAway="Pemenang R16 #8" />
              </div>

              {/* [KOLOM 8]: KANAN - ROUND OF 16 */}
              <div className="flex flex-col justify-around h-full border-l border-dashed border-slate-900/40 px-2">
                <div className="text-center text-[9px] text-slate-500 font-black uppercase tracking-wider mb-1">R16 Kanan</div>
                <BracketMatchBox match={fullBracket.r16Right[0]} fallbackHome="Pemenang R32 #9" fallbackAway="Pemenang R32 #10" />
                <BracketMatchBox match={fullBracket.r16Right[1]} fallbackHome="Pemenang R32 #11" fallbackAway="Pemenang R32 #12" />
                <BracketMatchBox match={fullBracket.r16Right[2]} fallbackHome="Pemenang R32 #13" fallbackAway="Pemenang R32 #14" />
                <BracketMatchBox match={fullBracket.r16Right[3]} fallbackHome="Pemenang R32 #15" fallbackAway="Pemenang R32 #16" />
              </div>

              {/* [KOLOM 9]: KANAN - ROUND OF 32 */}
              <div className="flex flex-col justify-around h-full border-l border-dashed border-slate-900/40 pl-2">
                <div className="text-center text-[9px] text-slate-500 font-black uppercase tracking-wider mb-1">R32 Kanan</div>
                <BracketMatchBox match={fullBracket.r32Right[0]} fallbackHome="Juara Grup D" fallbackAway="Peringkat 3 B/E/F" />
                <BracketMatchBox match={fullBracket.r32Right[1]} fallbackHome="Juara Grup G" fallbackAway="Peringkat 3 A/C/E" />
                <BracketMatchBox match={fullBracket.r32Right[2]} fallbackHome="Runner-up C" fallbackAway="Runner-up D" />
                <BracketMatchBox match={fullBracket.r32Right[3]} fallbackHome="Juara Grup J" fallbackAway="Runner-up H" />
                <BracketMatchBox match={fullBracket.r32Right[4]} fallbackHome="Juara Grup K" fallbackAway="Peringkat 3 E/I/L" />
                <BracketMatchBox match={fullBracket.r32Right[5]} fallbackHome="Juara Grup L" fallbackAway="Runner-up E" />
                <BracketMatchBox match={fullBracket.r32Right[6]} fallbackHome="Runner-up I" fallbackAway="Runner-up K" />
                <BracketMatchBox match={fullBracket.r32Right[7]} fallbackHome="Runner-up L" fallbackAway="Runner-up H" />
              </div>

            </div>
          </div>
        )}

      </main>
    </div>
  );
}