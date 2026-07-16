import { View, Text, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

const SECTIONS = [
  {
    title: '1. Information We Collect',
    body: [
      'We collect information you provide directly when you register as a vendor, create a customer account, or contact us. This includes your name, email address, phone number, business details, and payment configuration (stored encrypted).',
      'When you use the platform we automatically collect certain technical information including your IP address, browser type, device identifiers, pages visited, and the time and date of your visit.',
      'Vendors who configure payment gateways (Paystack) provide API keys which are stored encrypted and used solely to process transactions on their behalf.',
    ],
  },
  {
    title: '2. How We Use Your Information',
    body: [
      'To create and manage your account and verify your identity.',
      'To facilitate transactions between vendors and customers, including processing payments and sending order confirmations.',
      'To notify vendors of new orders, payment confirmations, and account status changes.',
      'To provide customer support and respond to your enquiries.',
      'To improve the platform by analysing usage patterns and performance metrics. All analytics data is aggregated and anonymised.',
      'To comply with legal obligations and prevent fraud or abuse.',
    ],
  },
  {
    title: '3. Data Sharing',
    body: [
      'We do not sell your personal data to third parties.',
      'We share necessary order and shipping information between customers and the specific vendors they transact with. Vendor data is never shared with other vendors.',
      'We engage trusted third-party service providers (Firebase/Google Cloud for infrastructure, Paystack for payment processing) who are contractually bound to handle data securely.',
      'We may disclose information to law enforcement or regulatory authorities when required by law.',
    ],
  },
  {
    title: '4. Data Retention',
    body: [
      'We retain your account information for as long as your account is active.',
      'Order and transaction records are retained for a minimum of 7 years to comply with financial and tax regulations.',
      'You may request deletion of your account at any time. Upon deletion, personal identifiable information is removed; aggregated transaction records may be retained for legal compliance.',
    ],
  },
  {
    title: '5. Security',
    body: [
      'We use industry-standard security measures including TLS encryption for data in transit, AES-256 encryption for sensitive stored data, and Firebase Security Rules to enforce strict data access controls.',
      'Payment API keys are encrypted at rest and never exposed in API responses or logs.',
      'Despite these measures, no method of transmission or storage is 100% secure. We encourage you to use strong passwords and report any suspected security issues immediately.',
    ],
  },
  {
    title: '6. Your Rights',
    body: [
      'You have the right to access, correct, or delete your personal data.',
      'You have the right to data portability — to receive a copy of your data in a structured, machine-readable format.',
      'You may opt out of non-essential communications at any time via your account settings.',
      'To exercise any of these rights, contact us at privacy@kuxtoma.com.',
    ],
  },
  {
    title: '7. Changes to This Policy',
    body: [
      'We may update this Privacy Policy from time to time. We will notify registered users of material changes via email or a prominent notice in the platform. Continued use of the platform after changes constitutes acceptance.',
    ],
  },
];

export default function PrivacyPolicyScreen() {
  const router = useRouter();

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>

        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 2 }}>
                  Legal
                </Text>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Privacy Policy</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ backgroundColor: '#1C1C1E', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 }}>
                <Text style={{ color: '#8E8E93', fontSize: 11 }}>Effective: 1 Jun 2025</Text>
              </View>
              <View style={{ backgroundColor: '#1C1C1E', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 }}>
                <Text style={{ color: '#8E8E93', fontSize: 11 }}>Updated: 1 Jul 2026</Text>
              </View>
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 16,
        }}>

          {/* Intro card */}
          <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16 }}>
            <Text style={{ color: '#737373', fontSize: 13, lineHeight: 22 }}>
              Kuxtoma ("we", "our", or "us") is committed to protecting your privacy. This policy explains what personal data we collect, how we use it, and your rights as a user of our multi-vendor commerce platform.
            </Text>
          </View>

          {/* Sections */}
          {SECTIONS.map((section, i) => (
            <View key={i} style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: '#6B6CF4', fontSize: 11, fontWeight: '800' }}>{i + 1}</Text>
                </View>
                <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '700', flex: 1 }}>
                  {section.title.replace(/^\d+\.\s/, '')}
                </Text>
              </View>
              {section.body.map((para, j) => (
                <View key={j} style={{ flexDirection: 'row', gap: 8, marginBottom: j < section.body.length - 1 ? 10 : 0 }}>
                  {section.body.length > 1 && (
                    <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#C7C7CC', marginTop: 7, flexShrink: 0 }} />
                  )}
                  <Text style={{ color: '#737373', fontSize: 13, lineHeight: 21, flex: 1 }}>{para}</Text>
                </View>
              ))}
            </View>
          ))}

          {/* Contact card */}
          <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="mail-outline" size={18} color="#6B6CF4" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#8E8E93', fontSize: 11, marginBottom: 2 }}>Questions? Contact us at</Text>
              <TouchableOpacity onPress={() => Linking.openURL('mailto:privacy@kuxtoma.com')}>
                <Text style={{ color: '#6B6CF4', fontSize: 14, fontWeight: '700' }}>privacy@kuxtoma.com</Text>
              </TouchableOpacity>
            </View>
          </View>

        </View>
      </ScrollView>
    </View>
  );
}
