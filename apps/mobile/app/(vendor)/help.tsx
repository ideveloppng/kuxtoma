import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Linking, LayoutAnimation, UIManager, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getHelpArticles, getPlatformPaymentConfig } from '../../lib/firestore';
import { Spinner } from '../../components/ui';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface Article {
  id: string;
  title: string;
  body: string;
  category: string;
  order: number;
}

interface PlatformConfig {
  supportWhatsapp?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactAddress?: string;
  socialInstagram?: string;
  socialTwitter?: string;
  socialFacebook?: string;
  socialTiktok?: string;
  socialYoutube?: string;
  socialLinkedin?: string;
}

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const SOCIAL_ICONS: { key: keyof PlatformConfig; icon: IoniconName; label: string; color: string; bg: string; url: (v: string) => string }[] = [
  { key: 'socialInstagram', icon: 'logo-instagram', label: 'Instagram', color: '#E1306C', bg: '#FFF0F5', url: (v) => `https://instagram.com/${v.replace(/^@/, '')}` },
  { key: 'socialTiktok',    icon: 'logo-tiktok',    label: 'TikTok',    color: '#000000', bg: '#F2F2F7', url: (v) => `https://tiktok.com/@${v.replace(/^@/, '')}` },
  { key: 'socialFacebook',  icon: 'logo-facebook',  label: 'Facebook',  color: '#1877F2', bg: '#F0F4FF', url: (v) => v.startsWith('http') ? v : `https://facebook.com/${v}` },
  { key: 'socialTwitter',   icon: 'logo-twitter',   label: 'X (Twitter)', color: '#1DA1F2', bg: '#F0F8FF', url: (v) => `https://twitter.com/${v.replace(/^@/, '')}` },
  { key: 'socialYoutube',   icon: 'logo-youtube',   label: 'YouTube',   color: '#FF0000', bg: '#FFF0F0', url: (v) => v.startsWith('http') ? v : `https://youtube.com/${v}` },
  { key: 'socialLinkedin',  icon: 'logo-linkedin',  label: 'LinkedIn',  color: '#0A66C2', bg: '#F0F5FF', url: (v) => v.startsWith('http') ? v : `https://linkedin.com/company/${v}` },
];

