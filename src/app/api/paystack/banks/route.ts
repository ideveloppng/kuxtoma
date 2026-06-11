import { NextResponse } from 'next/server';

export async function GET() {
  if (!process.env.PAYSTACK_SECRET_KEY) {
    return NextResponse.json({ error: 'Not configured' }, { status: 503 });
  }
  try {
    const res = await fetch(
      'https://api.paystack.co/bank?country=nigeria&currency=NGN&per_page=100&use_cursor=false',
      { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } }
    );
    const data = await res.json();
    // Return only name + code to keep the payload small
    const banks = (data.data as { name: string; code: string }[])
      .map(({ name, code }) => ({ name, code }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return NextResponse.json({ banks });
  } catch (err) {
    console.error('[paystack/banks]', err);
    return NextResponse.json({ error: 'Failed to fetch banks' }, { status: 500 });
  }
}
