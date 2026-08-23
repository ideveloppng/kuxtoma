import { useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, Dimensions,
  StyleSheet, StatusBar, Animated, Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

const { width: W } = Dimensions.get('window');
const P = '#6B6CF4';

// ─── Slide illustrations ──────────────────────────────────────────────────────

function IllustrationStore() {
  return (
    <View style={il.wrap}>
      {/* Rotating diamond rings */}
      <View style={[il.ring, { width: 220, height: 220, borderRadius: 36, borderColor: 'rgba(107,108,244,0.12)', transform: [{ rotate: '45deg' }] }]} />
      <View style={[il.ring, { width: 165, height: 165, borderRadius: 26, borderColor: 'rgba(107,108,244,0.22)', transform: [{ rotate: '45deg' }] }]} />
      <View style={[il.ring, { width: 110, height: 110, borderRadius: 18, borderColor: 'rgba(107,108,244,0.4)', transform: [{ rotate: '45deg' }] }]} />
      {/* Filled diamond */}
      <View style={[il.diamond, { backgroundColor: P }]} />
      {/* Icon above everything */}
      <View style={il.iconLayer}>
        <Ionicons name="storefront-outline" size={42} color="#fff" />
      </View>
    </View>
  );
}

function IllustrationOrders() {
  return (
    <View style={il.wrap}>
      {/* Floating order card */}
      <View style={il.card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
          <View>
            <Text style={il.cardMeta}>ORDER #1042</Text>
            <Text style={il.cardAmount}>₦24,500</Text>
          </View>
          <View style={il.statusPill}>
            <View style={il.statusDot} />
            <Text style={il.statusText}>Delivered</Text>
          </View>
        </View>
        {/* Skeleton item rows */}
        {[0.7, 0.5, 0.6].map((w, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: i < 2 ? 10 : 0 }}>
            <View style={il.itemThumb} />
            <View style={{ flex: 1, gap: 5 }}>
              <View style={[il.skeletonLine, { width: `${w * 100}%` as any }]} />
              <View style={[il.skeletonLine, { width: '35%', opacity: 0.4 }]} />
            </View>
          </View>
        ))}
      </View>
      {/* Shadow card behind */}
      <View style={il.cardShadow} />
    </View>
  );
}

