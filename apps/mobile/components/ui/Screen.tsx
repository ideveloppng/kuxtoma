import { ScrollView, View, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Props {
  children: React.ReactNode;
  scrollable?: boolean;
  padded?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  className?: string;
}

export default function Screen({
  children, scrollable = true, padded = true,
  onRefresh, refreshing = false, className = '',
}: Props) {
  const padding = padded ? 'px-4 pt-2 pb-8' : '';

  if (!scrollable) {
    return (
      <SafeAreaView edges={['bottom']} className={`flex-1 bg-[#F5F5F5] ${className}`}>
        <View className={`flex-1 ${padding}`}>{children}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} className={`flex-1 bg-[#F5F5F5] ${className}`}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        className={padding}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh
            ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            : undefined
        }
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
