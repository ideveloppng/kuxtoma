import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getPlatformPaymentConfig, saveContactMessage } from '../../lib/firestore';
import { useAuth } from '../../context/AuthContext';
import { Card, Button, Input, Spinner } from '../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function PartnerSupportScreen() {
  const { user, profile } = useAuth();
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    getPlatformPaymentConfig().then(c => { setConfig(c); setLoading(false); });
  }, []);

  async function handleSend() {
    if (!subject.trim() || !message.trim()) {
      Toast.show({ type: 'error', text1: 'Subject and message are required' });
      return;
    }
    setSending(true);
    try {
      await saveContactMessage({
        name: profile?.displayName ?? '',
        email: profile?.email ?? user?.email ?? '',
        subject: subject.trim(),
        message: message.trim(),
        role: 'influencer',
      } as any);
      Toast.show({ type: 'success', text1: 'Message sent' });
      setSubject('');
      setMessage('');
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to send message' });
    } finally {
      setSending(false);
    }
  }

  if (loading) return <Spinner />;

  const whatsappNumber = config?.supportWhatsapp?.replace(/\D/g, '') ?? '';

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>
        {/* WhatsApp */}
        {whatsappNumber && (
          <TouchableOpacity
            onPress={() => Linking.openURL(`https://wa.me/${whatsappNumber}`)}
            className="flex-row items-center bg-green-600 px-4 py-4 gap-3"
          >
            <Ionicons name="logo-whatsapp" size={22} color="#fff" />
            <View className="flex-1">
              <Text className="text-[10px] font-bold uppercase tracking-widest text-white/70">Chat on WhatsApp</Text>
              <Text className="text-sm font-bold text-white mt-0.5">Talk to our support team</Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </TouchableOpacity>
        )}

        {/* Contact form */}
        <Card className="p-4 gap-3">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Send a Message</Text>
          <Input label="Subject" value={subject} onChangeText={setSubject} placeholder="What do you need help with?" />
          <Input label="Message" value={message} onChangeText={setMessage} placeholder="Describe your issue..." multiline numberOfLines={5} />
          <Button onPress={handleSend} loading={sending}>Send Message</Button>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
