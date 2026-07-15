import { TouchableOpacity, Text, ActivityIndicator, View } from 'react-native';

interface Props {
  onPress?: () => void;
  children: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  className?: string;
}

export default function Button({
  onPress, children, loading = false, disabled = false,
  variant = 'primary', size = 'md', fullWidth = true, className = '',
}: Props) {
  const base = 'items-center justify-center flex-row';
  const widthClass = fullWidth && !className ? 'w-full' : '';

  const sizeClass = {
    sm: 'py-2.5 px-4',
    md: 'py-3.5 px-5',
    lg: 'py-4 px-6',
  }[size];

  const bgClass = {
    primary: disabled || loading ? 'bg-[#737373]' : 'bg-[#0A0A0A]',
    secondary: 'border border-[#E5E5E5] bg-white',
    danger: disabled || loading ? 'bg-red-300' : 'bg-red-600',
    ghost: 'bg-transparent',
  }[variant];

  const textClass = {
    primary: 'text-white',
    secondary: 'text-[#0A0A0A]',
    danger: 'text-white',
    ghost: 'text-[#737373]',
  }[variant];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      className={`${base} ${widthClass} ${sizeClass} ${bgClass} ${className}`}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' || variant === 'ghost' ? '#0A0A0A' : '#fff'} size="small" />
      ) : (
        <Text className={`text-[11px] font-bold uppercase tracking-widest ${textClass}`}>
          {children}
        </Text>
      )}
    </TouchableOpacity>
  );
}
