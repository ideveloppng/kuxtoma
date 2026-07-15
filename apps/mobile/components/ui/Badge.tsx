import { View, Text } from 'react-native';

type Variant = 'neutral' | 'success' | 'warning' | 'error' | 'info' | 'purple';

interface Props {
  children: React.ReactNode;
  variant?: Variant;
}

const styles: Record<Variant, { bg: string; text: string }> = {
  neutral:  { bg: 'bg-[#F5F5F5]',   text: 'text-[#737373]' },
  success:  { bg: 'bg-green-50',     text: 'text-green-700' },
  warning:  { bg: 'bg-amber-50',     text: 'text-amber-700' },
  error:    { bg: 'bg-red-50',       text: 'text-red-600' },
  info:     { bg: 'bg-blue-50',      text: 'text-blue-700' },
  purple:   { bg: 'bg-purple-100',   text: 'text-purple-700' },
};

export function orderStatusBadge(status: string): Variant {
  switch (status) {
    case 'paid':         return 'info';
    case 'processing':   return 'warning';
    case 'shipped':      return 'info';
    case 'delivered':    return 'success';
    case 'cancelled':    return 'error';
    default:             return 'neutral';
  }
}

export default function Badge({ children, variant = 'neutral' }: Props) {
  const { bg, text } = styles[variant];
  return (
    <View className={`${bg} px-2 py-0.5 self-start`}>
      <Text className={`text-[9px] font-bold uppercase tracking-widest ${text}`}>
        {children}
      </Text>
    </View>
  );
}
