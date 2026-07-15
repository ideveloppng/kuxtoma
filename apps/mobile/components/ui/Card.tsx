import { View, type ViewProps } from 'react-native';

interface Props extends ViewProps {
  children: React.ReactNode;
  className?: string;
}

export default function Card({ children, className = '', ...props }: Props) {
  return (
    <View className={`border border-[#E5E5E5] bg-white ${className}`} {...props}>
      {children}
    </View>
  );
}
