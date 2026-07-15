import { useEffect, useState } from 'react';
import { ScrollView } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { getInfluencer, updateInfluencer } from '../../lib/firestore';
import type { Influencer } from '@kuxtoma/core';
import { Card, Button, Input, Spinner } from '../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function PartnerProfileScreen() {
  const { user } = useAuth();
  const [influencer, setInfluencer] = useState<Influencer | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');

  useEffect(() => {
    async function init() {
      if (!user) return;
      const inf = await getInfluencer(user.uid) as Influencer | null;
      if (!inf) { setLoading(false); return; }
      setInfluencer(inf);
      setName(inf.name ?? '');
      setPhone(inf.phone ?? '');
      setBankName(inf.bankName ?? '');
      setBankAccountNumber(inf.bankAccountNumber ?? '');
      setBankAccountName(inf.bankAccountName ?? '');
      setLoading(false);
    }
    init();
  }, [user]);

  async function handleSave() {
    if (!user) return;
    setSaving(true);
    try {
      await updateInfluencer(user.uid, {
        name: name.trim(),
        phone: phone.trim() || undefined,
        bankName: bankName.trim() || undefined,
        bankAccountNumber: bankAccountNumber.trim() || undefined,
        bankAccountName: bankAccountName.trim() || undefined,
      });
      Toast.show({ type: 'success', text1: 'Profile updated' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>
        <Card className="p-4 gap-3">
          <Input label="Display Name" value={name} onChangeText={setName} placeholder="Your name" />
          <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="08012345678" />
        </Card>

        <Card className="p-4 gap-3">
          <Input label="Bank Name" value={bankName} onChangeText={setBankName} placeholder="e.g. Zenith Bank" />
          <Input label="Account Number" value={bankAccountNumber} onChangeText={setBankAccountNumber} keyboardType="number-pad" placeholder="10-digit account number" />
          <Input label="Account Name" value={bankAccountName} onChangeText={setBankAccountName} placeholder="Account holder name" />
        </Card>

        <Button onPress={handleSave} loading={saving}>Save Profile</Button>
      </ScrollView>
    </SafeAreaView>
  );
}
