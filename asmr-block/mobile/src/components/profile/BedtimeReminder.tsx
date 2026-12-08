import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { BEDTIME_PREF, BEDTIME_STEP, formatBedtime, parseBedtime, serializeBedtime, shiftBedtime, type Bedtime } from '@/lib/bedtime';
import { applyBedtime, bedtimeSupported } from '@/lib/bedtimeNotice';
import { confirm } from '@/lib/dialog';
import { getPref, setPref } from '@/lib/prefs';
import { colors, fonts, plate, radius, space } from '@/theme';

/**
 * 내 정보 "잘 시간 알림" (앱만): 켜면 매일 고른 시각에 "잘 시간이에요" 알림, 누르면 최근 조합을 바로 틀어 줌.
 * 휴대폰 안에서만 예약 (서버 푸시 없음). 웹 미리보기에서는 안 보임
 */
export function BedtimeReminder() {
  const { t, i18n } = useTranslation();
  const [value, setValue] = useState<Bedtime | null>(null);
  const [busy, setBusy] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    void getPref(BEDTIME_PREF).then((raw) => setValue(parseBedtime(raw)));
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, []);

  // 켜져 있으면 화면 언어가 바뀔 때 알림 글도 새 언어로 다시 예약
  useEffect(() => {
    if (value?.on) void applyBedtime(value).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  if (!bedtimeSupported || !value) return null;

  const save = async (next: Bedtime) => {
    setValue(next);
    await setPref(BEDTIME_PREF, serializeBedtime(next));
  };

  const toggle = async (on: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      const next = { ...value, on };
      const result = await applyBedtime(next);
      if (result === 'denied') {
        await save({ ...next, on: false });
        const open = await confirm(t('bedtime.deniedTitle'), t('bedtime.deniedBody'), t('bedtime.openSettings'));
        if (open) void Linking.openSettings();
        return;
      }
      await save(next);
    } finally {
      setBusy(false);
    }
  };

  // 시각을 옮기면 바로 보이고, 손을 멈춘 뒤 한 번만 다시 예약
  const shift = (minutes: number) => {
    const next = shiftBedtime(value, minutes);
    void save(next);
    if (!next.on) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { void applyBedtime(next).catch(() => {}); }, 600);
  };

  return (
    <View style={styles.card} testID="bedtime">
      <View style={styles.head}>
        <Ionicons name="moon" size={18} color={colors.primaryText} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t('bedtime.title')}</Text>
          <Text style={styles.hint}>{t('bedtime.hint')}</Text>
        </View>
        <Switch value={value.on} onValueChange={(v) => void toggle(v)} disabled={busy}
          trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.white}
          accessibilityLabel={t('bedtime.title')} testID="bedtime-switch" />
      </View>
      <View style={[styles.timeRow, !value.on && { opacity: 0.5 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('bedtime.earlier', { min: BEDTIME_STEP })} hitSlop={8}
          onPress={() => shift(-BEDTIME_STEP)} style={styles.step} testID="bedtime-earlier">
          <Ionicons name="remove" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.time} testID="bedtime-time">{formatBedtime(value.hour, value.minute)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('bedtime.later', { min: BEDTIME_STEP })} hitSlop={8}
          onPress={() => shift(BEDTIME_STEP)} style={styles.step} testID="bedtime-later">
          <Ionicons name="add" size={18} color={colors.text} />
        </Pressable>
      </View>
      {value.on ? <Text style={styles.hint}>{t('bedtime.onNote', { time: formatBedtime(value.hour, value.minute) })}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...plate, padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { color: colors.text, fontSize: 15, fontWeight: '800' },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg },
  step: {
    width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg,
  },
  time: { color: colors.text, fontSize: 26, fontFamily: fonts.display, minWidth: 130, textAlign: 'center' },
});
