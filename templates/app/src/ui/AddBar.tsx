import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme/tokens.generated';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onAdd: () => void;
  bottomInset: number;
}

export function AddBar({ value, onChange, onAdd, bottomInset }: Props) {
  const enabled = value.trim().length > 0;
  return (
    <View style={[styles.wrap, { paddingBottom: spacing.md + bottomInset }]}>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChange}
        placeholder="添加一个新习惯…"
        placeholderTextColor={colors.textSecondary}
        returnKeyType="done"
        onSubmitEditing={onAdd}
        selectionColor={colors.accent}
      />
      <Pressable
        onPress={onAdd}
        disabled={!enabled}
        style={[styles.btn, !enabled && styles.btnDisabled]}>
        <Text style={[styles.btnText, !enabled && styles.btnTextDisabled]}>添加</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  input: {
    flex: 1,
    height: spacing.huge + spacing.md,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    ...typography.body,
    color: colors.textPrimary,
    // 显式声明填充意图，不留隐患（参考包硬规则 12 的等价物）
    paddingVertical: 0,
  },
  btn: {
    marginLeft: spacing.md,
    height: spacing.huge + spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    backgroundColor: colors.border,
  },
  btnText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.onAccent,
  },
  btnTextDisabled: {
    color: colors.textSecondary,
  },
});