function IllustrationRevenue() {
  const bars = [28, 44, 32, 54, 38, 48, 60];
  return (
    <View style={il.wrap}>
      {/* Revenue header card */}
      <View style={il.revenueCard}>
        <Text style={il.revenueLabel}>Total Revenue</Text>
        <Text style={il.revenueAmount}>₦2,450,000</Text>
        <View style={il.revenueBadge}>
          <Ionicons name="trending-up" size={11} color="#4ADE80" />
          <Text style={il.revenueBadgeText}>18.4% vs last month</Text>
        </View>
      </View>
      {/* Bar chart */}
      <View style={il.chartWrap}>
        {bars.map((h, i) => (
          <View key={i} style={il.barCol}>
            <View style={[il.bar, { height: h, backgroundColor: i === bars.length - 1 ? P : 'rgba(107,108,244,0.28)' }]} />
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Slide data ───────────────────────────────────────────────────────────────

const SLIDES = [
  {
    id: '1',
    label: '01',
    Illustration: IllustrationStore,
    title: 'Your store,\nlive in minutes.',
    sub: 'Create your store, add products, and start selling — no technical skills needed.',
  },
  {
    id: '2',
    label: '02',
    Illustration: IllustrationOrders,
    title: 'Every order,\nalways in control.',
    sub: 'Track payments, update statuses, and keep customers informed — from anywhere.',
  },
  {
    id: '3',
    label: '03',
    Illustration: IllustrationRevenue,
    title: 'Grow your revenue,\nyour way.',
    sub: 'Real-time analytics, zero platform cuts. Every naira you earn is yours to keep.',
  },
];

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function OnboardingScreen() {
  const router = useRouter();
  const flatRef = useRef<FlatList>(null);
  const [index, setIndex] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const scrollX = useRef(new Animated.Value(0)).current;

  async function finish(to: '/(auth)/login' | '/(auth)/register') {
    if (finishing) return;
    setFinishing(true);
    await AsyncStorage.setItem('onboarding_done', '1');
    router.replace(to);
  }

  function next() {
    if (index < SLIDES.length - 1) {
      const n = index + 1;
      flatRef.current?.scrollToIndex({ index: n, animated: true });
      setIndex(n);
    } else {
      finish('/(auth)/register');
    }
  }

  const isLast = index === SLIDES.length - 1;

  return (
    <View style={{ flex: 1, backgroundColor: '#0A0A0A' }}>
      <StatusBar barStyle="light-content" backgroundColor="#0A0A0A" />

      <SafeAreaView edges={['top']} style={{ backgroundColor: '#0A0A0A' }}>
        {/* Header — logo left, counter right */}
        <View style={s.header}>
          <View style={s.logoRow}>
            <Image
              source={require('../assets/iconwhite.png')}
              style={s.logoIcon}
              resizeMode="contain"
            />
            <Text style={s.logoText}>Kuxtoma</Text>
          </View>
          <Text style={s.counter}>{SLIDES[index].label} / 03</Text>
        </View>
      </SafeAreaView>

      {/* Slides */}
      <Animated.FlatList
        ref={flatRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false }
        )}
        onMomentumScrollEnd={(e) =>
          setIndex(Math.round(e.nativeEvent.contentOffset.x / W))
        }
        renderItem={({ item }) => (
          <View style={{ width: W }}>
            <item.Illustration />
            <View style={s.textBlock}>
              <Text style={s.title}>{item.title}</Text>
              <Text style={s.sub}>{item.sub}</Text>
            </View>
          </View>
        )}
        style={{ flex: 1 }}
      />

      {/* Footer */}
      <SafeAreaView edges={['bottom']} style={s.footer}>
        {/* Progress bar */}
        <View style={s.progressTrack}>
          {SLIDES.map((_, i) => {
            const opacity = scrollX.interpolate({
              inputRange: [(i - 1) * W, i * W, (i + 1) * W],
              outputRange: [0.25, 1, 0.25],
              extrapolate: 'clamp',
            });
            const width = scrollX.interpolate({
              inputRange: [(i - 1) * W, i * W, (i + 1) * W],
              outputRange: [20, 36, 20],
              extrapolate: 'clamp',
            });
            return (
              <Animated.View key={i} style={[s.progressDot, { opacity, width }]} />
            );
          })}
        </View>

        {/* CTA */}
        <TouchableOpacity onPress={next} disabled={finishing} style={[s.cta, finishing && { opacity: 0.6 }]} activeOpacity={0.88}>
          <Text style={s.ctaText}>{isLast ? 'Get Started' : 'Continue'}</Text>
          <Ionicons name="arrow-forward" size={17} color="#fff" />
        </TouchableOpacity>

        {/* Login link */}
        <TouchableOpacity onPress={() => finish('/(auth)/login')} disabled={finishing} style={s.loginBtn}>
          <Text style={s.loginText}>
            Already have an account? <Text style={{ color: P, fontWeight: '700' }}>Log in</Text>
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

// ─── Illustration styles ──────────────────────────────────────────────────────

const il = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 300,
    marginTop: 12,
  },
  ring: {
    position: 'absolute',
    borderWidth: 1,
  },
  diamond: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 14,
    transform: [{ rotate: '45deg' }],
  },
  iconLayer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Orders
  card: {
    width: W * 0.78,
    backgroundColor: '#131320',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    zIndex: 2,
  },
  cardShadow: {
    position: 'absolute',
    width: W * 0.78,
    height: 120,
    backgroundColor: '#0E0E1A',
    borderRadius: 24,
    top: 16,
    zIndex: 1,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.03)',
    transform: [{ scaleX: 0.94 }],
  },
  cardMeta: { fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: '700', letterSpacing: 1, marginBottom: 3 },
  cardAmount: { fontSize: 22, color: '#fff', fontWeight: '800' },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(74,222,128,0.1)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4ADE80' },
  statusText: { fontSize: 11, color: '#4ADE80', fontWeight: '700' },
  itemThumb: { width: 38, height: 38, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.06)' },
  skeletonLine: { height: 7, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 4 },
  // Revenue
  revenueCard: {
    width: W * 0.78,
    backgroundColor: P,
    borderRadius: 24,
    padding: 20,
    marginBottom: 10,
  },
  revenueLabel: { fontSize: 11, color: 'rgba(255,255,255,0.7)', fontWeight: '600', marginBottom: 4 },
  revenueAmount: { fontSize: 26, color: '#fff', fontWeight: '800', letterSpacing: -0.5 },
  revenueBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  revenueBadgeText: { fontSize: 11, color: '#4ADE80', fontWeight: '700' },
  chartWrap: {
    width: W * 0.78,
    backgroundColor: '#131320',
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  barCol: { flex: 1, alignItems: 'center' },
  bar: { width: '100%', borderRadius: 5 },
});

// ─── Screen styles ────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoIcon: { width: 26, height: 26 },
  logoText: { fontSize: 17, fontWeight: '800', color: '#fff', letterSpacing: -0.3 },
  counter: { fontSize: 12, color: 'rgba(255,255,255,0.3)', fontWeight: '600', letterSpacing: 1 },

  textBlock: {
    paddingHorizontal: 28,
    paddingTop: 28,
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -0.8,
    lineHeight: 44,
    marginBottom: 12,
  },
  sub: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.45)',
    lineHeight: 23,
  },

  footer: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 8,
  },
  progressTrack: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 20,
  },
  progressDot: {
    height: 5,
    borderRadius: 3,
    backgroundColor: P,
  },
  cta: {
    backgroundColor: P,
    borderRadius: 16,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
  },
  ctaText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  loginBtn: { alignItems: 'center', paddingVertical: 6 },
  loginText: { fontSize: 14, color: 'rgba(255,255,255,0.4)' },
});
