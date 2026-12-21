import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Image, Text, View } from 'react-native';
import {
  AdminButton, AdminCard, AdminChoice, AdminFact, AdminImage, AdminInput,
  AdminNotice, AdminPalette, AdminRow, AdminSectionTitle,
} from '../shared/AdminUi';

type Api = (path: string, method?: string, payload?: unknown) => Promise<any>;
const NAV_ICON_OPTIONS = [
  'Home', 'Target', 'Sparkles', 'Coins', 'ShoppingBag', 'Ticket', 'Backpack',
  'Trophy', 'Users', 'User', 'Link2', 'ChartColumn', 'Layers', 'CalendarDays',
  'Search', 'Shuffle', 'Heart', 'Archive', 'Settings', 'Gift', 'Star', 'Zap',
  'Shield', 'Gamepad2', 'Crown', 'CalendarCheck', 'BarChart3', 'Compass',
  'Globe', 'Wrench',
];

type Props = {
  moduleId: string;
  data: any;
  api: Api;
  chooseImage: (maxLength?: number) => Promise<string | null>;
  onReload: () => Promise<void>;
};

function list(value: any): any[] {
  return Array.isArray(value) ? value : [];
}
function localDateTime(value: any): string {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
    'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}
function isoDate(value: string): string | null {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
function useAdminAction(api: Api, onReload: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const run = async (path: string, payload: any, success: string, reload = true) => {
    if (busy) return;
    setBusy(true);
    try {
      await api(path, 'POST', payload);
      Alert.alert('Zapisano', success);
      if (reload) await onReload();
    } catch (error) {
      Alert.alert('Nie udało się zapisać', error instanceof Error ? error.message : 'Sprawdź dane i spróbuj ponownie.');
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

function AdminSeasons({ data, api, chooseImage, onReload }: Omit<Props, 'moduleId'>) {
  const { busy, run } = useAdminAction(api, onReload);
  const seasons = list(data?.seasons);
  const levels = list(data?.levels);
  const [selectedId, setSelectedId] = useState('');
  const selected = seasons.find((s) => String(s.id) === selectedId) || seasons[0];
  const [form, setForm] = useState({
    name: '', subtitle: '', theme: '', accent: '#8b5cf6', startsAt: '', endsAt: '',
    premiumPrice: '2100', levelCount: '35', bannerUrl: '',
  });
  const [levelNumber, setLevelNumber] = useState('1');
  const [levelTrack, setLevelTrack] = useState('free');
  const [levelXp, setLevelXp] = useState('0');
  const [rewardType, setRewardType] = useState('brawlcoins');
  const [rewardName, setRewardName] = useState('Nagroda BrawlDaily');
  const [rewardAmount, setRewardAmount] = useState('100');
  const [rewardTheme, setRewardTheme] = useState('');
  const [duplicateMonth, setDuplicateMonth] = useState(localDateTime(new Date()).slice(0, 7));
  const [createMonth, setCreateMonth] = useState(localDateTime(new Date()).slice(0, 7));
  const [createName, setCreateName] = useState('Nowy sezon BrawlDaily');
  const [createSubtitle, setCreateSubtitle] = useState('');
  const [createTheme, setCreateTheme] = useState('neon-frontier');
  const [createAccent, setCreateAccent] = useState('#8b5cf6');
  const [createPremiumPrice, setCreatePremiumPrice] = useState('2100');
  const [createLevelCount, setCreateLevelCount] = useState('35');
  const [createNumber, setCreateNumber] = useState('');

  useEffect(() => {
    if (selected && !selectedId) setSelectedId(String(selected.id));
  }, [selected, selectedId]);

  useEffect(() => {
    if (!selected) return;
    setForm({
      name: String(selected.name || ''),
      subtitle: String(selected.subtitle || ''),
      theme: String(selected.theme || ''),
      accent: String(selected.accent || '#8b5cf6'),
      startsAt: localDateTime(selected.starts_at),
      endsAt: localDateTime(selected.ends_at),
      premiumPrice: String(selected.premium_price ?? 2100),
      levelCount: String(selected.level_count ?? 35),
      bannerUrl: String(selected.banner_url || ''),
    });
    setLevelNumber('1');
  }, [selected?.id, selected?.updated_at]);

  const selectedLevels = useMemo(
    () => levels.filter((level) => String(level.season_id) === String(selected?.id)),
    [levels, selected?.id],
  );
  const currentLevel = selectedLevels.find((level) => Number(level.level) === Number(levelNumber));
  useEffect(() => {
    if (!currentLevel) return;
    const reward = levelTrack === 'premium' ? currentLevel.premium_reward : currentLevel.free_reward;
    setLevelXp(String(currentLevel.xp_required ?? 0));
    setRewardType(String(reward?.type || 'brawlcoins'));
    setRewardName(String(reward?.name || 'Nagroda BrawlDaily'));
    setRewardAmount(String(reward?.amount ?? 100));
    setRewardTheme(String(reward?.theme || ''));
  }, [currentLevel?.level, currentLevel?.xp_required, levelTrack, selected?.id]);

  const updateForm = (key: keyof typeof form, value: string) => setForm((v) => ({ ...v, [key]: value }));
  const saveSeason = () => {
    if (!selected) return;
    const start = isoDate(form.startsAt);
    const end = isoDate(form.endsAt);
    const price = Number(form.premiumPrice);
    const count = Number(form.levelCount);
    if (!start || !end || end <= start || !Number.isInteger(price) || price < 500 || price > 10000 ||
        !Number.isInteger(count) || count < 1 || count > 200 || !form.name.trim()) {
      Alert.alert('Nieprawidłowa konfiguracja', 'Sprawdź nazwę, daty, cenę Premium (500–10 000 BC) i liczbę poziomów (1–200).');
      return;
    }
    void run('/api/admin/seasons', {
      action: 'update_season', id: selected.id, name: form.name.trim(), subtitle: form.subtitle.trim(),
      theme: form.theme, accent: form.accent, starts_at: start, ends_at: end,
      premium_price: price, level_count: count, banner_url: form.bannerUrl.trim() || null,
    }, 'Zapisano ustawienia sezonu.');
  };

  const updateLevel = () => {
    if (!selected) return;
    const level = Number(levelNumber);
    const xp = Number(levelXp);
    const amount = Number(rewardAmount);
    if (!Number.isInteger(level) || !Number.isInteger(xp) || xp < 0 || xp > 200000 ||
        !rewardName.trim() || !rewardType.trim() ||
        (rewardType === 'brawlcoins' && (!Number.isInteger(amount) || amount < 0))) {
      Alert.alert('Nieprawidłowa nagroda', 'Podaj poprawny poziom, XP, typ i nazwę nagrody.');
      return;
    }
    const reward: Record<string, unknown> = { type: rewardType.trim(), name: rewardName.trim() };
    if (rewardType === 'brawlcoins') reward.amount = amount;
    if (rewardTheme.trim()) reward.theme = rewardTheme.trim();
    void run('/api/admin/seasons', {
      action: 'update_level', id: selected.id, level, track: levelTrack, xp_required: xp, reward,
    }, 'Zapisano nagrodę poziomu.');
  };

  const togglePublish = () => {
    if (!selected) return;
    const next = !selected.published;
    Alert.alert(next ? 'Opublikować sezon?' : 'Wycofać sezon?', next
      ? 'Serwer sprawdzi komplet poziomów, nagród i dat. Dopiero wtedy sezon stanie się widoczny dla graczy.'
      : 'Sezon przestanie być dostępny dla graczy. Istniejące postępy i odbiory pozostaną.',
      [
        { text: 'Anuluj', style: 'cancel' },
        { text: next ? 'Opublikuj' : 'Wycofaj', onPress: () => void run('/api/admin/seasons', {
          action: 'publish', id: selected.id, published: next,
        }, next ? 'Opublikowano sezon.' : 'Wycofano sezon.') },
      ],
    );
  };

  const togglePause = () => {
    if (!selected) return;
    const next = !selected.paused;
    void run('/api/admin/seasons', { action: 'pause', id: selected.id, paused: next }, next ? 'Wstrzymano sezon.' : 'Wznowiono sezon.');
  };

  const duplicateSeason = () => {
    if (!selected || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(duplicateMonth)) {
      Alert.alert('Nieprawidłowy miesiąc', 'Użyj formatu RRRR-MM.');
      return;
    }
    void run('/api/admin/seasons', { action: 'duplicate', id: selected.id, month: duplicateMonth }, 'Utworzono kopię sezonu jako szkic.');
  };

  const createSeason = () => {
    const start = isoDate(createMonth + '-01T00:00');
    const year = Number(createMonth.slice(0, 4));
    const month = Number(createMonth.slice(5, 7));
    const endDate = new Date(year, month, 1);
    const end = isoDate(localDateTime(endDate));
    const price = Number(createPremiumPrice);
    const count = Number(createLevelCount);
    const seasonNumber = createNumber.trim() ? Number(createNumber) : null;
    if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(createMonth) || !start || !end ||
        !createName.trim() || !/^#[0-9a-fA-F]{6}$/.test(createAccent)) {
      Alert.alert('Nieprawidłowy szkic', 'Sprawdź miesiąc, nazwę i kolor akcentu.');
      return;
    }
    if (!Number.isInteger(price) || price < 500 || price > 10000 ||
        !Number.isInteger(count) || count < 1 || count > 200 ||
        (seasonNumber !== null && (!Number.isInteger(seasonNumber) || seasonNumber < 1 || seasonNumber > 9999))) {
      Alert.alert('Nieprawidłowa konfiguracja', 'Cena Premium musi wynosić 500–10 000 BC, liczba poziomów 1–200, a numer sezonu 1–9999.');
      return;
    }
    const payload: Record<string, unknown> = {
      action: 'create', month: createMonth, name: createName.trim(), subtitle: createSubtitle.trim(),
      theme: createTheme, accent: createAccent, starts_at: start, ends_at: end,
      premium_price: price, level_count: count,
    };
    if (seasonNumber !== null) payload.season_number = seasonNumber;
    void run('/api/admin/seasons', payload, 'Utworzono nowy sezon jako nieopublikowany szkic.');
  };

  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <AdminSectionTitle title="Sezony BrawlDaily" subtitle={String(seasons.length) + ' zapisanych sezonów · stan i ekonomia pobrane z serwera.'} />
        {seasons.length ? <AdminChoice label="Wybrany sezon" value={String(selected?.id || '')} options={seasons.map((s) => ({ value: String(s.id), label: String(s.name || s.id) }))} onChange={setSelectedId} /> : <AdminNotice tone="warning">API nie zwróciło żadnych sezonów.</AdminNotice>}
        {selected ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <AdminFact label="POZIOMY" value={String(selected.level_count || 0)} />
            <AdminFact label="CENA PREMIUM" value={Number(selected.premium_price || 0).toLocaleString('pl-PL') + ' BC'} />
            <AdminFact label="STATUS" value={selected.published ? (selected.paused ? 'Wstrzymany' : 'Opublikowany') : 'Szkic'} accent />
          </View>
        ) : null}
      </AdminCard>

      {selected ? (
        <AdminCard>
          <AdminSectionTitle title="Ustawienia wybranego sezonu" subtitle="Zmiany zapisują się w istniejących tabelach sezonów." />
          <AdminInput label="Nazwa" value={form.name} onChangeText={(v) => updateForm('name', v)} />
          <AdminInput label="Podtytuł" value={form.subtitle} onChangeText={(v) => updateForm('subtitle', v)} />
          <AdminInput label="Motyw / theme" value={form.theme} onChangeText={(v) => updateForm('theme', v)} autoCapitalize="none" />
          <AdminInput label="Kolor akcentu HEX" value={form.accent} onChangeText={(v) => updateForm('accent', v)} autoCapitalize="none" />
          <AdminInput label="Banner URL lub grafika" value={form.bannerUrl} onChangeText={(v) => updateForm('bannerUrl', v)} autoCapitalize="none" />
          {form.bannerUrl ? <AdminImage uri={form.bannerUrl} /> : <AdminNotice>Sezon używa domyślnego banera.</AdminNotice>}
          <AdminButton title="Wybierz baner z telefonu" kind="secondary" onPress={async () => {
            const image = await chooseImage();
            if (image) updateForm('bannerUrl', image);
          }} />
          <AdminButton title="Usuń własny baner" kind="secondary" onPress={() => updateForm('bannerUrl', '')} disabled={!form.bannerUrl} />
          <AdminInput label="Początek · YYYY-MM-DDTHH:mm" value={form.startsAt} onChangeText={(v) => updateForm('startsAt', v)} />
          <AdminInput label="Koniec · YYYY-MM-DDTHH:mm" value={form.endsAt} onChangeText={(v) => updateForm('endsAt', v)} />
          <AdminInput label="Cena Premium (500–10 000 BC)" value={form.premiumPrice} onChangeText={(v) => updateForm('premiumPrice', v)} keyboardType="numeric" />
          <AdminInput label="Liczba poziomów (1–200)" value={form.levelCount} onChangeText={(v) => updateForm('levelCount', v)} keyboardType="numeric" />
          <AdminButton title="Zapisz ustawienia sezonu" onPress={saveSeason} disabled={busy} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><AdminButton title={selected.paused ? 'Wznów sezon' : 'Wstrzymaj sezon'} kind="secondary" onPress={togglePause} disabled={busy} /></View>
            <View style={{ flex: 1 }}><AdminButton title={selected.published ? 'Wycofaj' : 'Opublikuj'} kind={selected.published ? 'danger' : 'success'} onPress={togglePublish} disabled={busy} /></View>
          </View>
        </AdminCard>
      ) : null}

      {selected ? (
        <AdminCard>
          <AdminSectionTitle title="Poziomy i nagrody" subtitle={String(selectedLevels.length) + ' rekordów poziomów dla wybranego sezonu.'} />
          <AdminChoice label="Poziom" value={levelNumber} options={selectedLevels.map((l) => ({ value: String(l.level), label: 'Poziom ' + String(l.level) }))} onChange={setLevelNumber} />
          <AdminChoice label="Ścieżka nagrody" value={levelTrack} options={[{ value: 'free', label: 'Darmowa' }, { value: 'premium', label: 'Premium' }]} onChange={setLevelTrack} />
          <AdminInput label="Wymagane XP" value={levelXp} onChangeText={setLevelXp} keyboardType="numeric" />
          <AdminInput label="Typ nagrody" value={rewardType} onChangeText={setRewardType} autoCapitalize="none" />
          <AdminInput label="Nazwa nagrody" value={rewardName} onChangeText={setRewardName} />
          {rewardType === 'brawlcoins' ? <AdminInput label="Ilość BrawlCoins" value={rewardAmount} onChangeText={setRewardAmount} keyboardType="numeric" /> : null}
          <AdminInput label="Motyw / dodatkowe oznaczenie (opcjonalnie)" value={rewardTheme} onChangeText={setRewardTheme} />
          <AdminButton title="Zapisz nagrodę poziomu" onPress={updateLevel} disabled={busy || !currentLevel} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><AdminButton title="Przenieś poziom wyżej" kind="secondary" onPress={() => void run('/api/admin/seasons', { action: 'swap_level_rewards', id: selected.id, level: Number(levelNumber), direction: 'up' }, 'Zamieniono nagrody z poprzednim poziomem.')} disabled={busy || Number(levelNumber) <= 1} /></View>
            <View style={{ flex: 1 }}><AdminButton title="Przenieś niżej" kind="secondary" onPress={() => void run('/api/admin/seasons', { action: 'swap_level_rewards', id: selected.id, level: Number(levelNumber), direction: 'down' }, 'Zamieniono nagrody z następnym poziomem.')} disabled={busy || Number(levelNumber) >= Number(selected.level_count)} /></View>
          </View>
          <AdminNotice tone="warning">Serwer blokuje zmianę kolejności lub redukcję poziomów, jeśli nagroda została już odebrana. Taka odpowiedź 409 jest celowa — chroni historię graczy.</AdminNotice>
        </AdminCard>
      ) : null}

      {selected ? (
        <AdminCard>
          <AdminSectionTitle title="Powiel sezon" subtitle="Kopia otrzyma nowy identyfikator i status szkicu. Odbiory oraz historia źródłowego sezonu nie są kopiowane." />
          <AdminInput label="Miesiąc nowego sezonu · RRRR-MM" value={duplicateMonth} onChangeText={setDuplicateMonth} autoCapitalize="none" />
          <AdminButton title="Utwórz kopię sezonu" kind="secondary" onPress={duplicateSeason} disabled={busy} />
        </AdminCard>
      ) : null}

      <AdminCard>
        <AdminSectionTitle title="Utwórz nowy sezon" subtitle="Tworzy nieopublikowany sezon z domyślnymi poziomami i nagrodami po stronie serwera." />
        <AdminInput label="Miesiąc · RRRR-MM" value={createMonth} onChangeText={setCreateMonth} autoCapitalize="none" />
        <AdminInput label="Nazwa" value={createName} onChangeText={setCreateName} />
        <AdminInput label="Podtytuł" value={createSubtitle} onChangeText={setCreateSubtitle} />
        <AdminInput label="Motyw / theme" value={createTheme} onChangeText={setCreateTheme} autoCapitalize="none" />
        <AdminInput label="Kolor akcentu HEX" value={createAccent} onChangeText={setCreateAccent} autoCapitalize="none" />
        <AdminInput label="Cena Premium · 500–10 000 BC" value={createPremiumPrice} onChangeText={setCreatePremiumPrice} keyboardType="numeric" />
        <AdminInput label="Liczba poziomów · 1–200" value={createLevelCount} onChangeText={setCreateLevelCount} keyboardType="numeric" />
        <AdminInput label="Numer sezonu · 1–9999 (opcjonalnie)" value={createNumber} onChangeText={setCreateNumber} keyboardType="numeric" />
        <AdminButton title="Utwórz szkic sezonu" onPress={createSeason} disabled={busy} />
      </AdminCard>
    </View>
  );
}

function AdminSeasonContent({ data, api, chooseImage, onReload }: Omit<Props, 'moduleId'>) {
  const { busy, run } = useAdminAction(api, onReload);
  const seasons = list(data?.seasons);
  const tasks = list(data?.tasks);
  const cosmetics = list(data?.cosmetics);
  const assets = list(data?.assets);
  const sources = list(data?.sources).map(String);
  const categories = list(data?.categories).map(String);
  const cosmeticCategories = list(data?.cosmeticCategories).map(String);
  const rarities = list(data?.rarities).map(String);
  const [seasonId, setSeasonId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [taskCategory, setTaskCategory] = useState('daily');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskSource, setTaskSource] = useState('mission_claims');
  const [taskDifficulty, setTaskDifficulty] = useState('normal');
  const [taskXp, setTaskXp] = useState('10');
  const [taskTarget, setTaskTarget] = useState('1');
  const [taskStarts, setTaskStarts] = useState(localDateTime(new Date()));
  const [taskEnds, setTaskEnds] = useState(localDateTime(new Date(Date.now() + 7 * 86400000)));
  const [taskImage, setTaskImage] = useState('');
  const [taskActive, setTaskActive] = useState(true);
  const [cosmeticId, setCosmeticId] = useState('');
  const [cosmeticName, setCosmeticName] = useState('');
  const [cosmeticDescription, setCosmeticDescription] = useState('');
  const [cosmeticCategory, setCosmeticCategory] = useState('badge');
  const [cosmeticRarity, setCosmeticRarity] = useState('rare');
  const [cosmeticImage, setCosmeticImage] = useState('');
  const [cosmeticActive, setCosmeticActive] = useState(true);
  const [cosmeticVisible, setCosmeticVisible] = useState(true);
  const [cosmeticEquippable, setCosmeticEquippable] = useState(true);
  const [assetName, setAssetName] = useState('');
  const [grantUsername, setGrantUsername] = useState('');
  const [grantKind, setGrantKind] = useState('brawlcoins');
  const [grantAmount, setGrantAmount] = useState('100');
  const [grantCosmeticId, setGrantCosmeticId] = useState('');
  const [assetPreview, setAssetPreview] = useState('');

  useEffect(() => {
    if (!seasonId && seasons[0]) setSeasonId(String(seasons[0].id));
  }, [seasons, seasonId]);

  const editTask = (task: any) => {
    setTaskId(String(task.id || ''));
    setSeasonId(String(task.season_id || seasonId));
    setTaskCategory(String(task.category || 'daily'));
    setTaskTitle(String(task.title || ''));
    setTaskDescription(String(task.description || ''));
    setTaskSource(String(task.source_type || 'mission_claims'));
    setTaskDifficulty(String(task.difficulty || 'normal'));
    setTaskXp(String(task.xp_reward ?? 10));
    setTaskTarget(String(task.target_count ?? 1));
    setTaskStarts(localDateTime(task.starts_at));
    setTaskEnds(localDateTime(task.ends_at));
    setTaskImage(String(task.image_url || ''));
    setTaskActive(task.active !== false);
  };
  const resetTask = () => {
    setTaskId(''); setTaskTitle(''); setTaskDescription(''); setTaskCategory('daily');
    setTaskSource(sources[0] || 'mission_claims'); setTaskDifficulty('normal'); setTaskXp('10');
    setTaskTarget('1'); setTaskStarts(localDateTime(new Date())); setTaskEnds(localDateTime(new Date(Date.now() + 7 * 86400000)));
    setTaskImage(''); setTaskActive(true);
  };
  const saveTask = () => {
    const starts = taskStarts;
    const ends = taskEnds;
    const xp = Number(taskXp), target = Number(taskTarget);
    if (!seasonId || !taskTitle.trim() || !categories.includes(taskCategory) || !sources.includes(taskSource) ||
        !['easy', 'normal', 'hard', 'expert'].includes(taskDifficulty) ||
        !Number.isInteger(xp) || xp < 1 || !Number.isInteger(target) || target < 1 ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(starts) ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(ends) || ends <= starts) {
      Alert.alert('Nieprawidłowe zadanie', 'Sprawdź sezon, kategorię, źródło, trudność, XP, cel i zakres dat.');
      return;
    }
    void run('/api/admin/seasons/features', {
      action: 'save_task', id: taskId || undefined, seasonId, category: taskCategory,
      title: taskTitle.trim(), description: taskDescription.trim(), sourceType: taskSource,
      difficulty: taskDifficulty, xpReward: xp, targetCount: target, startsAt: starts,
      endsAt: ends, imageUrl: taskImage.trim() || null, active: taskActive,
    }, 'Zapisano zadanie sezonowe.');
  };
  const editCosmetic = (item: any) => {
    setCosmeticId(String(item.id || ''));
    setSeasonId(String(item.season_id || seasonId));
    setCosmeticName(String(item.name || ''));
    setCosmeticDescription(String(item.description || ''));
    setCosmeticCategory(String(item.category || 'badge'));
    setCosmeticRarity(String(item.rarity || 'rare'));
    setCosmeticImage(String(item.image_url || ''));
    setCosmeticActive(item.active !== false);
    setCosmeticVisible(item.visible !== false);
    setCosmeticEquippable(item.equippable !== false);
  };
  const resetCosmetic = () => {
    setCosmeticId(''); setCosmeticName(''); setCosmeticDescription(''); setCosmeticCategory(cosmeticCategories[0] || 'badge');
    setCosmeticRarity(rarities[0] || 'rare'); setCosmeticImage(''); setCosmeticActive(true);
    setCosmeticVisible(true); setCosmeticEquippable(true);
  };
  const saveCosmetic = () => {
    if (!cosmeticName.trim() || !cosmeticCategory || !cosmeticRarity) {
      Alert.alert('Nieprawidłowy kosmetyk', 'Podaj nazwę, kategorię i rzadkość.');
      return;
    }
    void run('/api/admin/seasons/features', {
      action: 'save_cosmetic', id: cosmeticId || undefined, seasonId: seasonId || null,
      name: cosmeticName.trim(), description: cosmeticDescription.trim(), category: cosmeticCategory,
      rarity: cosmeticRarity, imageUrl: cosmeticImage.trim() || null,
      active: cosmeticActive, visible: cosmeticVisible, equippable: cosmeticEquippable,
    }, 'Zapisano kosmetyk sezonowy.');
  };
  const uploadAsset = async () => {
    if (!assetName.trim()) return Alert.alert('Brak nazwy', 'Podaj nazwę grafiki.');
    const image = await chooseImage(1_000_000);
    if (!image) return;
    setAssetPreview(image);
    void run('/api/admin/seasons/features', { action: 'save_asset', name: assetName.trim(), imageUrl: image }, 'Zapisano grafikę sezonową.');
  };
  const grant = () => {
    if (!grantUsername.trim()) return Alert.alert('Brak użytkownika', 'Wpisz nazwę użytkownika BrawlDaily.');
    const amount = Number(grantAmount);
    if (grantKind !== 'cosmetic' && (!Number.isInteger(amount) || amount < 1 || amount > 100000)) {
      return Alert.alert('Nieprawidłowa ilość', 'Podaj liczbę całkowitą od 1 do 100 000.');
    }
    if (grantKind === 'cosmetic' && !grantCosmeticId) return Alert.alert('Wybierz kosmetyk', 'Wybierz kosmetyk do przyznania.');
    void run('/api/admin/seasons/features', {
      action: 'grant_user', username: grantUsername.trim(), kind: grantKind,
      ...(grantKind === 'cosmetic' ? { cosmeticId: grantCosmeticId, seasonId } : { amount, seasonId }),
    }, 'Przyznano nagrodę użytkownikowi.');
  };

  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <AdminSectionTitle title="Zadania i kosmetyki sezonowe" subtitle="Zarządzanie treścią sezonów przez istniejące API administratora." />
        <AdminChoice label="Sezon docelowy" value={seasonId} options={seasons.map((s) => ({ value: String(s.id), label: String(s.name || s.id) }))} onChange={setSeasonId} />
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title={taskId ? 'Edytuj zadanie' : 'Dodaj zadanie sezonowe'} subtitle={taskId ? 'ID: ' + taskId : 'Walidacja kategorii, XP, źródła i dat jest wykonywana również po stronie serwera.'} />
        <AdminInput label="Tytuł" value={taskTitle} onChangeText={setTaskTitle} />
        <AdminInput label="Opis" value={taskDescription} onChangeText={setTaskDescription} multiline />
        <AdminChoice label="Kategoria" value={taskCategory} options={categories} onChange={setTaskCategory} />
        <AdminChoice label="Źródło postępu" value={taskSource} options={sources} onChange={setTaskSource} />
        <AdminChoice label="Trudność" value={taskDifficulty} options={['easy', 'normal', 'hard', 'expert']} onChange={setTaskDifficulty} />
        <AdminInput label="Nagroda XP" value={taskXp} onChangeText={setTaskXp} keyboardType="numeric" />
        <AdminInput label="Wymagana liczba działań" value={taskTarget} onChangeText={setTaskTarget} keyboardType="numeric" />
        <AdminInput label="Początek · YYYY-MM-DDTHH:mm" value={taskStarts} onChangeText={setTaskStarts} />
        <AdminInput label="Koniec · YYYY-MM-DDTHH:mm" value={taskEnds} onChangeText={setTaskEnds} />
        <AdminInput label="Adres grafiki HTTPS lub data URI" value={taskImage} onChangeText={setTaskImage} autoCapitalize="none" />
        <AdminButton title="Wybierz grafikę zadania" kind="secondary" onPress={async () => {
          const image = await chooseImage();
          if (image) setTaskImage(image);
        }} disabled={busy} />
        {taskImage ? <AdminImage uri={taskImage} /> : null}
        <AdminButton title={taskActive ? 'Zadanie aktywne' : 'Zadanie nieaktywne'} kind={taskActive ? 'success' : 'secondary'} onPress={() => setTaskActive((v) => !v)} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><AdminButton title={taskId ? 'Zapisz zadanie' : 'Dodaj zadanie'} onPress={saveTask} disabled={busy} /></View>
          <View style={{ flex: 1 }}><AdminButton title="Wyczyść formularz" kind="secondary" onPress={resetTask} disabled={busy} /></View>
        </View>
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title="Zapisane zadania" subtitle={String(tasks.length) + ' zadań'} />
        {tasks.map((task, index) => (
          <AdminRow key={String(task.id || index)}
            title={String(task.title || task.id)}
            detail={String(task.category || '') + ' · +' + String(task.xp_reward || 0) + ' XP · ' + (task.active ? 'Aktywne' : 'Wyłączone')}
            action={<View style={{ gap: 6 }}><AdminButton title="Edytuj" kind="secondary" onPress={() => editTask(task)} /><AdminButton title="Wyłącz" kind="danger" onPress={() => Alert.alert('Wyłączyć zadanie?', 'Zadanie pozostanie w bazie, ale nie będzie aktywne.', [{ text: 'Anuluj', style: 'cancel' }, { text: 'Wyłącz', style: 'destructive', onPress: () => void run('/api/admin/seasons/features', { action: 'delete_task', id: task.id }, 'Wyłączono zadanie.') }])} disabled={busy || task.active === false} /></View>} />
        ))}
        {tasks.length === 0 ? <AdminNotice>Brak zdefiniowanych zadań.</AdminNotice> : null}
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title={cosmeticId ? 'Edytuj kosmetyk' : 'Dodaj kosmetyk sezonowy'} subtitle="Kategorie i rzadkości są pobierane z serwera." />
        <AdminInput label="Nazwa" value={cosmeticName} onChangeText={setCosmeticName} />
        <AdminInput label="Opis" value={cosmeticDescription} onChangeText={setCosmeticDescription} multiline />
        <AdminChoice label="Kategoria kosmetyku" value={cosmeticCategory} options={cosmeticCategories} onChange={setCosmeticCategory} />
        <AdminChoice label="Rzadkość" value={cosmeticRarity} options={rarities} onChange={setCosmeticRarity} />
        <AdminInput label="Adres grafiki HTTPS lub data URI" value={cosmeticImage} onChangeText={setCosmeticImage} autoCapitalize="none" />
        <AdminButton title="Wybierz grafikę kosmetyku" kind="secondary" onPress={async () => {
          const image = await chooseImage();
          if (image) setCosmeticImage(image);
        }} disabled={busy} />
        {cosmeticImage ? <AdminImage uri={cosmeticImage} /> : null}
        <AdminButton title={cosmeticActive ? 'Aktywny' : 'Nieaktywny'} kind={cosmeticActive ? 'success' : 'secondary'} onPress={() => setCosmeticActive((v) => !v)} />
        <AdminButton title={cosmeticVisible ? 'Widoczny dla graczy' : 'Ukryty'} kind={cosmeticVisible ? 'success' : 'secondary'} onPress={() => setCosmeticVisible((v) => !v)} />
        <AdminButton title={cosmeticEquippable ? 'Można założyć' : 'Tylko podgląd'} kind={cosmeticEquippable ? 'success' : 'secondary'} onPress={() => setCosmeticEquippable((v) => !v)} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><AdminButton title={cosmeticId ? 'Zapisz kosmetyk' : 'Dodaj kosmetyk'} onPress={saveCosmetic} disabled={busy} /></View>
          <View style={{ flex: 1 }}><AdminButton title="Wyczyść" kind="secondary" onPress={resetCosmetic} disabled={busy} /></View>
        </View>
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title="Kosmetyki w katalogu" subtitle={String(cosmetics.length) + ' pozycji'} />
        {cosmetics.map((item, index) => (
          <AdminRow key={String(item.id || index)} title={String(item.name || item.id)}
            detail={String(item.category || '') + ' · ' + String(item.rarity || '') + ' · ' + (item.active ? 'Aktywny' : 'Wyłączony')}
            action={<AdminButton title="Edytuj" kind="secondary" onPress={() => editCosmetic(item)} />} />
        ))}
        {cosmetics.length === 0 ? <AdminNotice>Brak zapisanych kosmetyków.</AdminNotice> : null}
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title="Grafiki sezonowe WebP" subtitle={String(assets.length) + ' zapisanych grafik'} />
        <AdminInput label="Nazwa grafiki" value={assetName} onChangeText={setAssetName} />
        {assetPreview ? <Image source={{ uri: assetPreview }} style={{ height: 110, width: '100%', borderRadius: 10 }} resizeMode="contain" /> : null}
        <AdminButton title="Wybierz i zapisz WebP" kind="secondary" onPress={() => void uploadAsset()} disabled={busy} />
        {assets.map((asset, index) => (
          <AdminRow key={String(asset.id || index)} title={String(asset.name || asset.id)} detail={String(asset.created_at || '')}
            action={<AdminButton title="Usuń" kind="danger" onPress={() => Alert.alert('Usunąć grafikę?', String(asset.name || asset.id), [{ text: 'Anuluj', style: 'cancel' }, { text: 'Usuń', style: 'destructive', onPress: () => void run('/api/admin/seasons/features', { action: 'delete_asset', id: asset.id }, 'Usunięto grafikę.') }])} />} />
        ))}
        <AdminNotice tone="warning">Ten endpoint przyjmuje wyłącznie data:image/webp. Pozostałe formaty są odrzucane, aby nie zapisać niezgodnego pliku.</AdminNotice>
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title="Ręczne przyznanie nagrody" subtitle="Serwer weryfikuje użytkownika, aktywny sezon i rodzaj nagrody." />
        <AdminInput label="Nazwa użytkownika" value={grantUsername} onChangeText={setGrantUsername} autoCapitalize="none" />
        <AdminChoice label="Typ" value={grantKind} options={[{ value: 'brawlcoins', label: 'BrawlCoins' }, { value: 'season_xp', label: 'XP sezonu' }, { value: 'cosmetic', label: 'Kosmetyk' }]} onChange={setGrantKind} />
        {grantKind === 'cosmetic' ? (
          <AdminChoice label="Kosmetyk" value={grantCosmeticId} options={cosmetics.map((c) => ({ value: String(c.id), label: String(c.name || c.id) }))} onChange={setGrantCosmeticId} />
        ) : <AdminInput label="Ilość" value={grantAmount} onChangeText={setGrantAmount} keyboardType="numeric" />}
        <AdminButton title="Przyznaj nagrodę użytkownikowi" onPress={grant} disabled={busy} />
      </AdminCard>
    </View>
  );
}

function AdminNavigation({ data, api, chooseImage, onReload }: Omit<Props, 'moduleId'>) {
  const { busy, run } = useAdminAction(api, onReload);
  const items = list(data?.items);
  const [href, setHref] = useState('');
  const [pl, setPl] = useState('');
  const [en, setEn] = useState('');
  const [icon, setIcon] = useState('');
  const [visible, setVisible] = useState(true);
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageChanged, setImageChanged] = useState(false);

  const selected = items.find((item) => String(item.href) === href) || items[0];
  useEffect(() => {
    if (!selected) return;
    setHref(String(selected.href || ''));
    setPl(String(selected.pl || ''));
    setEn(String(selected.en || ''));
    setIcon(String(selected.icon || ''));
    setVisible(selected.visible !== false);
    setImageData(selected.imageDataUrl || null);
    setImageChanged(false);
  }, [selected?.href, selected?.pl, selected?.en, selected?.icon, selected?.visible, selected?.imageDataUrl]);

  const save = () => {
    if (!href || !pl.trim() || !en.trim() || !icon.trim()) return Alert.alert('Uzupełnij dane', 'Etykiety PL/EN oraz ikona są wymagane.');
    const payload: Record<string, unknown> = { href, pl: pl.trim(), en: en.trim(), icon: icon.trim(), visible };
    if (imageChanged) payload.dataUrl = imageData;
    void run('/api/admin/nav-config', payload, 'Zapisano konfigurację nawigacji.');
  };

  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <AdminSectionTitle title="Edytor nawigacji" subtitle="Zmiany są współdzielone przez klienta web i aplikację mobilną." />
        <AdminChoice label="Pozycja menu" value={href} options={items.map((item) => ({ value: String(item.href), label: String(item.pl || item.href) }))} onChange={setHref} />
        {selected ? <AdminNotice>Adres: {String(selected.href)} · ustawienia zapisują się dla istniejącej pozycji.</AdminNotice> : null}
        <AdminInput label="Etykieta PL" value={pl} onChangeText={setPl} />
        <AdminInput label="Label EN" value={en} onChangeText={setEn} />
        <AdminChoice label="Ikona" value={icon} options={NAV_ICON_OPTIONS} onChange={setIcon} />
        <AdminButton title={visible ? 'Pozycja widoczna' : 'Pozycja ukryta'} kind={visible ? 'success' : 'secondary'} onPress={() => setVisible((v) => !v)} />
        {imageData ? <AdminImage uri={imageData} /> : null}
        <AdminButton title="Wybierz grafikę pozycji" kind="secondary" onPress={async () => {
          const image = await chooseImage();
          if (image) { setImageData(image); setImageChanged(true); }
        }} />
        <AdminButton title={imageData ? 'Usuń własną grafikę' : 'Nie używaj własnej grafiki'} kind="secondary" onPress={() => { setImageData(null); setImageChanged(true); }} />
        <AdminButton title="Zapisz pozycję nawigacji" onPress={save} disabled={busy || !selected} />
      </AdminCard>
    </View>
  );
}

