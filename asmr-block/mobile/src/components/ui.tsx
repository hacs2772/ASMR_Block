import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from '@/components/AppText';
import { lightOf } from '@/lib/glass';
import { colors, display, glow, radius, space } from '@/theme';

/**
 * 앱 공통 부품 (웹 styles/global.css와 같은 규칙).
 * 빛 = 상태: 주요 버튼만 불 켜진 우윳빛, 그다음은 얇은 선, 고른 것 옆에는 작은 불빛 점. 상자·장식 아이콘은 쓰지 않음
 */
export type IconName = ComponentProps<typeof Ionicons>['name'];

const OPAL = [colors.opalTop, colors.opalBottom] as const;

type ButtonProps = {
  title: string;
  onPress: () => void;
  /** primary = 그 화면에서 가장 중요한 하나 · secondary = 얇은 선 · ghost = 글자만 · danger = 되돌릴 수 없는 일 */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** 머리글 오른쪽 저장처럼 작은 버튼 */
  compact?: boolean;
  testID?: string;
  accessibilityLabel?: string;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style, compact, testID, accessibilityLabel }: ButtonProps) {
  const off = disabled || loading;
  const main = variant === 'primary';
  const color = main ? colors.opalInk : variant === 'danger' ? colors.danger : variant === 'ghost' ? colors.muted : colors.text;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={onPress} disabled={off}
      style={({ pressed }) => [
        styles.button, compact && styles.compact, main ? styles.main : variant === 'ghost' ? null : styles.line,
        pressed && styles.pressed, off && styles.off, style,
      ]}>
      {main && <LinearGradient colors={OPAL} style={[StyleSheet.absoluteFill, styles.fill]} />}
      {loading ? <ActivityIndicator color={color} size="small" /> : (
        <>
          {icon && <Ionicons name={icon} size={compact ? 16 : 18} color={color} />}
          <Text style={[styles.buttonText, compact && styles.compactText, { color }, main && styles.mainText]} numberOfLines={1}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** 글자 버튼 (얇은 밑줄) */
export function TextButton({ title, onPress, disabled, loading, color = colors.primaryText, style, textStyle, testID, accessibilityLabel, role = 'button' }: {
  title: string; onPress: () => void; disabled?: boolean; loading?: boolean; color?: string; style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>;
  testID?: string; accessibilityLabel?: string; role?: 'button' | 'link';
}) {
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={accessibilityLabel ?? title} onPress={onPress} disabled={disabled || loading} hitSlop={6}
      style={({ pressed }) => [styles.textButton, pressed && { opacity: 0.6 }, (disabled || loading) && styles.off, style]}>
      <View style={styles.underline}><Text style={[styles.textButtonText, { color }, textStyle]}>{title}</Text></View>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label, size = 22, color = colors.text, style, testID }: {
  icon: IconName; onPress: () => void; label: string; size?: number; color?: string; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} testID={testID} hitSlop={8} onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.6 }, style]}>
      <Ionicons name={icon} size={size} color={color} />
    </Pressable>
  );
}

/** 재생: 불 켜진 네모 버튼 (모서리만 살짝 둥글게) */
export function PlayButton({ playing, onPress, label, size = 64, loading, disabled, style, testID }: {
  playing?: boolean; onPress: () => void; label: string; size?: number; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const round = Math.round(size * 0.27);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} testID={testID} onPress={onPress} disabled={disabled} hitSlop={size < 48 ? 8 : 0}
      style={({ pressed }) => [styles.play, { width: size, height: size, borderRadius: round }, pressed && styles.pressed, disabled && styles.off, style]}>
      <LinearGradient colors={OPAL} style={[StyleSheet.absoluteFill, { borderRadius: round }]} />
      {loading ? <ActivityIndicator color={colors.opalInk} />
        : <Ionicons name={playing ? 'pause' : 'play'} size={Math.round(size * 0.44)} color={colors.opalInk} style={playing ? null : { marginLeft: size * 0.05 }} />}
    </Pressable>
  );
}

/** 작은 불빛 하나 (고른 것 · 켜져 있음 · 새 소식) */
export function LitDot({ size = 6, color = colors.primary, lit = true, style }: { size?: number; color?: string; lit?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, lit ? styles.dotGlow : { opacity: 0.5 }, style]} />;
}

