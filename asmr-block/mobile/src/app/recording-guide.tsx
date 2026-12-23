import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { GlassBlock, snapUnit } from '@/components/brand/GlassBlock';
import { Button, CheckRow } from '@/components/ui';
import { RECORDING_CHECKLIST, RECORDING_DONTS, RECORDING_SECTIONS } from '@/lib/recording';
import { colors, display, space } from '@/theme';
import { useTranslation } from 'react-i18next';
import { RECORDING_CHECKLIST_EN, RECORDING_DONTS_EN, RECORDING_SECTIONS_EN } from '@/lib/recording.en';

/** 지금 언어의 녹음 가이드 내용 (영어는 lib/recording.en.ts) */
function useRecording() {
  const { i18n } = useTranslation();
  return i18n.language === 'en'
    ? { checklist: RECORDING_CHECKLIST_EN, sections: RECORDING_SECTIONS_EN, donts: RECORDING_DONTS_EN }
    : { checklist: RECORDING_CHECKLIST, sections: RECORDING_SECTIONS, donts: RECORDING_DONTS };
}

/** 녹음 가이드 (블록 판매 → 녹음 가이드): 휴대폰 하나로 듣기 좋은 블록 녹음하는 법. 웹 /sell/guide와 같은 내용 */
export default function RecordingGuideScreen() {
  const { t } = useTranslation();
  const { sections, donts } = useRecording();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.headline} accessibilityRole="header">{t('rec.headline')}</Text>
      <Text style={styles.lead}>{t('rec.lead')}</Text>

      <Checklist />

      {sections.map((s) => (
        <View key={s.key} style={styles.section} testID={`rec-section-${s.key}`}>
          <Text style={styles.title} accessibilityRole="header">{s.title}</Text>
          {s.key === 'mic' ? <MicDistance /> : null}
          <Points list={s.points} />
        </View>
      ))}

      <View style={styles.section} testID="rec-donts">
        <Text style={styles.title} accessibilityRole="header">{t('rec.dontsTitle')}</Text>
        <Points list={donts} />
        <Text style={styles.note}>{t('rec.dontsNote')}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.end}>{t('rec.endBody')}</Text>
        <Button title={t('rec.go')} onPress={() => router.navigate('/upload')} style={{ marginTop: 20 }} testID="rec-go-sell" />
      </View>
    </ScrollView>
  );
}

function Points({ list }: { list: string[] }) {
  return (
    <View style={styles.points}>
      {list.map((p) => (
        <View key={p} style={styles.point}>
          <View style={styles.dot} />
          <Text style={styles.pointText}>{p}</Text>
        </View>
      ))}
    </View>
  );
}

/** 녹음 버튼 누르기 전 체크 (이 화면에서만, 저장하지 않음) */
function Checklist() {
  const { t } = useTranslation();
  const [done, setDone] = useState<Record<string, boolean>>({});
  const { checklist } = useRecording();
  const count = checklist.filter((c) => done[c.key]).length;
  const all = count === checklist.length;
  return (
    <View style={styles.section} testID="rec-checklist">
      <View style={styles.checkHead}>
        <Text style={[styles.title, { flexShrink: 1 }]} accessibilityRole="header">{t('rec.checkTitle')}</Text>
        <Text style={[styles.count, all && { color: colors.primaryText }]} testID="rec-check-count">
          {all ? t('rec.ready') : `${count}/${checklist.length}`}
        </Text>
      </View>
      <View style={{ marginTop: 6 }}>
        {checklist.map((c) => (
          <CheckRow key={c.key} label={c.text} checked={!!done[c.key]} onChange={() => setDone((d) => ({ ...d, [c.key]: !d[c.key] }))} testID={`rec-check-${c.key}`} />
        ))}
      </View>
      {all ? <Text style={styles.ready} accessibilityLiveRegion="polite">{t('rec.readyMsg')}</Text> : null}
    </View>
  );
}

/** 좁으면 "·"에서만 줄바꿈 (영어 "15–20 cm"가 갈라지지 않게: 띄어쓰기·대시 뒤에 줄바꿈 금지 글자) */
const keepTogether = (text: string) => text.split(' · ').map((part) => part.replace(/ /g, '\u00A0').replace(/–/g, '–\u2060')).join(' · ');

/** 휴대폰 마이크와 소리 사이 "한 뼘": 책에 기대 놓은 휴대폰(가는 선), 치수선, 켜진 블록 (웹 녹음 가이드와 같은 그림) */
function MicDistance() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const u = snapUnit(width < 360 ? 28 : 33);
  const h = 122;
  return (
    <View style={{ marginTop: 20, marginBottom: 6 }} accessible accessibilityLabel={t('rec.diagramA11y')}>
      <View style={styles.art}>
        {/* 그림의 왼쪽 빈 곳(책 앞)은 잘라 내고, 바닥선에 맞춤 */}
        <Svg width={h * 0.72} height={h} viewBox="40 18 86 120" fill="none">
          <G stroke={colors.faint} strokeWidth={1.5} strokeLinejoin="round"><Path d="M46 138V80h22v58M51 89h12M51 95h12" /></G>
          <G transform="rotate(-19 96 138)" strokeWidth={1.5} strokeLinejoin="round">
            <Rect x={86} y={24} width={12} height={114} rx={4} stroke={colors.text} />
            <Path d="M98 34v92" stroke={colors.faint} />
          </G>
          <Circle cx={101} cy={137} r={9} fill={colors.primary} opacity={0.2} />
          <Circle cx={101} cy={137} r={3.2} fill={colors.primary} />
        </Svg>
        <View style={styles.ruler}>
          <Text style={styles.rulerText}>{keepTogether(t('rec.distance'))}</Text>
          <View style={styles.rulerLine}><View style={styles.tick} /><View style={styles.line} /><View style={styles.tick} /></View>
        </View>
        <GlassBlock category={{ code: 'tap.tapping', groupCode: 'tap' }} n={2} u={u} on={0.85} style={{ marginLeft: 0.7 * u, marginRight: 8 }} />
      </View>
      <View style={styles.names}>
        <Text style={[styles.name, { marginLeft: h * 0.44 }]}>{t('rec.mic')}</Text>
        <Text style={styles.name}>{t('rec.source')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.page, paddingTop: 12, paddingBottom: 56 },
  headline: display(30),
  lead: { color: colors.muted, fontSize: 16, lineHeight: 25, marginTop: 12 },
  section: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 26, marginTop: 34 },
  title: display(22),
  points: { gap: 11, marginTop: 14 },
  point: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.faint, marginTop: 11 },
  pointText: { color: colors.muted, fontSize: 16, lineHeight: 26, flex: 1 },
  note: { color: colors.faint, fontSize: 15, lineHeight: 23, marginTop: 18 },
  end: { color: colors.muted, fontSize: 16, lineHeight: 25 },
  checkHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 14 },
  count: { color: colors.faint, fontSize: 15, lineHeight: 22 },
  ready: { color: colors.primaryText, fontSize: 15, lineHeight: 23, marginTop: 10 },
  art: { flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: colors.borderStrong },
  ruler: { flex: 1, minWidth: 60, marginLeft: -4, marginRight: 4, marginBottom: 30 },
  rulerText: { color: colors.text, fontSize: 14, lineHeight: 19, textAlign: 'center', marginBottom: 8 },
  rulerLine: { flexDirection: 'row', alignItems: 'center' },
  tick: { width: 1, height: 11, backgroundColor: colors.muted },
  line: { flex: 1, height: 1, backgroundColor: colors.muted },
  names: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 9 },
  name: { color: colors.muted, fontSize: 14, lineHeight: 20 },
});
