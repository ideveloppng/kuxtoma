import { View } from 'react-native';
export default function Divider({ className = '' }: { className?: string }) {
  return <View className={`h-px bg-[#E5E5E5] my-4 ${className}`} />;
}
