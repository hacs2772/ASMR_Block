import React from 'react';
import { useTranslation } from 'react-i18next';
import { IoLink, IoLogoInstagram, IoLogoSoundcloud, IoLogoTiktok, IoLogoYoutube } from 'react-icons/io5';
import { linkInfo } from '../../lib/creatorLinks';

const ICONS = { youtube: IoLogoYoutube, instagram: IoLogoInstagram, tiktok: IoLogoTiktok, soundcloud: IoLogoSoundcloud };

/** 링크 종류 아이콘 (모르는 곳·X는 고리 모양) */
export function CreatorLinkIcon({ url, size = 18, className = '' }) {
  const info = url ? linkInfo(/^https?:\/\//i.test(url) ? url : `https://${url}`) : null;
  const Icon = (info && ICONS[info.kind]) || IoLink;
  return <Icon size={size} className={className} aria-hidden="true" />;
}

/** 크리에이터 페이지: 링크 (새 창, 검색 엔진이 따라가지 않게 nofollow ugc) */
function CreatorLinks({ links, nickname }) {
  const { t } = useTranslation();
  const items = (links || []).map((url) => ({ url, info: linkInfo(url) })).filter((x) => x.info);
  if (!items.length) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-x-7" aria-label={t('cprofile.linksA11y', { nickname })} data-testid="creator-links">
      {items.map(({ url, info }) => (
        <li key={url}>
          <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" data-testid="creator-link"
            className="flex min-h-[44px] max-w-[15rem] items-center gap-2 text-[15px] text-muted transition-colors hover:text-ink">
            <CreatorLinkIcon url={url} size={17} />
            <span className="truncate">{info.label}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default CreatorLinks;
