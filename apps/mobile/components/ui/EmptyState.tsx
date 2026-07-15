import { View, Text } from 'react-native';

interface Props {
  title: string;
  description?: string;
}

export default function EmptyState({ title, description }: Props) {
  return (
    <View className="flex-1 items-center justify-center py-20 px-8">
      <Text className="text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA] text-center mb-1">
        {title}
      </Text>
      {description && (
        <Text className="text-sm text-[#AAAAAA] text-center mt-1">{description}</Text>
      )}
    </View>
  );
}