export default function HelpScreen() {
  const router = useRouter();
  const [articles, setArticles]   = useState<Article[]>([]);
  const [config, setConfig]       = useState<PlatformConfig | null>(null);
  const [expanded, setExpanded]   = useState<string | null>(null);
  const [loading, setLoading]     = useState(true);

  useEffect(() => {
    Promise.all([
      getHelpArticles(true),
      getPlatformPaymentConfig(),
    ]).then(([arts, cfg]) => {
      setArticles(arts as Article[]);
      setConfig(cfg as PlatformConfig | null);
    }).finally(() => setLoading(false));
  }, []);

  function toggle(id: string) {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((prev) => (prev === id ? null : id));
  }

  function openUrl(url: string) {
    Linking.openURL(url).catch(() => {});
  }

  function openWhatsApp() {
    const number = config?.supportWhatsapp?.replace(/\D/g, '');
    if (number) Linking.openURL(`https://wa.me/${number}`).catch(() => {});
  }

  const categories = Array.from(new Set(articles.map((a) => a.category))).filter(Boolean);
  const activeSocials = SOCIAL_ICONS.filter((s) => config?.[s.key]);

  if (loading) return <Spinner />;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>

        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Help Center</Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>
                  {articles.length} article{articles.length !== 1 ? 's' : ''}
                </Text>
              </View>
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 20,
        }}>

          {/* ── WhatsApp CTA (shown if configured) ── */}
          {config?.supportWhatsapp && (
            <TouchableOpacity
              onPress={openWhatsApp}
              style={{
                backgroundColor: '#25D366', borderRadius: 18, padding: 16,
                flexDirection: 'row', alignItems: 'center', gap: 14,
              }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="logo-whatsapp" size={22} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800' }}>Chat with Support</Text>
                <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 }}>
                  Get help on WhatsApp
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.6)" />
            </TouchableOpacity>
          )}

          {/* ── Help articles ── */}
          {articles.length === 0 ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 36, alignItems: 'center' }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
                <Ionicons name="help-circle-outline" size={24} color="#6B6CF4" />
              </View>
              <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>No articles yet</Text>
              <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center', lineHeight: 20 }}>
                Help content is being prepared. Check back soon.
              </Text>
            </View>
          ) : (
            categories.map((cat) => (
              <View key={cat}>
                <Text style={{
                  color: '#8E8E93', fontSize: 11, fontWeight: '700',
                  letterSpacing: 0.8, textTransform: 'uppercase',
                  marginBottom: 8, marginLeft: 4,
                }}>
                  {cat}
                </Text>
                <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                  {articles
                    .filter((a) => a.category === cat)
                    .map((article, i, arr) => (
                      <View key={article.id}>
                        <TouchableOpacity
                          onPress={() => toggle(article.id)}
                          style={{
                            flexDirection: 'row', alignItems: 'center',
                            paddingHorizontal: 16, paddingVertical: 14,
                            borderBottomWidth: expanded === article.id || i < arr.length - 1 ? 1 : 0,
                            borderBottomColor: '#F2F2F7',
                          }}
                        >
                          <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: '#0D0D0D', lineHeight: 20 }}>
                            {article.title}
                          </Text>
                          <Ionicons
                            name={expanded === article.id ? 'chevron-up' : 'chevron-down'}
                            size={14}
                            color="#C7C7CC"
                          />
                        </TouchableOpacity>
                        {expanded === article.id && (
                          <View style={{
                            paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16,
                            borderBottomWidth: i < arr.length - 1 ? 1 : 0,
                            borderBottomColor: '#F2F2F7',
                            backgroundColor: '#FAFAFA',
                          }}>
                            <Text style={{ color: '#737373', fontSize: 13, lineHeight: 22 }}>
                              {article.body}
                            </Text>
                          </View>
                        )}
                      </View>
                    ))}
                </View>
              </View>
            ))
          )}

          {/* ── Contact info ── */}
          {(config?.contactEmail || config?.contactPhone || config?.contactAddress) && (
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Contact
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                {config.contactEmail && (
                  <TouchableOpacity
                    onPress={() => openUrl(`mailto:${config.contactEmail}`)}
                    style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: (config.contactPhone || config.contactAddress) ? 1 : 0, borderBottomColor: '#F2F2F7' }}
                  >
                    <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <Ionicons name="mail-outline" size={17} color="#6B6CF4" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, color: '#8E8E93', marginBottom: 1 }}>Email</Text>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#6B6CF4' }}>{config.contactEmail}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color="#C7C7CC" />
                  </TouchableOpacity>
                )}
                {config.contactPhone && (
                  <TouchableOpacity
                    onPress={() => openUrl(`tel:${config.contactPhone}`)}
                    style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: config.contactAddress ? 1 : 0, borderBottomColor: '#F2F2F7' }}
                  >
                    <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <Ionicons name="call-outline" size={17} color="#10B981" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, color: '#8E8E93', marginBottom: 1 }}>Phone</Text>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0D0D0D' }}>{config.contactPhone}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color="#C7C7CC" />
                  </TouchableOpacity>
                )}
                {config.contactAddress && (
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 16, paddingVertical: 14 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFF7ED', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <Ionicons name="location-outline" size={17} color="#F59E0B" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, color: '#8E8E93', marginBottom: 1 }}>Address</Text>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0D0D0D', lineHeight: 19 }}>{config.contactAddress}</Text>
                    </View>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* ── Social links ── */}
          {activeSocials.length > 0 && (
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Follow Us
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {activeSocials.map((s) => {
                  const value = config?.[s.key] as string;
                  return (
                    <TouchableOpacity
                      key={s.key}
                      onPress={() => openUrl(s.url(value))}
                      style={{
                        flexDirection: 'row', alignItems: 'center', gap: 8,
                        backgroundColor: '#fff', borderRadius: 14,
                        paddingHorizontal: 14, paddingVertical: 10,
                        minWidth: 130,
                      }}
                    >
                      <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: s.bg, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={s.icon} size={16} color={s.color} />
                      </View>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#0D0D0D' }}>{s.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

        </View>
      </ScrollView>
    </View>
  );
}
