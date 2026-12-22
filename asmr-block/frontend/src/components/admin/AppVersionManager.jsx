import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { adminApi, errorMessage } from '../../api/api';
import { serverTime } from '../../lib/time';
import BlockLoader from '../brand/BlockLoader';

const NAMES = { android: '안드로이드', ios: '아이폰' };

/** 한국 시간으로 */
const kst = (at) => serverTime(at)?.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }) ?? '';

/**
 * 앱 버전 안내 (V33): 최소 버전보다 낮은 앱은 "업데이트가 필요해요" 화면(못 씀), 최신 버전보다 낮으면 홈에 "새 버전" 띠.
 * 스토어에 새 버전을 올리고 심사가 끝난 뒤에 바꾸기 (먼저 바꾸면 받을 수 없는 버전으로 업데이트하라고 나옴)
 */
function AppVersionManager() {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    adminApi.appVersions().then(setRows).catch((e) => { toast.error(errorMessage(e)); setRows([]); });
  }, []);

  if (rows === null) return <BlockLoader small label="불러오는 중" />;

  return (
    <section className="mt-10" data-testid="app-version-manager">
      <h2 className="text-xl">앱 버전 안내</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        스토어에 새 버전이 올라간 뒤에 바꿔요. 최신 버전보다 낮은 앱은 홈에 "새 버전이 나왔어요" 띠가 뜨고(닫을 수 있음),
        최소 버전보다 낮은 앱은 업데이트하기 전엔 쓸 수 없어요. 서버를 크게 바꿔서 예전 앱이 고장 날 때만 최소 버전을 올려요.
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {rows.map((row) => (
          <ReleaseForm key={row.platform} row={row}
            onSaved={(saved) => setRows((list) => list.map((r) => (r.platform === saved.platform ? saved : r)))} />
        ))}
      </div>
      <p className="mt-3 text-xs text-faint">지금 만들고 있는 앱 버전은 mobile/app.json의 version이에요. 처음엔 둘 다 0.0.0(안내 없음).</p>
    </section>
  );
}

function ReleaseForm({ row, onSaved }) {
  const [min, setMin] = useState(row.minVersion);
  const [latest, setLatest] = useState(row.latestVersion);
  const [url, setUrl] = useState(row.storeUrl || '');
  const [saving, setSaving] = useState(false);
  const changed = min !== row.minVersion || latest !== row.latestVersion || url !== (row.storeUrl || '');

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await adminApi.saveAppVersion(row.platform, { minVersion: min, latestVersion: latest, storeUrl: url || null });
      onSaved(saved);
      setMin(saved.minVersion);
      setLatest(saved.latestVersion);
      setUrl(saved.storeUrl || '');
      toast.success(`${NAMES[row.platform]} 앱 버전 안내를 바꿨어요.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card space-y-3 p-5" onSubmit={save} data-testid={`app-version-${row.platform}`}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-lg">{NAMES[row.platform]}</h3>
        <span className="text-xs text-faint">{kst(row.updatedAt)} 바꿈</span>
      </div>
      <div className="flex gap-3">
        <label className="flex-1">
          <span className="label">최신 버전</span>
          <input className="input" value={latest} maxLength={20} onChange={(e) => setLatest(e.target.value)} placeholder="1.2.0"
            data-testid={`app-version-${row.platform}-latest`} />
        </label>
        <label className="flex-1">
          <span className="label">최소 버전 (이보다 낮으면 못 씀)</span>
          <input className="input" value={min} maxLength={20} onChange={(e) => setMin(e.target.value)} placeholder="1.0.0"
            data-testid={`app-version-${row.platform}-min`} />
        </label>
      </div>
      <label className="block">
        <span className="label">스토어 주소 (업데이트 버튼이 여는 곳)</span>
        <input className="input" value={url} maxLength={300} onChange={(e) => setUrl(e.target.value)}
          placeholder={row.platform === 'ios' ? 'https://apps.apple.com/app/id...' : 'https://play.google.com/store/apps/details?id=...'}
          data-testid={`app-version-${row.platform}-url`} />
        {row.platform === 'ios' && !row.storeUrl && (
          <span className="mt-1 block text-xs text-faint">앱스토어에 앱을 등록하면 생겨요. 비어 있으면 웹사이트를 열어요.</span>
        )}
      </label>
      <button type="submit" className="btn-pink btn-sm" disabled={!changed || saving} data-testid={`app-version-${row.platform}-save`}>
        저장
      </button>
    </form>
  );
}

export default AppVersionManager;
