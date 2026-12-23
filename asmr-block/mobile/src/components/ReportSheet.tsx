import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useQueryClient } from '@tanstack/react-query';
import { hiddenApi, reportApi, type ReportReason, type ReportTargetType } from '@/api/endpoints';
import { confirm, notify } from '@/lib/dialog';
import { useAuth } from '@/store/auth';
import { useHidden } from '@/store/hidden';
import { colors } from '@/theme';
import { Sheet } from './Sheet';
import { Button, Field, IconButton, PickRow, TextTabs } from './ui';
import { useTranslation } from 'react-i18next';

/** 이유 이름 = 사전 report.reason.{key} */
export const REPORT_REASONS: { key: ReportReason }[] = [
  { key: 'COPYRIGHT' },
  { key: 'OFFENSIVE' },
  { key: 'SPAM' },
  { key: 'OTHER' },
];

type Props = {
  visible: boolean;
  onClose: () => void;
  target: { type: ReportTargetType; id: number; title: string };
  /** 있으면 "올린 사람" 신고도 고를 수 있음 */
  owner?: { id: number; nickname: string } | null;
};

/** 신고하기 (블록·공개 조합·올린 사람). 로그인 없이도 보낼 수 있어요. 로그인했으면 보낸 뒤 그 크리에이터를 숨길지 물어봄 */
export function ReportSheet({ visible, onClose, target, owner }: Props) {
  const { t } = useTranslation();
  const [about, setAbout] = useState<'target' | 'owner'>('target');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [detail, setDetail] = useState('');
  const [sending, setSending] = useState(false);
  const me = useAuth((s) => s.user);
  const addHidden = useHidden((s) => s.add);
  const queryClient = useQueryClient();

  // 닫을 때 비워 둠 (다음에 열면 처음부터)
  const close = () => {
    setAbout('target');
    setReason(null);
    setDetail('');
    onClose();
  };

  const send = async () => {
    if (!reason) {
      notify(t('report.pickReason'));
      return;
    }
    const who = about === 'owner' && owner ? { targetType: 'USER' as const, targetId: owner.id } : { targetType: target.type, targetId: target.id };
    setSending(true);
    try {
      await reportApi.send({ ...who, reason, detail: detail.trim() || null });
      close();
      // 로그인한 사람이 남의 것을 신고했으면 "이 크리에이터도 숨길까요?" (스토어 심사: 사용자 차단, V20)
      if (owner && me && owner.id !== me.id) {
        // "@"와 닉네임 사이에서 줄이 바뀌지 않게 (보이지 않는 글자 이음표)
        const nickname = `\u2060${owner.nickname}`;
        const yes = await confirm(t('hide.reported'), t('hide.askAfterReport', { nickname }), t('hide.hideOwner', { nickname }));
        if (yes) {
          await hiddenApi.hide(owner.id);
          addHidden(owner.id);
          void queryClient.invalidateQueries();
          notify(t('hide.done'));
        }
      } else {
        notify(t('report.received'), t('report.receivedBody'));
      }
    } catch (e) {
      notify(t('report.sendFailed'), (e as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={close} title={t('report.title')} over={`${t(`report.typeCap.${target.type}`)} ‘${target.title}’`} testID="report-sheet">
      {owner ? (
        <TextTabs wrap edge={0} style={{ marginTop: 14 }} value={about} onChange={setAbout} items={[
          { key: 'target', label: t(`report.thisTarget.${target.type}`) },
          { key: 'owner', label: t('report.owner', { nickname: owner.nickname }), testID: 'report-owner' },
        ]} />
      ) : null}
      <View style={styles.reasons} accessibilityRole="radiogroup">
        {REPORT_REASONS.map((r) => (
          <PickRow key={r.key} role="radio" label={t(`report.reason.${r.key}`)} active={reason === r.key} onPress={() => setReason(r.key)} testID={`report-reason-${r.key}`} />
        ))}
      </View>
      <Field style={styles.detail} value={detail} onChangeText={setDetail} multiline maxLength={500} textAlignVertical="top"
        placeholder={t('report.detail')} accessibilityLabel={t('report.detail')} testID="report-detail" />
      <Text style={styles.note}>{t('report.anonymous')}</Text>
      <Button title={t('report.title')} onPress={() => void send()} loading={sending} style={{ marginTop: 18 }} testID="report-send" />
    </Sheet>
  );
}

/** 작은 깃발 버튼 + 신고 창 */
export function ReportFlag({ target, owner, testID, size = 15 }: Omit<Props, 'visible' | 'onClose'> & { testID?: string; size?: number }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton icon="flag-outline" size={size} color={colors.faint} label={t('report.reportThis', { title: target.title })} onPress={() => setOpen(true)} testID={testID} />
      <ReportSheet visible={open} onClose={() => setOpen(false)} target={target} owner={owner} />
    </>
  );
}

const styles = StyleSheet.create({
  reasons: { marginTop: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  detail: { marginTop: 20, minHeight: 88 },
  note: { color: colors.faint, fontSize: 14, lineHeight: 21, marginTop: 10 },
});
