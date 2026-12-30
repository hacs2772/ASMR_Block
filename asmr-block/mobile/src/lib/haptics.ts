import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** 고르거나 켤 때 손끝에 아주 작게 톡 (웹 미리보기는 없음) */
export const tick = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
};
