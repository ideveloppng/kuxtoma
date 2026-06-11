import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

const PLATFORM_FEE = parseFloat(process.env.PAYSTACK_PLATFORM_FEE_PERCENT ?? '0');

// GET /api/paystack/subaccount?account_number=XXX&bank_code=XXX
// Resolves an account number to get the account holder name (for live preview)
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
// Creates a Paystack subaccount and stores the code on the vendor's store
export async function POST(req: NextRequest) {
  if (!process.env.PAYSTACK_SECRET_KEY) {
    return NextResponse.json({ error: 'Not configured' }, { status: 503 });
  }

  let storeId: string, bankCode: string, accountNumber: string, businessName: string;
  try {
    ({ storeId, bankCode, accountNumber, businessName } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (!storeId || !bankCode || !accountNumber || !businessName) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  try {
    // Create subaccount on Kuxtoma's Paystack account
    const res = await fetch('https://api.paystack.co/subaccount', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        business_name:     businessName,
        settlement_bank:   bankCode,
        account_number:    accountNumber,
        percentage_charge: PLATFORM_FEE,
      }),
    });

    const data = await res.json();
    if (!data.status) {
      return NextResponse.json({ error: data.message ?? 'Failed to create subaccount' }, { status: 422 });
    }

    const subaccountCode: string = data.data.subaccount_code;

    // Persist the subaccount code on the store document
    await getAdminDb().doc(`stores/${storeId}`).update({
      paystackSubaccountCode: subaccountCode,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ subaccountCode });
  } catch (err) {
    console.error('[paystack/subaccount create]', err);
    return NextResponse.json({ error: 'Subaccount creation failed' }, { status: 500 });
  }
}