function AdminRewardAssets({ data, api, chooseImage, onReload }: Props) {
  const { busy, run } = useAdminAction(api, onReload);
  const items = list(data?.items);
  const [itemId, setItemId] = useState('');
  const [emoji, setEmoji] = useState('🎁');
  const [label, setLabel] = useState('');
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageChanged, setImageChanged] = useState(false);
  const existing = items.find((item) => String(item.item_id) === itemId);
  useEffect(() => {
    if (!existing) return;
    setEmoji(String(existing.emoji || '🎁'));
    setLabel(String(existing.display_name || ''));
    setImageData(existing.image_data_url || null);
    setImageChanged(false);
  }, [existing?.item_id, existing?.emoji, existing?.display_name, existing?.image_data_url]);

  const save = () => {
    if (!/^[a-z0-9_-]{1,100}$/.test(itemId) || !emoji.trim() || emoji.length > 16) {
      Alert.alert('Nieprawidłowe dane', 'ID musi zawierać małe litery, cyfry, _ lub -; emoji ma maksymalnie 16 znaków.');
      return;
    }
    if (!existing && !imageData) return Alert.alert('Dodaj grafikę', 'Nowy wpis wymaga grafiki.');
    const payload: Record<string, unknown> = { itemId, emoji: emoji.trim(), label: label.trim() };
    if (imageChanged) payload.dataUrl = imageData;
    void run('/api/admin/reward-assets', payload, 'Zapisano grafikę i etykietę nagrody.');
  };

  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <AdminSectionTitle title="Grafiki nagród" subtitle={String(items.length) + ' zapisanych grafik · obrazy są trzymane w istniejącym magazynie danych.'} />
        <AdminChoice label="Istniejąca nagroda" value={itemId} options={[{ value: '', label: 'Nowa grafika' }, ...items.map((item) => ({ value: String(item.item_id), label: String(item.display_name || item.item_id) }))]} onChange={(v) => {
          setItemId(v);
          const item = items.find((x) => String(x.item_id) === v);
          if (!item) { setEmoji('🎁'); setLabel(''); setImageData(null); setImageChanged(false); }
        }} />
        <AdminInput label="ID nagrody" value={itemId} onChangeText={setItemId} editable={!existing} autoCapitalize="none" />
        <AdminInput label="Emoji" value={emoji} onChangeText={setEmoji} />
        <AdminInput label="Etykieta wyświetlana" value={label} onChangeText={setLabel} />
        {imageData ? <AdminImage uri={imageData} /> : <AdminNotice>Brak własnej grafiki. System może użyć domyślnej ikony.</AdminNotice>}
        <AdminButton title="Wybierz grafikę z telefonu" kind="secondary" onPress={async () => {
          const image = await chooseImage();
          if (image) { setImageData(image); setImageChanged(true); }
        }} />
        <AdminButton title="Wyczyść własną grafikę" kind="secondary" onPress={() => { setImageData(null); setImageChanged(true); }} disabled={!imageData} />
        <AdminButton title="Zapisz grafikę nagrody" onPress={save} disabled={busy} />
      </AdminCard>
      <AdminCard>
        <AdminSectionTitle title="Zapisane pozycje" subtitle="Wybierz wpis powyżej, aby go edytować." />
        {items.map((item, index) => <AdminRow key={String(item.item_id || index)} title={String(item.display_name || item.item_id)} detail={String(item.item_id) + ' · ' + String(item.emoji || '🎁')} />)}
      </AdminCard>
    </View>
  );
}

