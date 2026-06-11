import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // 🟢 PERBAIKAN UTAMA: Mengambil data matches SEKALIGUS melakukan INNER JOIN ke tabel teams
    const { data, error } = await supabase
      .from('matches')
      .select(`
        id,
        match_date,
        stadium,
        status,
        home_score,
        away_score,
        home_teams:teams!matches_home_team_id_fkey (name, code, flag),
        away_teams:teams!matches_away_team_id_fkey (name, code, flag)
      `)
      .order('match_date', { ascending: true }); // Biar jadwalnya urut dari pertandingan pembuka

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      data: data
    });

  } catch (error) {
    console.error('=== ERROR FETCH MATCHES FRONTEND ===', error);
    const errorMessage = error instanceof Error ? error.message : 'Gagal mengambil data matches';
    return NextResponse.json({ success: false, error: errorMessage }, { status: 500 });
  }
}