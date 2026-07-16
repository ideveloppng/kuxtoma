import { useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, Dimensions,
  StyleSheet, StatusBar, Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

const { width: W, height: H } = Dimensions.get('window');
const PURPLE = '#6B6CF4';

// ─── Slide data ────────────────────────────────────────────────────────────────

interface Card {
  label: string;
  value: string;
  sub?: string;
  icon?: string;
  iconBg?: string;
  accent?: boolean;
}

interface Slide {
  id: string;
  heroIcon: string;
  heroColor: string;
  title: string;
  titleAccent: string;
  subtitle: string;
  cards: { tl: Card; tr: Card; bl: Card; br: Card };
}

const SLIDES: Slide[] = [
  {
    id: '1',
    heroIcon: 'storefront-outline',
    heroColor: '#6B6CF4',
    title: 'Open your store,',
    titleAccent: 'in minutes.',
    subtitle: 'Everything you need to sell in Nigeria — set up your store in minutes and start receiving orders today.',
    cards: {
      tl: { label: 'Commission', value: '0%', sub: 'You keep it all', icon: 'shield-checkmark-outline', iconBg: '#4CAF50' },
      tr: { label: 'Setup Time', value: '< 5 min', sub: 'Ready to sell', icon: 'flash-outline', iconBg: '#FF9800' },
      bl: { label: 'Payments', value: 'Built-in', sub: 'Bank + Online', icon: 'card-outline', iconBg: PURPLE },
      br: { label: 'Custom URL', value: 'Go Live', sub: 'Share your link', icon: 'link-outline', iconBg: '#E91E63' },
    },
  },
  {
    id: '2',
    heroIcon: 'cube-outline',
    heroColor: '#A78BFA',
    title: 'Every order.',
    titleAccent: 'Every customer.',
    subtitle: 'Track orders, manage returns, and build lasting relationships — all from your pocket.',
    cards: {
      tl: { label: 'Orders', value: '124', sub: 'This month', icon: 'bag-handle-outline', iconBg: PURPLE },
      tr: { label: 'Customers', value: '356', sub: 'Total', icon: 'people-outline', iconBg: '#FF9800' },
      bl: { label: 'Returns', value: 'Easy', sub: 'Resolve fast', icon: 'arrow-undo-outline', iconBg: '#4CAF50' },
      br: { label: 'Reviews', value: '4.8★', sub: 'Avg rating', icon: 'star-outline', iconBg: '#E91E63' },
    },
  },
  {
    id: '3',
    heroIcon: 'trending-up-outline',
    heroColor: '#818CF8',
    title: 'Your store,',
    titleAccent: 'your success.',
    subtitle: 'Join thousands of vendors already growing their business with Kuxtoma.',
    cards: {
      tl: { label: 'Total Revenue', value: '₦2,450,000', sub: '↑ 18.4% vs last month', accent: true },
      tr: { label: 'Orders', value: '124', sub: 'This month', icon: 'bag-outline', iconBg: PURPLE },
      bl: { label: 'Products', value: '42', sub: 'Live', icon: 'checkbox-outline', iconBg: '#4CAF50' },
      br: { label: 'Customers', value: '356', sub: 'Total', icon: 'people-outline', iconBg: '#FF9800' },
    },
  },
];

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({ card, style }: { card: Card; style?: object }) {
  return (
    <View style={[styles.card, style]}>
      <Text style={styles.cardLabel}>{card.label}</Text>
      <Text style={[styles.cardValue, card.accent && { color: '#FFFFFF' }]}>{card.value}</Text>
      {card.sub && (
        <View style={styles.cardSubRow}>
          {card.accent && (
            <View style={styles.accentBadge}>
              <Text style={styles.accentBadgeText}>{card.sub}</Text>
            </View>
          )}
          {!card.accent && <Text style={styles.cardSub}>{card.sub}</Text>}
        </View>
      )}
      {card.icon && card.iconBg && (
        <View style={[styles.cardIcon, { backgroundColor: card.iconBg }]}>
          <Ionicons name={card.icon as any} size={14} color="#fff" />
        </View>
      )}
    </View>
  );
}

// ─── Single slide ────────────────────────────────────────────────────────────

function SlideItem({ slide }: { slide: Slide }) {
  return (
    <View style={{ width: W, flex: 1 }}>
      {/* Hero area */}
      <View style={styles.hero}>
        {/* Outer glow ring */}
        <View style={[styles.glowOuter, { borderColor: slide.heroColor + '18' }]} />
        <View style={[styles.glowMid, { borderColor: slide.heroColor + '30' }]} />

        {/* Purple glow blob */}
        <View style={[styles.glowBlob, { backgroundColor: slide.heroColor }]} />

        {/* Hero icon */}
        <View style={styles.heroIconWrap}>
          <Ionicons name={slide.heroIcon as any} size={72} color="#FFFFFF" />
        </View>

        {/* Floating cards */}
        <StatCard card={slide.cards.tl} style={styles.cardTL} />
        <StatCard card={slide.cards.tr} style={styles.cardTR} />
        <StatCard card={slide.cards.bl} style={styles.cardBL} />
        <StatCard card={slide.cards.br} style={styles.cardBR} />
      </View>

      {/* Text area */}
      <View style={styles.textArea}>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={[styles.title, { color: PURPLE }]}>{slide.titleAccent}</Text>
        <Text style={styles.subtitle}>{slide.subtitle}</Text>
      </View>
    </View>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function OnboardingScreen() {
  const router = useRouter();
  const flatRef = useRef<FlatList>(null);
  const [index, setIndex] = useState(0);
  const scrollX = useRef(new Animated.Value(0)).current;

  async function complete(path: '/(auth)/login' | '/(auth)/register') {
    await AsyncStorage.setItem('onboarding_done', '1');
    router.replace(path);
  }

  function handleNext() {
    if (index < SLIDES.length - 1) {
      const next = index + 1;
      flatRef.current?.scrollToIndex({ index: next, animated: true });
      setIndex(next);
    } else {
      complete('/(auth)/register');
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#0A0A0A' }}>
      <StatusBar barStyle="light-content" backgroundColor="#0A0A0A" />

      {/* Skip */}
      <SafeAreaView edges={['top']} style={styles.topBar}>
        {index < SLIDES.length - 1 && (
          <TouchableOpacity onPress={() => complete('/(auth)/login')} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>

      {/* Slides */}
      <FlatList
        ref={flatRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.id}
        renderItem={({ item }) => <SlideItem slide={item} />}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
          useNativeDriver: false,
        })}
        onMomentumScrollEnd={(e) => {
          setIndex(Math.round(e.nativeEvent.contentOffset.x / W));
        }}
        style={{ flex: 1 }}
      />

      {/* Bottom controls */}
      <SafeAreaView edges={['bottom']} style={styles.bottom}>
        {/* Dots */}
        <View style={styles.dots}>
          {SLIDES.map((_, i) => {
            const inputRange = [(i - 1) * W, i * W, (i + 1) * W];
            const width = scrollX.interpolate({ inputRange, outputRange: [8, 24, 8], extrapolate: 'clamp' });
            const opacity = scrollX.interpolate({ inputRange, outputRange: [0.3, 1, 0.3], extrapolate: 'clamp' });
            return (
              <Animated.View key={i} style={[styles.dot, { width, opacity }]} />
            );
          })}
        </View>

        {/* CTA */}
        <TouchableOpacity onPress={handleNext} style={styles.cta} activeOpacity={0.85}>
          <Text style={styles.ctaText}>
            {index === SLIDES.length - 1 ? 'Get Started' : 'Next'}
          </Text>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </TouchableOpacity>

        {/* Log in */}
        <TouchableOpacity onPress={() => complete('/(auth)/login')} style={styles.loginBtn}>
          <Text style={styles.loginText}>Log in</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const CARD_W = W * 0.38;

const styles = StyleSheet.create({
  topBar: {
    alignItems: 'flex-end',
    paddingHorizontal: 24,
    paddingTop: 8,
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 10,
  },
  skipBtn: { paddingVertical: 8, paddingHorizontal: 4 },
  skipText: { color: 'rgba(255,255,255,0.5)', fontSize: 15, fontWeight: '600' },

  // ── Hero ──
  hero: {
    height: H * 0.52,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  glowOuter: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    borderWidth: 1,
  },
  glowMid: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1,
  },
  glowBlob: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    opacity: 0.25,
  },
  heroIconWrap: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(107,108,244,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(107,108,244,0.3)',
  },

  // ── Stat cards ──
  card: {
    position: 'absolute',
    width: CARD_W,
    backgroundColor: 'rgba(22,22,32,0.92)',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  cardTL: { top: 20, left: 16 },
  cardTR: { top: 40, right: 16 },
  cardBL: { bottom: 30, left: 16 },
  cardBR: { bottom: 10, right: 16 },
  cardLabel: { fontSize: 10, color: 'rgba(255,255,255,0.45)', fontWeight: '600', letterSpacing: 0.3, marginBottom: 3 },
  cardValue: { fontSize: 19, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  cardSubRow: { marginTop: 3 },
  cardSub: { fontSize: 11, color: 'rgba(255,255,255,0.4)' },
  accentBadge: { backgroundColor: '#1A3A2A', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start', marginTop: 2 },
  accentBadgeText: { fontSize: 10, color: '#4CAF50', fontWeight: '700' },
  cardIcon: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Text area ──
  textArea: {
    paddingHorizontal: 28,
    paddingTop: 8,
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.8,
    lineHeight: 40,
  },
  subtitle: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.5)',
    lineHeight: 22,
    marginTop: 12,
  },

  // ── Bottom ──
  bottom: {
    paddingHorizontal: 24,
    paddingBottom: 8,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 20,
  },
  dot: {
    height: 6,
    borderRadius: 3,
    backgroundColor: PURPLE,
  },
  cta: {
    backgroundColor: PURPLE,
    borderRadius: 16,
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  ctaText: { fontSize: 16, fontWeight: '700', color: '#fff', letterSpacing: 0.2 },
  loginBtn: { alignItems: 'center', paddingVertical: 10 },
  loginText: { fontSize: 15, color: 'rgba(255,255,255,0.55)', fontWeight: '600' },
});
