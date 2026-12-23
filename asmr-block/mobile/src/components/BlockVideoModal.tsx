import { useVideoPlayer, VideoView } from 'expo-video';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { colors, space } from '@/theme';
import { Sheet } from './Sheet';
import { useTranslation } from 'react-i18next';

type Props = {
  title: string;
  videoUrl: string | null;
  visible: boolean;
  onClose: () => void;
};

/** 블록 영상 보기 (이름표의 "영상 보기"): 영상은 소리 없이 되풀이, 소리는 블록 듣기로 같이 */
export function BlockVideoModal({ title, videoUrl, visible, onClose }: Props) {
  const { t } = useTranslation();
  const player = useVideoPlayer(visible ? videoUrl : null, (p) => {
    p.muted = true;
    p.loop = true;
    p.audioMixingMode = 'mixWithOthers';
    p.play();
  });
  return (
    <Sheet visible={visible} onClose={onClose} bare testID="block-video">
      <VideoView player={player} style={styles.video} contentFit="cover" nativeControls={false} />
      <View style={styles.words}>
        <Text style={styles.title} numberOfLines={2}>{title}</Text>
        <Text style={styles.sub}>{t('videoModal.note')}</Text>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  video: { width: '100%', aspectRatio: 16 / 9, backgroundColor: colors.black },
  words: { paddingHorizontal: space.page, paddingTop: 18, paddingBottom: 22 },
  title: { color: colors.text, fontSize: 17, lineHeight: 24, fontWeight: '500' },
  sub: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 3 },
});
