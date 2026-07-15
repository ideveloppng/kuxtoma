import { View, ActivityIndicator } from 'react-native';

export default function Spinner({ size = 'large' }: { size?: 'small' | 'large' }) {
  return (
    <View className="flex-1 items-center justify-center py-20">
      <ActivityIndicator size={size} color="#0A0A0A" />
    </View>
  );
}