function AdminSiteAssets({ data, api, chooseImage, onReload }: Props) {
  const { busy, run } = useAdminAction(api, onReload);
  const assets = data?.assets || {};
  const definitions = [
    { key: 'logo', label: 'Logo BrawlDaily', detail: 'Wspólny znak aplikacji i serwisu.' },
    { key: 'brawlcoins', label: 'Grafika BrawlCoins', detail: 'Ikona waluty używana przy saldzie i cenach.' },
    { key: 'xp', label: 'Grafika XP', detail: 'Ikona doświadczenia i postępu.' },
    { key: 'hero_stars', label: 'Gwiazdy tła ekranu startowego', detail: 'Grafika dekoracyjna sekcji startowej.' },
  ];
  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <AdminSectionTitle title="Grafiki aplikacji" subtitle="Wspólne zasoby wykorzystywane przez BrawlDaily." />
        {definitions.map((asset) => {
          const value = typeof assets[asset.key] === 'string' ? assets[asset.key] : null;
          return (
            <View key={asset.key} style={{ gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: AdminPalette.line }}>
              <AdminSectionTitle title={asset.label} subtitle={asset.detail} />
              {value ? <AdminImage uri={value} /> : <AdminNotice>Używana jest domyślna grafika.</AdminNotice>}
              <AdminButton title="Wybierz grafikę z telefonu" kind="secondary" onPress={async () => {
                const image = await chooseImage();
                if (image) await run('/api/admin/site-assets', { key: asset.key, dataUrl: image }, 'Zapisano grafikę: ' + asset.label + '.');
              }} disabled={busy} />
              <AdminButton title="Przywróć domyślną grafikę" kind="danger" onPress={() => Alert.alert('Przywrócić domyślną grafikę?', asset.label, [
                { text: 'Anuluj', style: 'cancel' },
                { text: 'Przywróć', onPress: () => void run('/api/admin/site-assets', { key: asset.key, dataUrl: null }, 'Przywrócono domyślną grafikę.') },
              ])} disabled={busy || !value} />
            </View>
          );
        })}
      </AdminCard>
    </View>
  );
}

