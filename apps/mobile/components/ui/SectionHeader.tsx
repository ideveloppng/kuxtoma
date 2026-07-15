import { View, Text } from 'react-native';

interface Props {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}

export default function SectionHeader({ title, subtitle, right }: Props) {
  return (
    <View className="flex-row items-end justify-between mb-3 mt-5">
      <View>
        {subtitle && (
          <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-0.5">
            {subtitle}
          </Text>
        )}
        <Text className="text-lg font-bold tracking-tight text-[#0A0A0A]">{title}</Text>
      </View>
      {right}
    </View>
  );
}
