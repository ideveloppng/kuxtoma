import { NextRequest, NextResponse } from 'next/server';
import { verifyFirebaseToken } from '@/lib/api-auth';

const PLATFORM_FEE = parseFloat(process.env.PAYSTACK_PLATFORM_FEE_PERCENT ?? '0');

// GET /api/paystack/subaccount?account_number=XXX&bank_code=XXX
// Resolves an account number to get the account holder name (live preview)
export async function GET(req: NextRequest) {
  if (!process.env.PAYSTACK_SECRET_KEY) {
    return NextResponse.json({ error: 'Not configured' }, { status: 503 });
  }
  const { searchParams } = new URL(req.url);
  const accountNumber = searchParams.get('account_number');
  const bankCode      = searchParams.get('bank_code');

  if (!accountNumber || !bankCode) {
    return NextResponse.json({ error: 'Missing account_number or bank_code' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://api.paystack.co/bank/resolve?account_number=${accountNumber}&bank_code=${bankCode}`,
      { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } }
    );
    const data = await res.json();
    if (!data.status) {
      return NextResponse.json({ error: data.message ?? 'Could not resolve account' }, { status: 422 });
    }
    return NextResponse.json({ accountName: data.data.account_name });
  } catch (err) {
    console.error('[paystack/subaccount resolve]', err);
    return NextResponse.json({ error: 'Resolution failed' }, { status: 500 });
  }
}

// POST /api/paystack/subaccount
// Finds existing OR creates a new Paystack subaccount for the vendor.
// Returns the subaccount code — the client saves it to Firestore using the
// regular SDK (avoids Admin SDK dependency for this operation).
export async function POST(req: NextRequest) {
  const uid = await verifyFirebaseToken(req);
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!process.env.PAYSTACK_SECRET_KEY) {
    return NextResponse.json({ error: 'Not configured' }, { status: 503 });
  }

  let bankCode: string, accountNumber: string, businessName: string;
  try {
    ({ bankCode, accountNumber, businessName } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (!bankCode || !accountNumber || !businessName) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const headers = {
    Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
    'Content-Type': 'application/json',
  };

  try {
    // 1. Check if a subaccount already exists for this account number + bank
    //    to prevent duplicates when the vendor retries.
    const listRes  = await fetch(
      'https://api.paystack.co/subaccount?perPage=100&page=1',
      { headers }
    );
    const listData = await listRes.json();
    const existing = (listData.data as Array<{
      account_number: string;
      settlement_bank: string;
      subaccount_code: string;
    }> ?? []).find(
      (s) => s.account_number === accountNumber && s.settlement_bank === bankCode
    );

    if (existing) {
      return NextResponse.json({ subaccountCode: existing.subaccount_code });
    }

    // 2. No existing subaccount — create one
    const createRes  = await fetch('https://api.paystack.co/subaccount', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        business_name:     businessName,
        settlement_bank:   bankCode,
        account_number:    accountNumber,
        percentage_charge: PLATFORM_FEE,
      }),
    });
    const createData = await createRes.json();

    if (!createData.status) {
      return NextResponse.json(
        { error: createData.message ?? 'Failed to create subaccount' },
        { status: 422 }
      );
    }

    return NextResponse.json({ subaccountCode: createData.data.subaccount_code });
  } catch (err) {
    console.error('[paystack/subaccount]', err);
    return NextResponse.json({ error: 'Subaccount request failed' }, { status: 500 });
  }
}
