/**
 * AUTO-GENERATED FILE - DO NOT EDIT.
 * Source: design/tokens.json (v2)
 * Regenerate: node scripts/tokens.mjs
 */

export const palette = {
  navy900: '#161A2B',
  gray600: '#6B7280',
  gray200: '#E6E8F0',
  gray50: '#F5F6FA',
  white: '#FFFFFF',
  blue500: '#2F6BFF',
  blue50: '#E8EFFF',
  green500: '#12B76A',
  orange500: '#FF8A3D',
  purple500: '#8B5CF6',
  amber500: '#F5A623',
  red500: '#E5484D',
} as const;

export const colors = {
  bg: '#F5F6FA',
  surface: '#FFFFFF',
  textPrimary: '#161A2B',
  textSecondary: '#6B7280',
  border: '#E6E8F0',
  accent: '#2F6BFF',
  accentSoft: '#E8EFFF',
  success: '#12B76A',
  streak: '#FF8A3D',
  danger: '#E5484D',
  onAccent: '#FFFFFF',
} as const;

export const habitColors = {
  blue: '#2F6BFF',
  green: '#12B76A',
  orange: '#FF8A3D',
  purple: '#8B5CF6',
  amber: '#F5A623',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  huge: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
} as const;

export const cardTokens = {
  padding: 16,
  shadowOffsetY: 2,
  shadowBlur: 10,
  shadowOpacity: 0.06,
  elevation: 2,
} as const;

export const borderTokens = {
  width: 1.5,
} as const;

export const componentTokens = {
  dot: { size: 10 },
  checkMark: { size: 18 },
  dayCell: { size: 18, gap: 4, radius: 5 },
} as const;
