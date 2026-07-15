import { View, Text, TextInput, type TextInputProps } from 'react-native';

interface Props extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string;
  prefix?: string;
}

export default function Input({ label, hint, error, prefix, ...props }: Props) {
  return (
    <View className="mb-4">
      {label && (
        <Text className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1.5">
          {label}
        </Text>
      )}
      <View className={`flex-row items-center border ${error ? 'border-red-400' : 'border-[#E5E5E5]'} bg-[#F5F5F5]`}>
        {prefix && (
          <Text className="px-3 text-[11px] text-[#AAAAAA] border-r border-[#E5E5E5] py-3.5 self-stretch flex items-center">
            {prefix}
          </Text>
        )}
        <TextInput
          className="flex-1 px-4 py-3.5 text-sm text-[#0A0A0A]"
          placeholderTextColor="#AAAAAA"
          {...props}
        />
      </View>
      {hint && !error && <Text className="text-[10px] text-[#AAAAAA] mt-1">{hint}</Text>}
      {error && <Text className="text-[10px] text-red-500 mt-1">{error}</Text>}
    </View>
  );
}