/** 고르는 칩: 꺼짐 = 얇은 선과 흐린 글씨, 켜짐 = 불빛 점 + 밝은 글씨. color(분류 색)를 주면 점이 그 트리거의 빛 색 */
export function Chip({ label, active, onPress, color, small, testID, disabled, accessibilityLabel }: {
  label: string; active?: boolean; onPress: () => void; color?: string; small?: boolean; testID?: string; disabled?: boolean; accessibilityLabel?: string;
}) {
  const light = color ? lightOf({ color }) : colors.primary;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ selected: !!active, disabled: !!disabled }} aria-pressed={!!active} onPress={onPress}
      testID={testID} disabled={disabled} hitSlop={small ? 4 : 2}
      style={({ pressed }) => [styles.chip, small && styles.chipSmall, active && styles.chipOn, pressed && styles.pressed, disabled && styles.off]}>
      {(active || color) ? <LitDot size={color ? 6 : 5} color={light} lit={!!active} /> : null}
      <Text style={[styles.chipText, small && styles.chipTextSmall, active && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

/** 칩 한 줄: 넘치면 옆으로 넘김 (화면 끝까지) */
export function ChipRow({ children, style, testID, edge = space.page }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; edge?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.tabs, style]} contentContainerStyle={{ gap: 8, paddingHorizontal: edge }} testID={testID}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

/** 글자 탭: 고른 것 아래에 작은 불빛. 넘치면 옆으로 넘김 (wrap이면 여러 줄로) */
export function TextTabs<K extends string>({ items, value, onChange, style, testID, edge = space.page, wrap }: {
  items: { key: K; label: string; testID?: string }[]; value: K | null; onChange: (key: K) => void; style?: StyleProp<ViewStyle>; testID?: string;
  /** 화면 양옆 여백 (화면 끝까지 넘겨지게 안쪽에 둠) */
  edge?: number;
  /** 고를 것이 다 보여야 할 때: 옆으로 넘기지 않고 줄을 바꿈 */
  wrap?: boolean;
}) {
  const tabs = items.map((it) => (
    <Pressable key={it.key} accessibilityRole="tab" accessibilityState={{ selected: value === it.key }} aria-selected={value === it.key} onPress={() => onChange(it.key)} style={styles.tab} testID={it.testID}>
      <Text style={[styles.tabText, value === it.key && { color: colors.text }]}>{it.label}</Text>
      <View style={styles.tabDot}>{value === it.key && <LitDot size={5} />}</View>
    </Pressable>
  ));
  if (wrap) return <View style={[styles.tabsIn, styles.tabsWrap, { paddingHorizontal: edge }, style]} testID={testID} accessibilityRole="tablist">{tabs}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.tabs, style]} contentContainerStyle={[styles.tabsIn, { paddingHorizontal: edge }]} testID={testID} accessibilityRole="tablist">
      {tabs}
    </ScrollView>
  );
}

