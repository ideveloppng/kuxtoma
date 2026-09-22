import { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId } from '../../../lib/firestore';
import type { Store } from '@kuxtoma/core';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

interface MenuItem {
  label:       string;
  sub?:        string;
  icon:        IoniconName;
  route?:      string;
  onPress?:    () => void;
  iconBg?:     string;
  iconColor?:  string;
  labelColor?: string;
}

const PLAN_COLOR: Record<string, string> = {
  starter:    '#8E8E93',
  growth:     '#6B6CF4',
  premium:    '#F59E0B',
  enterprise: '#10B981',
};

function getInitials(name: string) {
  return name.split(' ').slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase();
}

export default function MoreScreen() {
  const router = useRouter();
  const { user, profile, signOut } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useFocusEffect(useCallback(() => {
    if (user) getStoreByVendorId(user.uid).then(setStore);
  }, [user]));

  const displayName = profile?.displayName ?? 'Vendor';
  const plan        = store?.plan ?? 'starter';
  const planLabel   = plan.charAt(0).toUpperCase() + plan.slice(1);
  const planColor   = PLAN_COLOR[plan] ?? '#8E8E93';

  function handleSignOut() {
    if (signingOut) return;
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out', style: 'destructive',
        onPress: async () => { setSigningOut(true); await signOut(); },
      },
    ]);
  }

  function handleDeleteAccount() {
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account, store, all products, and all order history. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: () =>
            Alert.alert(
              'Final Confirmation',
              'Are you absolutely sure? All your data will be permanently erased.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Yes, Delete Everything',
                  style: 'destructive',
                  onPress: () => { /* TODO: call deleteAccount() then signOut */ },
                },
              ]
            ),
        },
      ]
    );
  }

  const storeType = store?.storeType ?? 'storefront';

  const storeSection: { title: string; items: MenuItem[] } =
    storeType === 'fashion'
      ? {
          title: 'Fashion',
          items: [
            { label: 'Styles',                  icon: 'color-palette-outline', route: '/(vendor)/fashion/styles' },
            { label: 'Categories',              icon: 'grid-outline',          route: '/(vendor)/fashion/categories' },
            { label: 'Fabrics & Measurements',  icon: 'cut-outline',           route: '/(vendor)/fashion/template' },
            { label: 'Custom Orders',           icon: 'clipboard-outline',     route: '/(vendor)/fashion/orders' },
            { label: 'Customers',               icon: 'people-outline',        route: '/(vendor)/customers' },
          ],
        }
      : storeType === 'salon'
      ? {
          title: 'Salon',
          items: [
            { label: 'Services',      icon: 'cut-outline',          route: '/(vendor)/salon/services' },
            { label: 'Categories',    icon: 'grid-outline',         route: '/(vendor)/salon/categories' },
            { label: 'Appointments',  icon: 'calendar-outline',     route: '/(vendor)/salon/appointments' },
            { label: 'Availability',  icon: 'time-outline',         route: '/(vendor)/salon/availability' },
            { label: 'Blocked Dates', icon: 'ban-outline',          route: '/(vendor)/salon/blocked' },
            { label: 'Customers',     icon: 'people-outline',       route: '/(vendor)/customers' },
          ],
        }
      : storeType === 'restaurant'
      ? {
          title: 'Restaurant',
          items: [
            { label: 'Menu',             icon: 'restaurant-outline', route: '/(vendor)/(tabs)/products' },
            { label: 'Categories',       icon: 'grid-outline',       route: '/(vendor)/categories' },
            { label: 'Hours & Ordering', icon: 'time-outline',       route: '/(vendor)/restaurant/settings' },
            { label: 'Discounts',        icon: 'pricetag-outline',   route: '/(vendor)/discounts' },
            { label: 'Customers',        icon: 'people-outline',     route: '/(vendor)/customers' },
            { label: 'Reviews',          icon: 'star-outline',       route: '/(vendor)/reviews' },
          ],
        }
      : {
          title: 'Store',
          items: [
            { label: 'Categories', icon: 'grid-outline',             route: '/(vendor)/categories' },
            { label: 'Discounts',  icon: 'pricetag-outline',         route: '/(vendor)/discounts' },
            { label: 'Customers',  icon: 'people-outline',           route: '/(vendor)/customers' },
            { label: 'Reviews',    icon: 'star-outline',             route: '/(vendor)/reviews' },
            { label: 'Returns',    icon: 'return-down-back-outline', route: '/(vendor)/returns' },
          ],
        };

  const SECTIONS: { title: string; items: MenuItem[] }[] = [
    storeSection,
    {
      title: 'Growth',
      items: [
        { label: 'Referrals',      icon: 'share-social-outline', route: '/(vendor)/referrals' },
        { label: 'Plan & Billing', icon: 'card-outline',         route: '/(vendor)/plan' },
      ],
    },
    {
      title: 'Settings',
      items: [
        { label: 'My Account',       icon: 'person-outline',     route: '/(vendor)/settings/account' },
        { label: 'Profile & Store',  icon: 'storefront-outline', route: '/(vendor)/settings/profile' },
        { label: 'Store URL',        icon: 'link-outline',       route: '/(vendor)/settings/url' },
        { label: 'Payment Methods',  icon: 'wallet-outline',     route: '/(vendor)/settings/payment' },
        { label: 'Delivery Zones',   icon: 'car-outline',        route: '/(vendor)/settings/delivery' },
        { label: 'Promotions',       icon: 'megaphone-outline',  route: '/(vendor)/settings/promotions' },
        { label: 'Store Sections',   icon: 'layers-outline',     route: '/(vendor)/settings/sections' },
        { label: 'Social Links',     icon: 'logo-instagram',     route: '/(vendor)/settings/social' },
        { label: 'Help Center',      icon: 'help-circle-outline', route: '/(vendor)/help' },
      ],
    },
    {
      title: 'Legal',
      items: [
        { label: 'Privacy Policy',   icon: 'shield-checkmark-outline', route: '/(vendor)/legal/privacy' },
        { label: 'Terms of Service', icon: 'document-text-outline',    route: '/(vendor)/legal/terms' },
      ],
    },
  ];

  function Row({ item, last }: { item: MenuItem; last: boolean }) {
    return (
      <TouchableOpacity
        onPress={item.onPress ?? (() => item.route && router.push(item.route as any))}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingVertical: 14,
          borderBottomWidth: last ? 0 : 1,
          borderBottomColor: '#F2F2F7',
        }}
      >
        <View style={{
          width: 36, height: 36, borderRadius: 10,
          backgroundColor: item.iconBg ?? '#F2F2F7',
          alignItems: 'center', justifyContent: 'center',
          marginRight: 14,
        }}>
          <Ionicons name={item.icon} size={18} color={item.iconColor ?? '#0D0D0D'} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: item.labelColor ?? '#0D0D0D' }}>
            {item.label}
          </Text>
          {item.sub ? (
            <Text style={{ fontSize: 11, color: '#AAAAAA', marginTop: 1 }}>{item.sub}</Text>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={14} color="#C7C7CC" />
      </TouchableOpacity>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>

        {/* ── Dark header — profile card ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>

              {/* Avatar */}
              <View style={{
                width: 58, height: 58, borderRadius: 29,
                backgroundColor: '#6B6CF4',
                alignItems: 'center', justifyContent: 'center',
              }}>
                <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>
                  {getInitials(displayName)}
                </Text>
              </View>

              {/* Name + store */}
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: -0.3 }}>
                  {displayName}
                </Text>
                <Text style={{ color: '#8E8E93', fontSize: 13, marginTop: 2 }}>
                  {store?.name ?? 'Your Store'}
                </Text>
              </View>

              {/* Plan badge */}
              <View style={{
                paddingHorizontal: 12, paddingVertical: 5,
                borderRadius: 20,
                backgroundColor: planColor + '22',
                borderWidth: 1,
                borderColor: planColor + '44',
              }}>
                <Text style={{ color: planColor, fontSize: 11, fontWeight: '700' }}>
                  {planLabel}
                </Text>
              </View>
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1,
          backgroundColor: '#F2F2F7',
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingTop: 20,
          paddingHorizontal: 16,
          paddingBottom: 110,
          gap: 20,
        }}>

          {/* Menu sections */}
          {SECTIONS.map(section => (
            <View key={section.title}>
              <Text style={{
                color: '#8E8E93', fontSize: 11, fontWeight: '700',
                letterSpacing: 0.8, textTransform: 'uppercase',
                marginBottom: 8, marginLeft: 4,
              }}>
                {section.title}
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                {section.items.map((item, i) => (
                  <Row key={item.label} item={item} last={i === section.items.length - 1} />
                ))}
              </View>
            </View>
          ))}

          {/* Account / danger zone */}
          <View>
            <Text style={{
              color: '#8E8E93', fontSize: 11, fontWeight: '700',
              letterSpacing: 0.8, textTransform: 'uppercase',
              marginBottom: 8, marginLeft: 4,
            }}>
              Account
            </Text>
            <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>

              {/* Sign Out */}
              <TouchableOpacity
                onPress={handleSignOut}
                disabled={signingOut}
                style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F2F2F7', opacity: signingOut ? 0.5 : 1 }}
              >
                <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(239,68,68,0.08)', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                  {signingOut
                    ? <ActivityIndicator size="small" color="#EF4444" />
                    : <Ionicons name="log-out-outline" size={18} color="#EF4444" />}
                </View>
                <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: '#EF4444' }}>{signingOut ? 'Signing Out…' : 'Sign Out'}</Text>
                <Ionicons name="chevron-forward" size={14} color="#C7C7CC" />
              </TouchableOpacity>

              {/* Delete Account */}
              <TouchableOpacity
                onPress={handleDeleteAccount}
                style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 }}
              >
                <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(239,68,68,0.08)', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                  <Ionicons name="person-remove-outline" size={18} color="#EF4444" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#EF4444' }}>Delete Account</Text>
                  <Text style={{ fontSize: 11, color: '#AAAAAA', marginTop: 1 }}>
                    Permanently erase your account and all data
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={14} color="#C7C7CC" />
              </TouchableOpacity>

            </View>
          </View>

          {/* App version */}
          <Text style={{ textAlign: 'center', color: '#C7C7CC', fontSize: 11, marginTop: 4 }}>
            Kuxtoma v1.0.0
          </Text>

        </View>
      </ScrollView>
    </View>
  );
}
