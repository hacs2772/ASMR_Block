import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { adminApi, errorMessage } from '../../api/api';
import { ICON_CHOICES, iconOf, TRIGGER_COLOR } from '../../lib/blocks';
import BlockLoader from '../brand/BlockLoader';
import GlassBlock from '../brand/GlassBlock';
import TagManager from './TagManager';
import { AdminHead, HiddenBadge, RowActions } from './AdminRow';

const COLOR_PRESETS = [...Object.values(TRIGGER_COLOR), '#E879F9', '#F59E0B', '#14B8A6', '#6366F1'];

/**
 * 트리거 종류 관리: 묶음(대분류) = 블록 색, 소분류 = 블록 아이콘.
 * 바꾸면 앱·웹 메뉴에 바로 (앱 업데이트 필요 없음). 블록이 달려 있을 수 있어 지우지 않고 숨김
 */
function CategoryManager() {
  const [tree, setTree] = useState(null);
  // 열린 입력 칸: { kind: 'new-group' } | { kind: 'new-child', parent } | { kind: 'edit', category, parent }
  const [form, setForm] = useState(null);

  useEffect(() => {
    adminApi.categories().then(setTree).catch((e) => { toast.error(errorMessage(e)); setTree([]); });
  }, []);

  const run = async (promise, message) => {
    try {
      setTree(await promise);
      if (message) toast.success(message);
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    }
  };
  const move = (siblings, index, delta) => {
    const ids = siblings.map((c) => c.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    run(adminApi.orderCategories(ids));
  };
  const toggle = (c) => run(adminApi.updateCategory(c.id, { active: !c.active }),
    c.active ? `"${c.name}" 숨겼어요. 이미 있는 블록은 그대로 보여요.` : `"${c.name}" 다시 보여요.`);

  if (tree === null) return <BlockLoader small label="불러오는 중" />;

  return (
    <div>
      <AdminHead title="트리거 종류" action={<button type="button" className="btn-line btn-sm" onClick={() => setForm({ kind: 'new-group' })} data-testid="add-group">묶음 추가</button>}>
        묶음의 색이 유리 블록 색이 되고, 고치면 앱과 웹에 바로 보여요. 블록이 달려 있을 수 있어서 지우지 않고 숨겨요.
        영어 이름은 영어 화면에 보여요(비우면 기본 영어 이름이나 한국어 이름).
      </AdminHead>

      {form?.kind === 'new-group' && (
        <CategoryForm isGroup onCancel={() => setForm(null)}
          onSave={async (body) => (await run(adminApi.addCategory(body), `"${body.name}" 묶음을 추가했어요.`)) && setForm(null)} />
      )}

      <div className="rows mt-7">
        {tree.map((g, gi) => (
          <section key={g.id} className={`py-5 ${g.active ? '' : 'opacity-60'}`} data-testid={`group-${g.code}`}>
            <div className="flex items-center gap-5">
              <GlassBlock category={g} n={2} u={24} on={0.8} className="ml-2 mt-5" />
              <div className="min-w-0 flex-1">
                <h3 className="text-[17px] font-medium">{g.name}{!g.active && <HiddenBadge />}</h3>
                <p className="truncate text-[14px] text-muted">
                  소분류 {g.children.length}개 · 블록 {g.blockCount + g.children.reduce((n, c) => n + c.blockCount, 0)}개{g.description ? ` · ${g.description}` : ''} · <span className="text-faint">{g.code}</span>
                </p>
                <EnglishLine name={g.nameEn} description={g.descriptionEn} />
              </div>
              <RowActions first={gi === 0} last={gi === tree.length - 1} active={g.active}
                onUp={() => move(tree, gi, -1)} onDown={() => move(tree, gi, 1)} onToggle={() => toggle(g)}
                onEdit={() => setForm({ kind: 'edit', category: g })} />
            </div>
            {form?.kind === 'edit' && form.category.id === g.id && (
              <CategoryForm isGroup initial={g} onCancel={() => setForm(null)}
                onSave={async (body) => (await run(adminApi.updateCategory(g.id, body), '고쳤어요.')) && setForm(null)} />
            )}

            <div className="mt-4 sm:pl-[78px]">
              {g.children.map((c, ci) => (
                <div key={c.id} className={`border-t border-line ${c.active ? '' : 'opacity-60'}`} data-testid={`child-${c.code}`}>
                  <div className="flex items-center gap-4 py-2">
                    <GlassBlock category={{ ...c, groupCode: g.code, color: g.color }} n={2} u={16} on={0.8} className="ml-1.5 mt-3" />
                    <div className="min-w-0 flex-1">
                      <p>{c.name}{!c.active && <HiddenBadge />}</p>
                      <p className="truncate text-[14px] text-muted">{c.nameEn || '영어 이름 없음'} · 블록 {c.blockCount}개 · <span className="text-faint">{c.code}</span></p>
                    </div>
                    <RowActions first={ci === 0} last={ci === g.children.length - 1} active={c.active}
                      onUp={() => move(g.children, ci, -1)} onDown={() => move(g.children, ci, 1)} onToggle={() => toggle(c)}
                      onEdit={() => setForm({ kind: 'edit', category: c, parent: g })} />
                  </div>
                  {form?.kind === 'edit' && form.category.id === c.id && (
                    <CategoryForm initial={c} parentColor={g.color} parentCode={g.code} onCancel={() => setForm(null)}
                      onSave={async (body) => (await run(adminApi.updateCategory(c.id, body), '고쳤어요.')) && setForm(null)} />
                  )}
                </div>
              ))}
              {form?.kind === 'new-child' && form.parent.id === g.id ? (
                <CategoryForm parentColor={g.color} parentCode={g.code} onCancel={() => setForm(null)}
                  onSave={async (body) => (await run(adminApi.addCategory({ ...body, parentId: g.id }), `"${body.name}" 소분류를 추가했어요.`)) && setForm(null)} />
              ) : (
                <div className="border-t border-line pt-1.5">
                  <button type="button" className="btn-text" onClick={() => setForm({ kind: 'new-child', parent: g })} data-testid={`add-child-${g.code}`}>
                    <span>소분류 추가</span>
                  </button>
                </div>
              )}
            </div>
          </section>
        ))}
      </div>

      <TagManager />
    </div>
  );
}

/** 영어 화면에 보이는 이름 (없으면 안내) */
function EnglishLine({ name, description }) {
  return (
    <p className="truncate text-[14px] text-muted" data-testid="category-en">
      {name ? `${name}${description ? ` · ${description}` : ''}` : '영어 이름 없음'}
    </p>
  );
}

/** 묶음·소분류 입력 칸 (추가·고치기 같이 씀) */
function CategoryForm({ initial, isGroup, parentColor, parentCode, onSave, onCancel }) {
  const editing = !!initial;
  const [name, setName] = useState(initial?.name || '');
  const [code, setCode] = useState('');
  const [color, setColor] = useState(initial?.color || COLOR_PRESETS[0]);
  const [icon, setIcon] = useState(initial?.icon || 'musical-notes');
  const [description, setDescription] = useState(initial?.description || '');
  const [nameEn, setNameEn] = useState(initial?.nameEn || '');
  const [descriptionEn, setDescriptionEn] = useState(initial?.descriptionEn || '');
  const [saving, setSaving] = useState(false);
  const brickColor = isGroup ? color : parentColor;

  const submit = async (e) => {
    e.preventDefault();
    // 영어 이름·설명: 빈 칸으로 저장하면 지움 (영어 화면은 기본 영어 이름이나 한국어 이름)
    const body = { name: name.trim(), nameEn: nameEn.trim(), icon };
    if (isGroup) Object.assign(body, { color, description: description.trim(), descriptionEn: descriptionEn.trim() });
    if (!editing && code.trim()) body.code = code.trim();
    setSaving(true);
    await onSave(body);
    setSaving(false);
  };

  return (
    <form onSubmit={submit} className="my-6 max-w-[820px] border-l border-line-strong pl-5 sm:pl-7" data-testid="category-form">
      <div className="flex flex-wrap items-center gap-4">
        <GlassBlock category={{ code: initial?.code, groupCode: isGroup ? initial?.code : parentCode, color: brickColor }} n={3} u={32} on={0.8} className="ml-2 mt-6" />
        <p className="text-[15px] text-muted">{isGroup ? '유리 블록은 이 색과 가장 가까운 유리로 보여요' : '유리 색은 묶음을 따르고, 사진은 소리마다 정해져 있어요'}</p>
      </div>
      <div className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <label className="block">
          <span className="label">이름</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} required
            placeholder={isGroup ? '예: 먹방·씹기' : '예: 등대·뱃고동'} data-testid="category-name" />
        </label>
        <label className="block">
          <span className="label">영어 이름 <span className="font-normal text-muted">(영어 화면, 선택)</span></span>
          <input className="input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} maxLength={30}
            placeholder={isGroup ? 'e.g. Mukbang & Chewing' : 'e.g. Lighthouse horn'} data-testid="category-name-en" />
        </label>
        {!editing && (
          <label className="block">
            <span className="label">영문 코드 <span className="font-normal text-muted">(선택, 비우면 자동)</span></span>
            <div className="flex items-center gap-1">
              {!isGroup && <span className="text-muted">{parentCode}.</span>}
              <input className="input" value={code} onChange={(e) => setCode(e.target.value.toLowerCase())} maxLength={20}
                pattern="[a-z][a-z0-9_\-]{1,19}" placeholder={isGroup ? 'mukbang' : 'lighthouse'} />
            </div>
          </label>
        )}
        {isGroup && (
          <label className="block sm:col-span-2">
            <span className="label">한 줄 설명 <span className="font-normal text-muted">(선택)</span></span>
            <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={100}
              placeholder="예: 씹는 소리, 바삭한 소리" />
          </label>
        )}
        {isGroup && (
          <label className="block sm:col-span-2">
            <span className="label">영어 설명 <span className="font-normal text-muted">(영어 화면, 선택)</span></span>
            <input className="input" value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} maxLength={120}
              placeholder="e.g. Chewing and crunchy sounds" data-testid="category-desc-en" />
          </label>
        )}
      </div>
      {isGroup && (
        <div className="mt-6">
          <span className="label">블록 색</span>
          <div className="flex flex-wrap items-center gap-2">
            {COLOR_PRESETS.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} aria-label={c}
                aria-pressed={color.toLowerCase() === c.toLowerCase()}
                className={`h-9 w-9 rounded-lg ${color.toLowerCase() === c.toLowerCase() ? 'outline outline-2 outline-offset-2 outline-ink' : ''}`}
                style={{ background: c }} />
            ))}
            <input type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} aria-label="직접 고르기"
              className="ml-2 h-9 w-12 cursor-pointer rounded-lg bg-transparent" />
          </div>
        </div>
      )}
      <div className="mt-6">
        <span className="label">앱 아이콘 <span className="font-normal text-muted">{icon}</span></span>
        <div className="grid max-h-44 grid-cols-8 gap-1 overflow-y-auto rounded-[10px] bg-plate p-2 sm:grid-cols-12">
          {ICON_CHOICES.map((name) => {
            const Icon = iconOf({ icon: name });
            return (
              <button key={name} type="button" onClick={() => setIcon(name)} title={name} aria-label={name}
                className={`flex h-9 items-center justify-center rounded-lg ${icon === name ? 'bg-lamp-soft text-lamp-text' : 'text-muted hover:text-ink'}`} aria-pressed={icon === name}>
                <Icon size={18} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-6 flex gap-3">
        <button type="submit" className="btn-main btn-sm" disabled={saving || !name.trim()} data-testid="category-save">
          {saving ? '저장 중…' : editing ? '저장' : '추가'}
        </button>
        <button type="button" className="btn-ghost btn-sm" onClick={onCancel}>취소</button>
      </div>
    </form>
  );
}

export default CategoryManager;