/** 하나 고르기 줄: 고른 줄 앞에 작은 불빛 */
export function PickRow({ label, hint, active, onPress, testID, role = 'radio' }: { label: string; hint?: string; active: boolean; onPress: () => void; testID?: string; role?: 'radio' | 'checkbox' }) {
  return (
    <Pressable accessibilityRole={role} accessibilityState={{ checked: active }} aria-checked={active} accessibilityLabel={label} onPress={onPress} style={styles.pick} testID={testID}>
      <LitDot lit={active} color={active ? colors.primary : colors.borderStrong} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.pickText, active && { color: colors.text }]}>{label}</Text>
        {hint ? <Text style={styles.pickHint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

/** 확인 칸: 고르면 네모에 불이 켜짐 */
export function CheckRow({ label, hint, checked, onChange, testID }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void; testID?: string }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={label} onPress={() => onChange(!checked)} style={styles.check} testID={testID}>
      <View style={[styles.box, checked && styles.boxOn]}>{checked ? <Ionicons name="checkmark" size={18} color={colors.opalInk} /> : null}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.checkText}>{label}</Text>
        {hint ? <Text style={styles.settingHint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

/** 접었다 펴는 묶음 (위아래 얇은 선) */
export function Fold({ title, open: first = false, children, style, testID }: { title: string; open?: boolean; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const [open, setOpen] = useState(first);
  return (
    <View style={[styles.fold, style]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => setOpen(!open)} style={styles.foldHead} testID={testID}>
        <Text style={styles.foldTitle}>{title}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {open ? <View style={{ paddingBottom: 22 }}>{children}</View> : null}
    </View>
  );
}

export type FigureItem = { key: string; label: string; value: string; sub?: string; active?: boolean; onPress?: () => void; testID?: string };
/** 숫자 몇 개 (얇은 세로 선으로 나눔). 누를 수 있는 숫자는 고르면 이름 앞에 작은 불빛 */
export function Figures({ items, columns = 2, style }: { items: FigureItem[]; columns?: 2 | 3; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.figures, style]}>
      {items.map((it, i) => {
        const cell = [styles.figure, { width: `${100 / columns}%` } as const, i % columns > 0 && (columns === 3 ? styles.figureLine3 : styles.figureLine)];
        const body = (
          <>
            <View style={styles.figureLabelRow}>
              {it.active ? <LitDot /> : null}
              <Text style={styles.figureLabel}>{it.label}</Text>
            </View>
            <Text style={[styles.figureValue, columns === 3 && { fontSize: 22, lineHeight: 30 }]} numberOfLines={1} testID={it.testID}>{it.value}</Text>
            {it.sub ? <Text style={styles.figureSub}>{it.sub}</Text> : null}
          </>
        );
        if (!it.onPress) return <View key={it.key} style={cell}>{body}</View>;
        return (
          <Pressable key={it.key} accessibilityRole="button" accessibilityState={{ selected: !!it.active }} aria-pressed={!!it.active} onPress={it.onPress}
            style={[cell, !it.active && { opacity: 0.72 }]} testID={it.testID ? `${it.testID}-tile` : undefined}>{body}</Pressable>
        );
      })}
    </View>
  );
}

/** 켜고 끄기 */
export function Toggle({ value, onChange, label, disabled, testID }: { value: boolean; onChange: (value: boolean) => void; label: string; disabled?: boolean; testID?: string }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value, disabled: !!disabled }} aria-checked={value} accessibilityLabel={label}
      onPress={() => onChange(!value)} disabled={disabled} hitSlop={10} testID={testID}
      style={[styles.track, { backgroundColor: value ? colors.switchOn : colors.switchOff }, disabled && styles.off]}>
      <View style={[styles.knob, value ? styles.knobOn : null]} />
    </Pressable>
  );
}

/** 설정 한 줄: 이름 + 작은 설명, 오른쪽에 켜고 끄기나 글자 버튼. 줄 사이는 얇은 선 */
export function SettingRow({ title, hint, children, style, testID }: { title: string; hint?: string | null; children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <View style={[styles.setting, style]} testID={testID}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.settingTitle}>{title}</Text>
        {hint ? <Text style={styles.settingHint}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

/** 글 쓰는 칸: 얇은 선, 쓰는 동안 선에 불이 켜짐 */
export function Field({ style, onFocus, onBlur, ...props }: TextInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput placeholderTextColor={colors.faint} {...props}
      onFocus={(e) => { setFocused(true); onFocus?.(e); }} onBlur={(e) => { setFocused(false); onBlur?.(e); }}
      style={[styles.field, props.multiline && styles.fieldTall, focused && styles.fieldOn, style]} />
  );
}

/** 칸 이름 (글 쓰는 칸 · 고르기 위) */
export function Label({ children, hint, style }: { children: ReactNode; hint?: string; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.label, style]}>{children}{hint ? <Text style={styles.labelHint}>  {hint}</Text> : null}</Text>;
}

/** 진행 줄: 지나온 곳에 불빛 */
export function LightBar({ ratio, style }: { ratio: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.bar, style]}>
      <View style={[styles.barOn, { width: `${Math.min(1, Math.max(0, ratio)) * 100}%` }]} />
    </View>
  );
}

/** 비어 있거나 못 불러온 화면: 제목 + 한 줄 + 할 일 */
export function EmptyState({ title, message, children, style }: { title: string; message?: string; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.empty, style]}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {message ? <Text style={styles.emptyMessage}>{message}</Text> : null}
      {children}
    </View>
  );
}

