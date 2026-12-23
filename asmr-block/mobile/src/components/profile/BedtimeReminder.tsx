import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { IconButton, Toggle } from '@/components/ui';
import { useTranslation } from 'react-i18next';
import { BEDTIME_PREF, BEDTIME_STEP, formatBedtime, parseBedtime, serializeBedtime, shiftBedtime, type Bedtime } from '@/lib/bedtime';
import { applyBedtime, bedtimeSupported } from '@/lib/bedtimeNotice';
import { confirm } from '@/lib/dialog';
import { getPref, setPref } from '@/lib/prefs';
import { colors, display } from '@/theme';
import { Setting } from './Setting';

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
    <Setting title={t('bedtime.title')} hint={t('bedtime.hint')} testID="bedtime"
      right={<Toggle value={value.on} onChange={(v) => void toggle(v)} disabled={busy} label={t('bedtime.title')} testID="bedtime-switch" />}>
      <View style={[styles.time, !value.on && { opacity: 0.5 }]}>
        <Text style={styles.clock} testID="bedtime-time">{formatBedtime(value.hour, value.minute)}</Text>
        <IconButton icon="remove" label={t('bedtime.earlier', { min: BEDTIME_STEP })} onPress={() => shift(-BEDTIME_STEP)} style={styles.step} testID="bedtime-earlier" />
        <IconButton icon="add" label={t('bedtime.later', { min: BEDTIME_STEP })} onPress={() => shift(BEDTIME_STEP)} style={styles.step} testID="bedtime-later" />
      </View>
      {value.on ? <Text style={styles.note}>{t('bedtime.onNote', { time: formatBedtime(value.hour, value.minute) })}</Text> : null}
    </Setting>
  );
}

const styles = StyleSheet.create({
  time: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  clock: { ...display(34, 1.25), flex: 1 },
  step: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.hairStrong, backgroundColor: colors.wash },
  note: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 10 },
});
