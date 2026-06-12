import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const API_TOKEN = "15201ca4a8d446ca91be7b9250a67d7b";

interface FootballDataTeam {
  name: string;
  tla?: string | null;
  crest?: string | null;
}

interface FootballDataMatch {
  homeTeam: FootballDataTeam;
  awayTeam: FootballDataTeam;
  status: string;
  utcDate: string;
  venue?: string | null;
  group?: string | null; // Tambahan properti grup dari API
  stage: string; // Tambahan properti stage dari API
  score?: {
    fullTime?: {
      home: number | null;
      away: number | null;
    } | null;
  } | null;
}

export async function GET() {
  try {
    // GANTI BAGIAN FETCH DI DALAM app/api/sync/route.ts MENJADI SEPERTI INI:

    const res = await fetch("https://api.football-data.org/v4/competitions/WC/matches", {
      headers: {
        "X-Auth-Token": API_TOKEN,
      },
      cache: "no-store", // 🔥 ISI BARIS INI: Memaksa Vercel mengambil data baru tanpa cache
      next: { revalidate: 0 },
    });

    const availableRequests = res.headers.get("x-requests-available-minute");
    const counterResetSeconds = res.headers.get("x-requestcounter-reset");

    if (res.status === 429) {
      return NextResponse.json(
        {
          success: false,
          error: "Rate Limit!",
          waktu_tunggu: `${counterResetSeconds || 60} detik`,
        },
        { status: 429 },
      );
    }

    if (!res.ok) {
      throw new Error(`API error: ${res.status}`);
    }

    const data = await res.json();
    const matchesData: FootballDataMatch[] = data.matches || [];

    await supabase.from("matches").delete().neq("id", "00000000-0000-0000-0000-000000000000");

    let inserted = 0;
    for (let i = 0; i < matchesData.length; i++) {
      const match = matchesData[i];

      const upsertTeam = async (teamObj: FootballDataTeam | null | undefined) => {
        if (!teamObj || !teamObj.name) return null;
        const { data: team, error } = await supabase
          .from("teams")
          .upsert(
            {
              name: teamObj.name,
              code: teamObj.tla || teamObj.name.substring(0, 3).toUpperCase(),
              flag: teamObj.crest || "https://flagcdn.com/w80/xx.png",
            },
            { onConflict: "name" },
          )
          .select("id")
          .single();

        if (error || !team) return null;
        return team;
      };

      const home = await upsertTeam(match.homeTeam);
      const away = await upsertTeam(match.awayTeam);

      if (!home || !away) continue;

      let appStatus = "Upcoming";
      if (match.status === "FINISHED") appStatus = "Finished";
      if (match.status === "IN_PLAY" || match.status === "PAUSED") appStatus = "Live";

      // Normalisasi teks nama grup agar lebih cantik dibaca di UI
      const cleanGroup = match.group ? match.group.replace("GROUP_", "Grup ") : null;

      await supabase.from("matches").insert({
        id: `00000000-0000-0000-0000-${String(i + 1).padStart(12, "0")}`,
        home_team_id: home.id,
        away_team_id: away.id,
        match_date: match.utcDate,
        stadium: match.venue || "TBD",
        status: appStatus,
        home_score: match.score?.fullTime?.home ?? 0,
        away_score: match.score?.fullTime?.away ?? 0,
        group: cleanGroup, // Masuk ke kolom baru
        stage: match.stage, // Masuk ke kolom baru
      });
      inserted++;
    }

    return NextResponse.json({
      success: true,
      total_matches_inserted: inserted,
      Saran_Daniel_Monitor: {
        sisa_kuota_menit_ini: availableRequests ? Number(availableRequests) : 10,
        detik_menuju_reset_kuota: counterResetSeconds ? Number(counterResetSeconds) : 60,
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ success: false, error: "Gagal sinkronisasi" }, { status: 500 });
  }
}
