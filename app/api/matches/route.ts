import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // 🟢 PASTIKAN 'group' dan 'stage' tertulis di dalam select bawah ini
    const { data, error } = await supabase
      .from('matches')
      .select(`
        id,
        match_date,
        stadium,
        status,
        home_score,
        away_score,
        group,
        stage,
        home_teams:teams!home_team_id(name, code, flag),
        away_teams:teams!away_team_id(name, code, flag)
      `)
      .order('match_date', { ascending: true });

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true, data });
  } catch (e) {
    console.error('Eror di API matches:', e);
    return NextResponse.json({ success: false, error: 'Gagal mengambil data matches' }, { status: 500 });
  }
}