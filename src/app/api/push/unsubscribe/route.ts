import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// POST /api/push/unsubscribe - Remove push subscription
export async function POST(request: NextRequest) {
  try {
    const subscription = await request.json();
    const supabase = await createClient();
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Remove subscription from database
    const { error } = await supabase
      .from('push_subscriptions')
      .delete()
      .eq('user_id', user.id)
      .eq('endpoint', subscription.endpoint);

    if (error) {
      console.error('Error removing push subscription:', error);
      throw error;
    }

    console.log('✅ Push subscription removed for user:', user.id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error in /api/push/unsubscribe:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to remove subscription' },
      { status: 500 }
    );
  }
}
