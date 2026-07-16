import { View, Text, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

const SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    body: [
      'By accessing or using the Kuxtoma platform — whether as a visitor, vendor, or customer — you agree to be bound by these Terms of Service and all applicable laws and regulations.',
      'If you do not agree with any part of these terms, you may not use the platform. We reserve the right to update these terms at any time with reasonable notice.',
    ],
  },
  {
    title: '2. Platform Overview',
    body: [
      'Kuxtoma is a technology platform and marketplace operator only. We provide software infrastructure that enables independent vendors to create and operate digital storefronts and enables customers to discover products from those storefronts.',
      'Kuxtoma is not a seller, retailer, or party to any transaction between a vendor and a customer. Each vendor is a fully independent business operator who is solely responsible for their store, products, listings, pricing, fulfilment, customer service, and all legal obligations arising from their trading activity.',
      'Nothing in these Terms creates an employment, agency, partnership, or joint venture relationship between Kuxtoma and any vendor.',
    ],
  },
  {
    title: '3. Vendor Accounts & Independent Responsibility',
    body: [
      'To become a vendor, you must submit an application with accurate and complete business information. Applications are reviewed at our sole discretion and approval is not guaranteed.',
      'As a vendor, you are solely and exclusively responsible for: the accuracy of all product listings; fulfilment of orders; compliance with all applicable laws; resolving disputes with customers; and maintaining accurate payment details.',
      'Vendors may not list counterfeit, stolen, illegal, or misrepresented items. Violations will result in immediate suspension and reporting to authorities.',
      'By registering as a vendor, you acknowledge that: (a) you are an independent seller, not an agent of Kuxtoma; (b) you take full responsibility for all transactions and disputes; and (c) you will not use the platform for any fraudulent or unlawful purpose.',
    ],
  },
  {
    title: '4. Vendor Indemnification',
    body: [
      'You agree to indemnify, defend, and hold harmless Kuxtoma, its officers, directors, employees, and agents from any claims, damages, losses, liabilities, costs, and expenses arising out of: (a) your use of the platform; (b) your store, products, or services; (c) any transaction between you and a customer; (d) your violation of these Terms or any applicable law.',
      'This indemnification obligation survives the termination of your account and these Terms.',
    ],
  },
  {
    title: '5. Customer Accounts',
    body: [
      'Customers register within the context of a specific vendor\'s storefront. Your account is linked to that vendor\'s store.',
      'You are responsible for maintaining the confidentiality of your login credentials and for all activity under your account.',
      'Kuxtoma does not verify vendor claims about their products. Customers are encouraged to exercise their own judgment and report suspicious stores using the Report feature available on every storefront.',
    ],
  },
  {
    title: '6. Transactions & Payments',
    body: [
      'All prices on vendor storefronts are set independently by each vendor. Kuxtoma does not control pricing and is not a party to any sale.',
      'For bank transfer payments, the transaction is directly between the customer and the vendor. Kuxtoma facilitates the receipt upload and verification workflow but does not hold or process any funds.',
      'For online payments (Paystack), payments are processed by Paystack under their own terms. Kuxtoma is not responsible for payment processor failures or disputes.',
      'Refunds, returns, and disputes are handled directly between the vendor and customer.',
    ],
  },
  {
    title: '7. Prohibited Conduct',
    body: [
      'You may not use the platform to: post false or misleading information; engage in deceptive transactions; impersonate another person or business; attempt to gain unauthorised access to accounts or systems; or violate any applicable law or regulation.',
      'Conduct that results in financial harm to customers — including collecting payment without fulfilling orders — constitutes fraud under Nigerian law and will be reported to the EFCC and other relevant authorities.',
    ],
  },
  {
    title: '8. Reporting Fraudulent Stores',
    body: [
      'Every storefront includes a "Report this Store" feature. Customers and visitors are encouraged to flag stores suspected of fraud or policy violations.',
      'All reports are reviewed by the Kuxtoma trust and safety team. We reserve the right to immediately suspend any store under investigation.',
      'Kuxtoma cooperates with law enforcement and will provide vendor identity information upon receipt of a valid legal process such as a court order.',
    ],
  },
  {
    title: '9. Kuxtoma\'s Liability Disclaimer',
    body: [
      'Kuxtoma provides the platform on an "as is" basis and makes no warranties regarding the conduct, legitimacy, or reliability of any vendor or the products they list.',
      'Kuxtoma is not responsible for: fraudulent acts by vendors; the quality or safety of any product; vendor failure to fulfil orders; or any loss suffered by a customer as a result of a vendor transaction.',
      'To the maximum extent permitted by law, Kuxtoma\'s total aggregate liability shall not exceed the subscription fees paid by the relevant vendor in the three months preceding the claim.',
    ],
  },
  {
    title: '10. Intellectual Property',
    body: [
      'The Kuxtoma brand, logo, and platform software are our intellectual property. You may not copy, modify, or distribute them without written permission.',
      'Vendors retain ownership of their product images and content. By uploading content, you grant Kuxtoma a non-exclusive, royalty-free licence to display that content solely for the purpose of operating the service.',
    ],
  },
  {
    title: '11. Termination',
    body: [
      'We reserve the right to suspend or terminate any account at any time for: breach of these Terms; fraudulent or deceptive activity; or conduct that threatens the safety or integrity of the platform.',
      'You may close your account at any time by contacting support@kuxtoma.com. Outstanding obligations must be resolved before account closure.',
    ],
  },
  {
    title: '12. Governing Law',
    body: [
      'These Terms are governed by the laws of the Federal Republic of Nigeria. Any disputes shall be subject to the exclusive jurisdiction of the courts of Lagos State.',
    ],
  },
];

export default function TermsOfServiceScreen() {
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
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Terms of Service</Text>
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
              These Terms of Service govern your use of the Kuxtoma platform. Please read them carefully before registering as a vendor, creating a customer account, or otherwise using the service.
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
              <TouchableOpacity onPress={() => Linking.openURL('mailto:legal@kuxtoma.com')}>
                <Text style={{ color: '#6B6CF4', fontSize: 14, fontWeight: '700' }}>legal@kuxtoma.com</Text>
              </TouchableOpacity>
            </View>
          </View>

        </View>
      </ScrollView>
    </View>
  );
}
