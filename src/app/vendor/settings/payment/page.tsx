'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, updateStore } from '../../../../lib/firestore';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../../../../config/firebase';
import type { Store } from '../../../../lib/types';
import { Input } from '../../../../components/Input';
import Button from '../../../../components/Button';
import toast from 'react-hot-toast';
import SettingsNav from '../_components/SettingsNav';

interface PaystackBank { name: string; code: string; }

export default function SettingsPaymentPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    bankName: '', bankAccountNumber: '', bankAccountName: '',
    stripePublicKey: '', stripeSecretKey: '',
    paystackPublicKey: '', paystackSecretKey: '',
    enableOnlinePayments: false, enableBankTransfer: true,
  });
  const [banks, setBanks] = useState<PaystackBank[]>([]);
  const [subBankCode, setSubBankCode] = useState('');
  const [subAccountNo, setSubAccountNo] = useState('');
  const [subAccountName, setSubAccountName] = useState('');
  const [subResolving, setSubResolving] = useState(false);
  const [subConnecting, setSubConnecting] = useState(false);
  const [connectedCode, setConnectedCode] = useState('');
  const resolveDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then((s) => {
      setStore(s);
      if (s) {
        setPaymentForm({
          bankName: s.bankName ?? '',
          bankAccountNumber: s.bankAccountNumber ?? '',
          bankAccountName: s.bankAccountName ?? '',
          stripePublicKey: s.stripePublicKey ?? '',
          stripeSecretKey: s.stripeSecretKey ?? '',
          paystackPublicKey: s.paystackPublicKey ?? '',
          paystackSecretKey: s.paystackSecretKey ?? '',
          enableOnlinePayments: s.enableOnlinePayments,
          enableBankTransfer: s.enableBankTransfer,
        });
        if (s.paystackSubaccountCode) setConnectedCode(s.paystackSubaccountCode);
      }
      setLoading(false);
    });
    fetch('/api/paystack/banks')
      .then((r) => r.json())
      .then((d) => { if (d.banks) setBanks(d.banks); })
      .catch(() => {});
  }, [user]);

  function setP(field: string, value: string | boolean) {
    setPaymentForm((p) => ({ ...p, [field]: value }));
  }

  const resolveAccount = useCallback((accountNo: string, bankCode: string) => {
    if (resolveDebounce.current) clearTimeout(resolveDebounce.current);
    setSubAccountName('');
    if (accountNo.length < 10 || !bankCode) return;
    setSubResolving(true);
    resolveDebounce.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/paystack/subaccount?account_number=${accountNo}&bank_code=${bankCode}`);
        const data = await res.json();
        if (data.accountName) {
          setSubAccountName(data.accountName);
        } else {
          setSubAccountName('');
          if (accountNo.length === 10) toast.error(data.error ?? 'Account not found');
        }
      } catch {
        setSubAccountName('');
      } finally {
        setSubResolving(false);
      }
    }, 600);
  }, []);

  async function connectPaystack() {
    if (!store || !subBankCode || !subAccountNo || !subAccountName) {
      toast.error('Please select a bank, enter your account number, and wait for verification.');
      return;
    }
    setSubConnecting(true);
    try {
      const res = await fetch('/api/paystack/subaccount', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bankCode:      subBankCode,
          accountNumber: subAccountNo,
          businessName:  store.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? 'Connection failed'); return; }

      await updateDoc(doc(db, 'stores', store.id), {
        paystackSubaccountCode: data.subaccountCode,
      });

      setConnectedCode(data.subaccountCode);
      setStore((prev) => prev ? { ...prev, paystackSubaccountCode: data.subaccountCode } : null);
      toast.success('Bank account connected! Online payments are now active.');
    } catch (err) {
      console.error('[connectPaystack]', err);
      toast.error('Connection failed. Please try again.');
    } finally {
      setSubConnecting(false);
    }
  }

  async function savePaymentConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSaving(true);
    try {
      await updateStore(store.id, paymentForm);
      setStore((prev) => prev ? { ...prev, ...paymentForm } : null);
      toast.success('Payment settings saved');
    } catch {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Settings</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Payment</h2>
      </div>
      <SettingsNav />

      <form onSubmit={savePaymentConfig} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Payment Configuration</p>
        </div>

        <div className="px-6 py-5 space-y-6">
          {/* Enable toggles */}
          <div className="space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Enabled Methods</p>
            {[
              { key: 'enableBankTransfer', label: 'Bank Transfer' },
              { key: 'enableOnlinePayments', label: 'Online Payments (Stripe / Paystack)' },
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={paymentForm[key as 'enableBankTransfer' | 'enableOnlinePayments']}
                  onChange={(e) => setP(key, e.target.checked)}
                  className="w-4 h-4 accent-black"
                />
                <span className="text-sm text-[#0A0A0A]">{label}</span>
              </label>
            ))}
          </div>

          {/* Bank transfer */}
          {paymentForm.enableBankTransfer && (
            <div className="space-y-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] border-t border-[#E5E5E5] pt-4">
                Bank Transfer Details
              </p>
              <Input label="Bank Name" placeholder="e.g. First Bank" value={paymentForm.bankName} onChange={(e) => setP('bankName', e.target.value)} />
              <Input label="Account Number" placeholder="0123456789" value={paymentForm.bankAccountNumber} onChange={(e) => setP('bankAccountNumber', e.target.value)} />
              <Input label="Account Name" placeholder="My Store Ltd." value={paymentForm.bankAccountName} onChange={(e) => setP('bankAccountName', e.target.value)} />
            </div>
          )}

          {/* Online payments — Paystack subaccount */}
          {paymentForm.enableOnlinePayments && (
            <div className="space-y-4 border-t border-[#E5E5E5] pt-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                  Connect Your Bank Account
                </p>
                <p className="text-[11px] text-[#737373] mt-1 leading-relaxed">
                  Customer payments go through Kuxtoma&apos;s Paystack account and are automatically settled to your bank. You only need your bank account — no Paystack account required.
                </p>
              </div>

              {connectedCode && (
                <div className="flex items-center gap-3 border border-green-300 bg-green-50 px-4 py-3">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-green-700">Connected</p>
                    <p className="text-[11px] text-green-800 font-mono">{connectedCode}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConnectedCode('')}
                    className="text-[10px] font-bold uppercase tracking-widest text-green-700 hover:text-green-900"
                  >
                    Change
                  </button>
                </div>
              )}

              {!connectedCode && (
                <div className="space-y-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Bank</label>
                    <select
                      value={subBankCode}
                      onChange={(e) => {
                        setSubBankCode(e.target.value);
                        setSubAccountName('');
                        resolveAccount(subAccountNo, e.target.value);
                      }}
                      className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
                    >
                      <option value="">Select your bank</option>
                      {banks.map((b) => (
                        <option key={b.code} value={b.code}>{b.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Account Number</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="0123456789"
                      value={subAccountNo}
                      onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, '');
                        setSubAccountNo(v);
                        setSubAccountName('');
                        resolveAccount(v, subBankCode);
                      }}
                      className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black font-mono tracking-wider"
                    />
                    {subResolving && (
                      <p className="text-[11px] text-[#AAAAAA] flex items-center gap-1.5">
                        <span className="w-3 h-3 border-2 border-[#AAAAAA] border-t-transparent rounded-full animate-spin inline-block" />
                        Verifying account…
                      </p>
                    )}
                    {subAccountName && !subResolving && (
                      <p className="text-[11px] text-green-700 font-bold flex items-center gap-1.5">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                        {subAccountName}
                      </p>
                    )}
                  </div>

                  <Button
                    type="button"
                    onClick={connectPaystack}
                    loading={subConnecting}
                    disabled={!subAccountName || subResolving}
                  >
                    Connect Account
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={saving}>Save Payment Config</Button>
        </div>
      </form>
    </div>
  );
}
