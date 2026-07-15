import { View, Text, TouchableOpacity } from 'react-native';

interface Props {
  label: string;
  value?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  className?: string;
}

export default function Row({ label, value, onPress, right, className = '' }: Props) {
  const content = (
    <View className={`flex-row items-center justify-between py-4 border-b border-[#F0F0F0] ${className}`}>
      <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">{label}</Text>
      {right ?? (
        <Text className="text-sm text-[#0A0A0A] flex-1 text-right ml-4" numberOfLines={1}>
          {value ?? '—'}
        </Text>
      )}
    </View>
  );

  return onPress ? (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>{content}</TouchableOpacity>
  ) : content;
}
