import { View, Text, TextInput, TouchableOpacity, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ModifierGroup, ModifierOption, DietaryTag } from '@kuxtoma/core';
import { DIETARY_TAGS, newModifierGroup } from '@kuxtoma/core';

function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

const INP = {
  borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 12,
  paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#0D0D0D', backgroundColor: '#fff',
} as const;

function SectionLabel({ children }: { children: string }) {
  return (
    <Text style={{ color: '#8E8E93', fontSize: 10, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 12 }}>
      {children}
    </Text>
  );
}

interface Props {
  prepTime: string;
  onPrepTime: (v: string) => void;
  dietaryTags: DietaryTag[];
  onDietaryTags: (v: DietaryTag[]) => void;
  modifierGroups: ModifierGroup[];
  onModifierGroups: (v: ModifierGroup[]) => void;
}

/** Restaurant-only sections of the menu-item form: prep time, dietary tags, options & add-ons. */
export default function RestaurantItemFields({
  prepTime, onPrepTime, dietaryTags, onDietaryTags, modifierGroups, onModifierGroups,
}: Props) {
  function patchGroup(id: string, patch: Partial<ModifierGroup>) {
    onModifierGroups(modifierGroups.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  }
  function patchOption(gid: string, oid: string, patch: Partial<ModifierOption>) {
    onModifierGroups(modifierGroups.map((g) =>
      g.id !== gid ? g : { ...g, options: g.options.map((o) => (o.id === oid ? { ...o, ...patch } : o)) }));
  }

  return (
    <>
      <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
        <SectionLabel>Kitchen</SectionLabel>
        <View style={{ gap: 6 }}>
          <Text style={{ color: '#3C3C43', fontSize: 12, fontWeight: '600' }}>Prep time (minutes)</Text>
          <TextInput
            style={INP} placeholder="Optional. Overrides your default" placeholderTextColor="#C7C7CC"
            value={prepTime} onChangeText={onPrepTime} keyboardType="number-pad"
          />
        </View>
        <View style={{ gap: 8 }}>
          <Text style={{ color: '#3C3C43', fontSize: 12, fontWeight: '600' }}>Dietary tags</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {DIETARY_TAGS.map((t) => {
              const on = dietaryTags.includes(t.value);
              return (
                <TouchableOpacity
                  key={t.value}
                  onPress={() => onDietaryTags(on ? dietaryTags.filter((x) => x !== t.value) : [...dietaryTags, t.value])}
                  style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: on ? '#0D0D0D' : '#F2F2F7' }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: on ? '#fff' : '#737373' }}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
        <View>
          <SectionLabel>Options & Add-ons</SectionLabel>
          <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: -8 }}>
            e.g. “Choose a protein” (pick one, required) or “Extras” (pick several, +₦500 each)
          </Text>
        </View>

        {modifierGroups.map((g) => {
          const multi = g.maxSelect > 1;
          return (
            <View key={g.id} style={{ borderWidth: 1, borderColor: '#F2F2F7', borderRadius: 14, padding: 12, gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  style={[INP, { flex: 1 }]} placeholder="Group name" placeholderTextColor="#C7C7CC"
                  value={g.name} onChangeText={(v) => patchGroup(g.id, { name: v })}
                />
                <TouchableOpacity
                  onPress={() => onModifierGroups(modifierGroups.filter((x) => x.id !== g.id))}
                  style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(239,68,68,0.08)', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="trash-outline" size={16} color="#EF4444" />
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                {([{ k: false, label: 'Pick one' }, { k: true, label: 'Pick several' }]).map((o) => (
                  <TouchableOpacity
                    key={o.label}
                    onPress={() => patchGroup(g.id, { maxSelect: o.k ? Math.max(2, g.options.length) : 1 })}
                    style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: multi === o.k ? '#0D0D0D' : '#F2F2F7' }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: multi === o.k ? '#fff' : '#737373' }}>{o.label}</Text>
                  </TouchableOpacity>
                ))}
                {multi && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
                    <Text style={{ color: '#8E8E93', fontSize: 12 }}>Up to</Text>
                    <TextInput
                      style={[INP, { width: 56, paddingVertical: 8, textAlign: 'center' }]}
                      value={String(g.maxSelect)} keyboardType="number-pad"
                      onChangeText={(v) => patchGroup(g.id, { maxSelect: parseInt(v, 10) || 2 })}
                    />
                  </View>
                )}
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ flex: 1, color: '#0D0D0D', fontSize: 13, fontWeight: '600' }}>Customer must choose</Text>
                <Switch
                  value={g.required} onValueChange={(v) => patchGroup(g.id, { required: v })}
                  trackColor={{ false: '#E5E5EA', true: '#6B6CF4' }} thumbColor="#fff"
                />
              </View>

              {g.options.map((o) => (
                <View key={o.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <TextInput
                    style={[INP, { flex: 1 }]} placeholder="Option" placeholderTextColor="#C7C7CC"
                    value={o.name} onChangeText={(v) => patchOption(g.id, o.id, { name: v })}
                  />
                  <TextInput
                    style={[INP, { width: 84 }]} placeholder="+₦0" placeholderTextColor="#C7C7CC"
                    value={o.price ? String(o.price) : ''} keyboardType="decimal-pad"
                    onChangeText={(v) => patchOption(g.id, o.id, { price: parseFloat(v) || 0 })}
                  />
                  <TouchableOpacity
                    disabled={g.options.length <= 1}
                    onPress={() => patchGroup(g.id, { options: g.options.filter((x) => x.id !== o.id) })}
                    style={{ width: 32, height: 40, alignItems: 'center', justifyContent: 'center', opacity: g.options.length <= 1 ? 0.3 : 1 }}
                  >
                    <Ionicons name="close" size={18} color="#8E8E93" />
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity
                onPress={() => patchGroup(g.id, { options: [...g.options, { id: uid(), name: '', price: 0 }] })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <Ionicons name="add" size={16} color="#6B6CF4" />
                <Text style={{ color: '#6B6CF4', fontSize: 13, fontWeight: '600' }}>Add option</Text>
              </TouchableOpacity>
            </View>
          );
        })}

        <TouchableOpacity
          onPress={() => onModifierGroups([...modifierGroups, newModifierGroup()])}
          style={{
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
            borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#D1D1D6', borderRadius: 14, paddingVertical: 12,
          }}
        >
          <Ionicons name="add" size={16} color="#737373" />
          <Text style={{ color: '#737373', fontSize: 13, fontWeight: '600' }}>Add option group</Text>
        </TouchableOpacity>
      </View>
    </>
  );
}
