import { Platform, Share } from 'react-native';
import { notify } from '@/lib/dialog';
import { SITE_URL } from '@/lib/links';
import i18n from '@/locales';

/**
 * 공유 링크 (서버가 카톡 미리보기 카드를 만들어 줌): 조합 /s/{id}, 블록 /s/b/{id}, 크리에이터 /s/c/{id}, 초대 /i/{code},
 * 팅글 찾기 결과 /s/t?r=rain,tap
 * 영어 화면이면 ?lang=en → 미리보기 글도 영어, 누른 사람도 영어 화면으로 (웹 lib/share.js와 같음)
 */
const withLang = (url: string) => (i18n.language === 'en' ? `${url}${url.includes('?') ? '&' : '?'}lang=en` : url);
export const shareLinks = {
  combo: (id: number) => withLang(`${SITE_URL}/s/${id}`),
  block: (id: number) => withLang(`${SITE_URL}/s/b/${id}`),
  creator: (id: number) => withLang(`${SITE_URL}/s/c/${id}`),
  /** 친구 초대 링크 (웹 /i/{code}: 들어와서 가입하면 코드가 저절로 들어감) */
  invite: (code: string) => withLang(`${SITE_URL}/i/${code}`),
  /** 팅글 찾기 결과 (좋아한 트리거 묶음 코드, 앞에서 3개) */
  tingle: (codes: string[]) => withLang(`${SITE_URL}/s/t?r=${codes.slice(0, 3).map(encodeURIComponent).join(',')}`),
};

/** 휴대폰 공유 창 (웹 미리보기처럼 공유 창이 없으면 링크 복사) */
export async function shareLink(title: string, url: string, text = `${title} · ASMR Block`) {
  try {
    await Share.share(Platform.OS === 'ios' ? { message: text, url } : { message: `${text}\n${url}`, title });
  } catch {
    try {
      await globalThis.navigator?.clipboard?.writeText(url);
      notify(i18n.t('share.copied'), i18n.t('share.copiedBody'));
    } catch {
      notify(i18n.t('share.sendThis'), url);
    }
  }
}