export function SectionTitle({ children, right, hint, style }: { children: ReactNode; right?: ReactNode; hint?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.section, style]}>
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle} accessibilityRole="header">{children}</Text>
        {right}
      </View>
      {hint ? <Text style={styles.sectionHint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  setting: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 60, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  settingTitle: { color: colors.text, fontSize: 16, lineHeight: 22 },
  settingHint: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 2 },
  button: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: 18, borderRadius: radius.md },
  compact: { minHeight: 40, paddingHorizontal: 15, borderRadius: 9 },
  main: { boxShadow: glow.button },
  fill: { borderRadius: radius.md },
  line: { borderWidth: 1, borderColor: colors.hairStrong, backgroundColor: colors.wash },
  pressed: { transform: [{ translateY: 1 }], opacity: 0.86 },
  off: { opacity: 0.4 },
  buttonText: { fontSize: 16, lineHeight: 21, fontWeight: '500', flexShrink: 1 },
  mainText: { fontWeight: '600' },
  compactText: { fontSize: 15, lineHeight: 20 },
  textButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  underline: { borderBottomWidth: 1, borderBottomColor: colors.underline },
  textButtonText: { fontSize: 15, lineHeight: 21 },
  iconButton: { padding: 6, alignItems: 'center', justifyContent: 'center' },
  play: { alignItems: 'center', justifyContent: 'center', boxShadow: glow.play },
  dotGlow: { boxShadow: glow.dot },
  chip: {
    minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 13, borderRadius: 9,
    borderWidth: 1, borderColor: colors.hair,
  },
  chipSmall: { minHeight: 36, paddingHorizontal: 12 },
  chipOn: { borderColor: colors.litLine, backgroundColor: colors.primarySoft },
  chipText: { color: colors.muted, fontSize: 15, lineHeight: 20 },
  chipTextSmall: { fontSize: 14.5 },
  tabs: { flexGrow: 0, flexShrink: 0 },
  tabsIn: { gap: 24 },
  tabsWrap: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 0 },
  tab: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingTop: 6 },
  tabText: { color: colors.muted, fontSize: 16, lineHeight: 22 },
  tabDot: { height: 14, alignItems: 'center', justifyContent: 'center' },
  pick: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  pickText: { color: colors.muted, fontSize: 16, lineHeight: 22 },
  pickHint: { color: colors.faint, fontSize: 14, lineHeight: 20, marginTop: 2 },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, minHeight: 44, paddingVertical: 6 },
  box: {
    width: 25, height: 25, borderRadius: 6, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.hairStrong,
    backgroundColor: colors.wash,
  },
  boxOn: { backgroundColor: colors.opalTop, borderColor: colors.opalTop, boxShadow: glow.button },
  checkText: { color: colors.text, fontSize: 16, lineHeight: 24 },
  fold: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  foldHead: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  foldTitle: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500', flexShrink: 1 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 24 },
  figure: { minWidth: 0, paddingRight: 8 },
  figureLine: { paddingLeft: 20, borderLeftWidth: 1, borderLeftColor: colors.hair },
  figureLine3: { paddingLeft: 14, borderLeftWidth: 1, borderLeftColor: colors.hair },
  figureLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 22 },
  figureLabel: { color: colors.muted, fontSize: 15, lineHeight: 21, flexShrink: 1 },
  figureValue: { ...display(26, 1.3), marginTop: 2 },
  figureSub: { color: colors.faint, fontSize: 14, lineHeight: 20 },
  track: { width: 46, height: 26, borderRadius: 13, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: 10, marginLeft: 3, backgroundColor: colors.knobOff },
  knobOn: { marginLeft: 23, backgroundColor: colors.knobOn, boxShadow: glow.knob },
  field: {
    color: colors.text, fontSize: 16, minHeight: 50, paddingHorizontal: 15, paddingVertical: 12, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.hairStrong, backgroundColor: colors.wash,
  },
  fieldTall: { minHeight: 96, textAlignVertical: 'top', lineHeight: 23 },
  fieldOn: { borderColor: colors.litLineStrong },
  label: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500', marginBottom: 10 },
  labelHint: { color: colors.faint, fontSize: 14, fontWeight: '400' },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.track },
  barOn: { height: 4, borderRadius: 2, backgroundColor: colors.primary, boxShadow: glow.line },
  empty: { paddingTop: 44, paddingBottom: 36, gap: 8 },
  emptyTitle: { ...display(23) },
  emptyMessage: { color: colors.muted, fontSize: 15, lineHeight: 23 },
  section: { marginBottom: space.lg },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  sectionTitle: { ...display(24), flexShrink: 1 },
  sectionHint: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: 6 },
});