function AdminBrawlers({ data, api, chooseImage, onReload }: Props) {
  const { busy, run } = useAdminAction(api, onReload);
  const [currentData, setCurrentData] = useState(data);
  const [brawlerId, setBrawlerId] = useState('');
  const brawlers = list(currentData?.brawlers);
  const items = list(currentData?.items);
  const [assetKey, setAssetKey] = useState('');
  const [emoji, setEmoji] = useState('🥊');
  const [label, setLabel] = useState('');
  const [imageData, setImageData] = useState<string | null>(null);

  useEffect(() => { setCurrentData(data); }, [data]);
  useEffect(() => { if (!brawlerId && brawlers[0]) setBrawlerId(String(brawlers[0].id)); }, [brawlers, brawlerId]);

  const loadBrawler = async (id: string) => {
    setBrawlerId(id);
    try {
      const result = await api('/api/admin/brawlers?brawlerId=' + encodeURIComponent(id));
      setCurrentData(result);
      setAssetKey('');
      setImageData(null);
    } catch (error) {
      Alert.alert('Nie udało się pobrać Brawlera', error instanceof Error ? error.message : 'Spróbuj ponownie.');
    }
  };

  const editAsset = (item: any) => {
    setAssetKey(String(item.key || ''));
    setEmoji(String(item.emoji || '🥊'));
    setLabel(String(item.label || ''));
    setImageData(item.imageDataUrl || null);
  };
  const saveAsset = async () => {
    if (!assetKey) return Alert.alert('Wybierz element', 'Wybierz Brawlera, gadżet, gear, star power lub hiperdoładowanie.');
    await run('/api/admin/brawlers', {
      assetKey, emoji: emoji.trim() || '🥊', label: label.trim() || undefined, imageDataUrl: imageData,
    }, 'Zapisano grafikę Brawlera.', false);
    try {
      const refreshed = await api('/api/admin/brawlers?brawlerId=' + encodeURIComponent(brawlerId));
      setCurrentData(refreshed);
      setAssetKey('');
    } catch {
      await onReload();
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <AdminSectionTitle title="Grafiki Brawlerów" subtitle="Personalizuj postacie, gadżety, geary, star powers i hiperdoładowania." />
        <AdminChoice label="Brawler" value={brawlerId} options={brawlers.map((b) => ({ value: String(b.id), label: String(b.name) + ' · #' + String(b.id) }))} onChange={(v) => void loadBrawler(v)} />
      </AdminCard>
      {items.map((item, index) => (
        <AdminCard key={String(item.key || index)}>
          <AdminSectionTitle title={String(item.emoji || '🥊') + ' ' + String(item.label || item.key)} subtitle={String(item.type || '') + ' · ' + String(item.key || '')} />
          {item.imageDataUrl ? <AdminImage uri={item.imageDataUrl} /> : <AdminNotice>Używana jest domyślna grafika katalogu.</AdminNotice>}
          <AdminButton title="Edytuj element" kind="secondary" onPress={() => editAsset(item)} />
        </AdminCard>
      ))}
      {assetKey ? (
        <AdminCard>
          <AdminSectionTitle title="Edycja grafiki Brawlera" subtitle={assetKey} />
          <AdminInput label="Emoji" value={emoji} onChangeText={setEmoji} />
          <AdminInput label="Etykieta" value={label} onChangeText={setLabel} />
          {imageData ? <AdminImage uri={imageData} /> : <AdminNotice>Brak własnej grafiki. Zostanie użyta grafika domyślna.</AdminNotice>}
          <AdminButton title="Wybierz grafikę" kind="secondary" onPress={async () => {
            const image = await chooseImage();
            if (image) setImageData(image);
          }} />
          <AdminButton title="Zapisz element" onPress={() => void saveAsset()} disabled={busy} />
          <AdminButton title="Anuluj edycję" kind="secondary" onPress={() => setAssetKey('')} disabled={busy} />
        </AdminCard>
      ) : null}
    </View>
  );
}

export default function AdminParityScreen(props: Props) {
  switch (props.moduleId) {
    case 'admin-seasons': return <AdminSeasons data={props.data} api={props.api} chooseImage={props.chooseImage} onReload={props.onReload} />;
    case 'admin-season-content': return <AdminSeasonContent data={props.data} api={props.api} chooseImage={props.chooseImage} onReload={props.onReload} />;
    case 'admin-navigation': return <AdminNavigation data={props.data} api={props.api} chooseImage={props.chooseImage} onReload={props.onReload} />;
    case 'admin-reward-assets': return <AdminRewardAssets {...props} />;
    case 'admin-site-assets': return <AdminSiteAssets {...props} />;
    case 'admin-brawlers': return <AdminBrawlers {...props} />;
    default: return null;
  }
}
