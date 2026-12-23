import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { adminApi, errorMessage } from '../../api/api';
import BlockLoader from '../brand/BlockLoader';
import { serverTime } from '../../lib/time';
import { AdminHead } from './AdminRow';

/**
 * 코인 관리: 사람을 찾아 코인 주기(+)·회수(-) — 받은 코인(이벤트 코인)으로 들어감, 정산 안 됨.
 * 크리에이터 정산: 충전 코인으로 팔린 몫(정산 대기)을 실제로 송금한 뒤 "정산 완료로 표시".
 * 스토어 환불(V31): 환불된 결제의 코인은 저절로 빠짐 (구글 한 시간마다 · 애플 서버 알림), 여기서 구글은 바로 확인도
 */
function CoinManager() {
  return (
    <div className="space-y-16">
      <GrantPanel />
      <EarningsPanel />
      <RefundPanel />
    </div>
  );
}

function RefundPanel() {
  const [busy, setBusy] = useState(false);
  const check = () => {
    setBusy(true);
    adminApi.checkRefunds()
      .then((r) => toast.success(`무효화된 구매 ${r.voided}건 중 ${r.refunded}건의 코인을 새로 뺐어요.`))
      .catch((e) => toast.error(errorMessage(e)))
      .finally(() => setBusy(false));
  };
  return (
    <section>
      <AdminHead title="스토어 환불">
        스토어에서 환불된 결제의 코인은 저절로 빠져요(구글은 한 시간마다, 애플은 알림이 오면 바로). 이미 써 버렸으면
        그 사람에게 <b className="font-medium text-ink">갚을 코인</b>으로 남고, 그 코인으로 산 블록의 정산 안 한 크리에이터 몫도 빠져요.
      </AdminHead>
      <button type="button" className="btn-line btn-sm mt-5" disabled={busy} onClick={check} data-testid="refund-check">
        {busy ? '확인하는 중…' : '구글 플레이 환불 지금 확인'}
      </button>
    </section>
  );
}

function GrantPanel() {
  const [q, setQ] = useState('');
  const [users, setUsers] = useState(null);
  const [open, setOpen] = useState(null);
  const [history, setHistory] = useState(null);
  const search = useCallback((query) => {
    adminApi.coinUsers(query).then(setUsers).catch((e) => { toast.error(errorMessage(e)); setUsers([]); });
  }, []);
  useEffect(() => { search(''); }, [search]);

  return (
    <section>
      <AdminHead title="코인 주기">
        베타 테스터에게 코인을 줘서 유료 블록을 사 보게 할 수 있어요. 준 코인은 <b className="font-medium text-ink">받은 코인</b>이라
        크리에이터 정산에는 안 들어가요. 잘못 줬으면 앞에 <b className="font-medium text-ink">-</b>를 붙여 회수해요(받은 코인에서만).
        결제 문의가 오면 &ldquo;내역&rdquo;에서 스토어 결제 번호와 코인 패스 상태를 볼 수 있어요.
      </AdminHead>
      <form className="mt-6 flex max-w-[620px] gap-3" onSubmit={(e) => { e.preventDefault(); search(q.trim()); }}>
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} aria-label="사람 찾기" placeholder="이메일이나 닉네임 일부 (비우면 최근 가입)" data-testid="coin-search" />
        <button type="submit" className="btn-line shrink-0" data-testid="coin-search-btn">찾기</button>
      </form>
      {users === null ? <div className="py-10"><BlockLoader small /></div> : users.length === 0 ? (
        <p className="mt-6 text-muted">찾는 사람이 없어요.</p>
      ) : (
        <div className="rows mt-6">
          {users.map((u) => (
            <div key={u.id} className="py-4" data-testid={`coin-user-${u.id}`}>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <div className="min-w-[180px] flex-1">
                  <p className="truncate font-medium">{u.nickname}</p>
                  <p className="truncate text-[14px] text-muted">{u.email} · #{u.id}</p>
                </div>
                {u.debt > 0 && <p className="text-[15px] text-warn" data-testid={`coin-debt-${u.id}`} title="스토어 환불로 생긴 갚을 코인 (다음에 들어오는 코인으로 먼저 갚음)">갚을 {u.debt}</p>}
                <p className="text-right tabular-nums">
                  <span className="block font-medium" data-testid={`coin-balance-${u.id}`}>{u.balance}코인</span>
                  <span className="text-[14px] text-muted">받은 {u.bonus} · 충전 {u.paid}</span>
                </p>
                <button type="button" className="btn-line btn-sm" onClick={() => setHistory(history === u.id ? null : u.id)} aria-expanded={history === u.id}
                  data-testid={`coin-history-btn-${u.id}`}>내역</button>
                <button type="button" className="btn-line btn-sm" onClick={() => setOpen(open === u.id ? null : u.id)} aria-expanded={open === u.id}>코인 주기</button>
              </div>
              {history === u.id && <CoinHistory userId={u.id} />}
              {open === u.id && (
                <GrantForm user={u} onDone={(updated) => {
                  setUsers((list) => list.map((x) => (x.id === updated.id ? updated : x)));
                  setOpen(null);
                }} />
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const TX_LABEL = {
  GRANT: '관리자', PURCHASE: '블록 구매', CHARGE: '충전', REFUND: '스토어 환불', DEBT: '갚을 코인 갚음',
  WELCOME: '환영 코인', INVITE: '친구 초대', SUBSCRIPTION: '코인 패스',
};
const PASS_LABEL = {
  ACTIVE: '구독 중', CANCELED: '해지함(기간 끝까지 씀)', GRACE: '결제 문제(유예 기간)', ON_HOLD: '결제 문제(멈춤)',
  PENDING: '결제 기다림', EXPIRED: '끝남', REVOKED: '환불·취소됨',
};
const when = (at) => serverTime(at)?.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }) ?? '';

/** 한 사람의 코인 내역: 결제 문의가 오면 스토어 결제 번호(구글 주문 번호·애플 거래 번호)로 콘솔에서 찾기 */
function CoinHistory({ userId }) {
  const [h, setH] = useState(null);
  useEffect(() => {
    adminApi.coinHistory(userId).then(setH).catch((e) => { toast.error(errorMessage(e)); setH(false); });
  }, [userId]);
  if (h === null) return <div className="mt-3"><BlockLoader small /></div>;
  if (!h) return null;
  const s = h.subscription;
  return (
    <div className="mt-4 rounded-[10px] bg-plate p-4 sm:p-5" data-testid={`coin-history-${userId}`}>
      <p className="font-medium">코인 내역</p>
      <p className="mt-1 text-[15px] text-muted" data-testid="coin-history-pass">
        코인 패스: {s?.status ? (
          <>
            <b className="font-medium text-ink">{PASS_LABEL[s.status] ?? s.status}</b>
            {' · '}{s.platform === 'ios' ? 'App Store' : '구글 플레이'}
            {s.expiresAt && <> · {s.active ? '다음 갱신' : '끝난 때'} {when(s.expiresAt)}</>}
            {s.active && !s.autoRenew && ' · 자동 갱신 꺼짐'}
          </>
        ) : '구독한 적 없음'}
      </p>
      {h.transactions.length === 0 ? <p className="mt-3 text-[15px] text-muted">코인 내역이 없어요.</p> : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-[14px] tabular-nums">
            <thead className="text-left text-faint">
              <tr><th className="py-2 pr-4 font-normal">때</th><th className="pr-4 font-normal">종류</th><th className="pr-4 text-right font-normal">코인</th><th className="pr-4 text-right font-normal">남은</th><th className="pr-4 font-normal">메모</th><th className="font-normal">스토어 결제 번호</th></tr>
            </thead>
            <tbody>
              {h.transactions.map((t) => (
                <tr key={t.id} className="border-t border-line align-top" data-testid={`coin-tx-${t.id}`}>
                  <td className="whitespace-nowrap py-2 pr-4 text-muted">{when(t.at)}</td>
                  <td className="whitespace-nowrap py-2 pr-4">{TX_LABEL[t.type] ?? t.type}</td>
                  <td className={`whitespace-nowrap py-2 pr-4 text-right font-medium ${t.type === 'REFUND' ? 'text-warn' : ''}`}>
                    {t.amount > 0 ? `+${t.amount}` : t.amount}
                    {t.debtAmount !== 0 && <span className="block font-normal text-warn">갚을 {t.debtAmount > 0 ? `+${t.debtAmount}` : t.debtAmount}</span>}
                  </td>
                  <td className="py-2 pr-4 text-right text-muted">{t.balanceAfter}</td>
                  <td className="py-2 pr-4 text-muted">{t.blockTitle ?? t.note ?? ''}</td>
                  <td className="select-all break-all py-2 font-mono text-[13px] text-faint">{t.externalId ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {h.total > h.transactions.length && <p className="mt-3 text-[14px] text-faint">최근 {h.transactions.length}줄만 보여요 (전체 {h.total}줄).</p>}
    </div>
  );
}

function GrantForm({ user, onDone }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isInteger(n) || n === 0) return toast.error('코인 수를 적어 주세요. (회수는 앞에 -)');
    setSaving(true);
    try {
      const res = await adminApi.grantCoins(user.id, n, note.trim() || null);
      toast.success(res.message);
      onDone(res.data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
    return undefined;
  };
  return (
    <form onSubmit={submit} className="mt-4 flex max-w-[720px] flex-wrap gap-3" data-testid="coin-grant-form">
      <input className="input w-32" type="number" aria-label="코인 수" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="예: 100" data-testid="coin-amount" />
      <input className="input min-w-[200px] flex-1" aria-label="이유" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200}
        placeholder="이유 (그 사람 코인 내역에 보여요, 예: 베타 테스터 감사)" data-testid="coin-note" />
      <button type="submit" className="btn-main" disabled={saving} data-testid="coin-grant">{Number(amount) < 0 ? '회수' : '주기'}</button>
    </form>
  );
}

function EarningsPanel() {
  const [rows, setRows] = useState(null);
  useEffect(() => { adminApi.earnings().then(setRows).catch((e) => { toast.error(errorMessage(e)); setRows([]); }); }, []);
  const settle = async (r) => {
    const note = window.prompt(`${r.nickname}님에게 ${r.pendingCoins}코인(${r.pendingKrw.toLocaleString('ko-KR')}원)을 송금했나요?\n메모(선택, 예: 11월 정산 국민은행 송금)`, '');
    if (note === null) return;
    try {
      const res = await adminApi.settle(r.creatorId, note.trim() || null);
      toast.success(res.message);
      setRows(res.data);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <section>
      <AdminHead title="크리에이터 정산">
        블록이 <b className="font-medium text-ink">충전 코인</b>으로 팔리면 정해 둔 비율(설정 <code>app.coins.creator-share-percent</code>)만큼 크리에이터 몫이 쌓여요.
        실제 송금은 직접 하고, 보낸 뒤에 &ldquo;정산 완료로 표시&rdquo;를 눌러 기록을 남겨요. 받은 코인으로 팔린 건 몫이 없어요.
      </AdminHead>
      {rows === null ? <div className="py-10"><BlockLoader small /></div> : rows.length === 0 ? (
        <p className="mt-6 text-muted">아직 팔린 블록이 없어요.</p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[760px] text-[15px] tabular-nums">
            <thead className="text-left text-muted">
              <tr className="border-b border-line-strong">
                <th className="py-3 pr-4 font-normal">크리에이터</th><th className="py-3 pr-4 text-right font-normal">판매</th><th className="py-3 pr-4 text-right font-normal">팔린 코인</th>
                <th className="py-3 pr-4 text-right font-normal">그중 받은 코인</th><th className="py-3 pr-4 text-right font-normal">정산 대기</th><th className="py-3 pr-4 text-right font-normal">정산함</th><th className="py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.creatorId} className="border-b border-line" data-testid={`earning-${r.creatorId}`}>
                  <td className="py-3 pr-4"><p className="font-medium">{r.nickname}</p><p className="text-[14px] text-muted">{r.email}</p></td>
                  <td className="py-3 pr-4 text-right">{r.salesCount}</td>
                  <td className="py-3 pr-4 text-right">{r.soldCoins}</td>
                  <td className="py-3 pr-4 text-right text-muted">{r.bonusSoldCoins}</td>
                  <td className="py-3 pr-4 text-right font-medium">{r.pendingCoins}코인<p className="text-[14px] font-normal text-muted">{r.pendingKrw.toLocaleString('ko-KR')}원</p></td>
                  <td className="py-3 pr-4 text-right text-muted">{r.settledCoins}</td>
                  <td className="py-3 text-right">
                    <button type="button" className="btn-line btn-sm" disabled={r.pendingCoins <= 0} onClick={() => settle(r)} data-testid={`settle-${r.creatorId}`}>정산 완료로 표시</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default CoinManager;
