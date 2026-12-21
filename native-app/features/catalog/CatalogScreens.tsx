import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Share, Text, View } from 'react-native';
import {
  AdminButton, AdminCard, AdminChoice, AdminFact, AdminImage, AdminInput,
  AdminNotice, AdminPalette, AdminRow, AdminSectionTitle,
} from '../shared/AdminUi';
import { authClient } from '../../lib/auth-client';

type Api = (path: string, method?: string, payload?: unknown) => Promise<any>;

function ScreenTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return <AdminSectionTitle title={title} subtitle={subtitle} />;
}

export function ClubsScreen({ api }: { api: Api }) {
  const [tagInput, setTagInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [club, setClub] = useState<any>(null);
  const [clubTag, setClubTag] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [notice, setNotice] = useState('');

  const loadFavorites = async (tag: string) => {
    try {
      const result = await api('/api/favorites');
      const items = Array.isArray(result?.items) ? result.items : [];
      setFavorite(items.some((item: any) => item.kind === 'club' && String(item.item_id) === tag));
    } catch {
      setFavorite(false);
    }
  };

  const search = async () => {
    const tag = tagInput.trim().toUpperCase().replace(/^#+/, '').replace(/O/g, '0');
    if (!/^[0289PYLQGRJCUV]{3,15}$/.test(tag)) {
      setNotice('Nieprawidłowy tag klubu. Dozwolone znaki: 0289PYLQGRJCUV.');
      setClub(null);
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const result = await api('/api/clubs?tag=' + encodeURIComponent(tag));
      setClub(result.club || null);
      setClubTag(tag);
      if (result.club) await loadFavorites(tag);
      else setNotice('Nie udało się odnaleźć klubu.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Błąd połączenia z API Brawl Stars.';
      setNotice(message === 'club_not_found' ? 'Nie znaleziono klubu o podanym tagu.' :
        message === 'brawl_api_rate_limited' ? 'Limit wyszukiwań API został osiągnięty. Spróbuj później.' :
        'Dane klubu są chwilowo niedostępne.');
      setClub(null);
    } finally {
      setBusy(false);
    }
  };

  const toggleFavorite = async () => {
    if (!club || !clubTag || busy) return;
    setBusy(true);
    try {
      if (favorite) {
        await api('/api/favorites', 'DELETE', { kind: 'club', itemId: clubTag });
        setFavorite(false);
        Alert.alert('Usunięto', 'Klub usunięto z ulubionych.');
      } else {
        await api('/api/favorites', 'POST', { kind: 'club', itemId: clubTag, label: String(club.name || clubTag) });
        setFavorite(true);
        Alert.alert('Dodano', 'Klub dodano do ulubionych.');
      }
    } catch (error) {
      Alert.alert('Ulubione', error instanceof Error ? error.message : 'Nie udało się zaktualizować ulubionych.');
    } finally {
      setBusy(false);
    }
  };

  const members = Array.isArray(club?.members) ? club.members : [];
  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <ScreenTitle title="Wyszukiwarka klubów" subtitle="Wyszukaj klub po tagu. Dane pochodzą z API Brawl Stars przez bezpieczne proxy Vercel." />
        <AdminInput label="Tag klubu" value={tagInput} onChangeText={setTagInput} placeholder="#TAG" autoCapitalize="characters" />
        <AdminButton title={busy ? 'Wyszukiwanie…' : 'Szukaj klubu'} onPress={() => void search()} disabled={busy || !tagInput.trim()} />
        {notice ? <AdminNotice tone="warning">{notice}</AdminNotice> : null}
      </AdminCard>
      {club ? (
        <AdminCard>
          <ScreenTitle title={String(club.name || 'Klub')} subtitle={'#' + clubTag + ' · ' + String(club.type || 'Nieznany typ')} />
          {club.description ? <Text style={{ color: AdminPalette.muted, fontSize: 12, lineHeight: 18 }}>{String(club.description)}</Text> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <AdminFact label="TROFEA KLUBU" value={Number(club.trophies || 0).toLocaleString('pl-PL')} accent />
            <AdminFact label="WYMAGANE" value={Number(club.requiredTrophies || 0).toLocaleString('pl-PL')} />
            <AdminFact label="CZŁONKOWIE" value={members.length + ' / 30'} />
          </View>
          <AdminButton title={favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'} kind="secondary" onPress={() => void toggleFavorite()} disabled={busy} />
        </AdminCard>
      ) : null}
      {members.length ? (
        <AdminCard>
          <ScreenTitle title="Członkowie klubu" subtitle={members.length + ' graczy zwróconych przez API.'} />
          {members.map((member: any, index: number) => (
            <AdminRow key={String(member.tag || member.name || index)}
              title={String(member.name || 'Gracz')}
              detail={'#' + String(member.tag || '') + ' · ' + Number(member.trophies || 0).toLocaleString('pl-PL') + ' trofeów · ' + String(member.role || '')} />
          ))}
        </AdminCard>
      ) : null}
    </View>
  );
}

function prettyMode(value: string) {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' });
}

export function MapsScreen({ data }: { data: any }) {
  const rotation = Array.isArray(data?.rotation) ? data.rotation : [];
  const now = Date.now();
  const active = rotation.filter((item: any) => {
    const start = new Date(item.startTime).getTime();
    const end = new Date(item.endTime).getTime();
    return Number.isFinite(start) && Number.isFinite(end) && start <= now && end > now;
  });
  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <ScreenTitle title="Rotacja map" subtitle="Aktualne wydarzenia i mapy zwrócone przez API Brawl Stars. Godziny są pokazywane w lokalnej strefie urządzenia." />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <AdminFact label="WYDARZENIA W ROTACJI" value={rotation.length} accent />
          <AdminFact label="AKTUALNIE AKTYWNE" value={active.length} />
        </View>
      </AdminCard>
      {rotation.length ? rotation.map((entry: any, index: number) => (
        <AdminCard key={String(entry.event?.id || index) + ':' + String(entry.startTime)}>
          <ScreenTitle title={String(entry.event?.map || 'Mapa')} subtitle={prettyMode(String(entry.event?.mode || 'Nieznany tryb'))} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <AdminFact label="ROZPOCZĘCIE" value={formatTime(String(entry.startTime || ''))} />
            <AdminFact label="ZAKOŃCZENIE" value={formatTime(String(entry.endTime || ''))} />
          </View>
          {active.includes(entry) ? <AdminNotice tone="success">Wydarzenie trwa teraz.</AdminNotice> : null}
        </AdminCard>
      )) : <AdminNotice tone="warning">API nie zwróciło aktualnej rotacji map. Spróbuj ponownie później.</AdminNotice>}
    </View>
  );
}

type Brawler = {
  id: number;
  name: string;
  gadgets: Array<{ id: number; name: string }>;
  starPowers: Array<{ id: number; name: string }>;
  gears?: Array<{ id: number; name: string }>;
};

export function BrawlersScreen({ data, api }: { data: any; api: Api }) {
  const initial = Array.isArray(data?.brawlers) ? data.brawlers as Brawler[] : [];
  const [brawlers, setBrawlers] = useState<Brawler[]>(initial);
  const [assets, setAssets] = useState<Record<string, any>>(data?.assets || {});
  const [selected, setSelected] = useState<Brawler | null>(null);
  const [detailAssets, setDetailAssets] = useState<Record<string, any>>({});
  const [busy, setBusy] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    setBrawlers(initial);
    setAssets(data?.assets || {});
  }, [data]);

  useEffect(() => {
    void api('/api/favorites').then((result) => {
      const items = Array.isArray(result?.items) ? result.items : [];
      setFavorites(items.filter((item: any) => item.kind === 'brawler').map((item: any) => String(item.item_id)));
    }).catch(() => setFavorites([]));
  }, []);

  const openBrawler = async (id: number) => {
    setBusy(true);
    try {
      const result = await api('/api/brawlers?id=' + encodeURIComponent(String(id)));
      setSelected(result.brawler);
      setDetailAssets(result.assets || {});
    } catch (error) {
      Alert.alert('Zadymiarze', error instanceof Error ? error.message : 'Nie udało się pobrać danych postaci.');
    } finally {
      setBusy(false);
    }
  };

  const toggleFavorite = async (brawler: Brawler) => {
    const id = String(brawler.id);
    setBusy(true);
    try {
      if (favorites.includes(id)) {
        await api('/api/favorites', 'DELETE', { kind: 'brawler', itemId: id });
        setFavorites((current) => current.filter((entry) => entry !== id));
      } else {
        await api('/api/favorites', 'POST', { kind: 'brawler', itemId: id, label: brawler.name });
        setFavorites((current) => [...current, id]);
      }
    } catch (error) {
      Alert.alert('Ulubione', error instanceof Error ? error.message : 'Nie udało się zaktualizować ulubionych.');
    } finally {
      setBusy(false);
    }
  };

  const renderAbility = (kind: string, item: { id: number; name: string }, fallback: string) => {
    const key = kind + ':' + selected?.id + ':' + item.id;
    const asset = detailAssets[key];
    return (
      <AdminRow key={key} title={item.name} detail={asset?.label || fallback}
        action={asset?.image_data_url ? <AdminImage uri={asset.image_data_url} /> : undefined} />
    );
  };

  if (selected) {
    const brawlerAssets = detailAssets['brawler:' + selected.id];
    const hyper = detailAssets['hypercharge:' + selected.id];
    return (
      <View style={{ gap: 12 }}>
        <AdminButton title="‹ Wróć do katalogu" kind="secondary" onPress={() => setSelected(null)} disabled={busy} />
        <AdminCard>
          <ScreenTitle title={selected.name} subtitle={'Brawler #' + selected.id + ' · dane z API Brawl Stars'} />
          <AdminImage uri={brawlerAssets?.image_data_url} />
          <AdminButton title={favorites.includes(String(selected.id)) ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
            kind="secondary" onPress={() => void toggleFavorite(selected)} disabled={busy} />
        </AdminCard>
        <AdminCard>
          <ScreenTitle title="Gadżety" subtitle={selected.gadgets.length + ' pozycji'} />
          {selected.gadgets.length ? selected.gadgets.map((item) => renderAbility('gadget', item, 'Gadżet')) : <AdminNotice>API nie zwróciło gadżetów.</AdminNotice>}
        </AdminCard>
        <AdminCard>
          <ScreenTitle title="Wyposażenie" subtitle={(selected.gears || []).length + ' pozycji'} />
          {(selected.gears || []).length ? (selected.gears || []).map((item) => renderAbility('gear', item, 'Wyposażenie')) : <AdminNotice>Brak danych o wyposażeniu.</AdminNotice>}
        </AdminCard>
        <AdminCard>
          <ScreenTitle title="Gwiezdne moce" subtitle={selected.starPowers.length + ' pozycji'} />
          {selected.starPowers.length ? selected.starPowers.map((item) => renderAbility('star_power', item, 'Gwiezdna moc')) : <AdminNotice>API nie zwróciło gwiezdnych mocy.</AdminNotice>}
        </AdminCard>
        <AdminCard>
          <ScreenTitle title="Hiperdoładowanie" subtitle={hyper?.label || 'Grafika ustawiana przez administratora.'} />
          {hyper?.image_data_url ? <AdminImage uri={hyper.image_data_url} /> : <AdminNotice>Brak własnej grafiki hiperdoładowania. Używana jest domyślna grafika.</AdminNotice>}
        </AdminCard>
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <ScreenTitle title="Katalog Zadymiarzy" subtitle={String(brawlers.length) + ' postaci · źródłem jest katalog Brawl Stars.'} />
      </AdminCard>
      {brawlers.length ? brawlers.map((brawler) => {
        const asset = assets['brawler:' + brawler.id];
        return (
          <AdminCard key={brawler.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 76 }}>
                {asset?.image_data_url ? <AdminImage uri={asset.image_data_url} /> : <Text style={{ color: AdminPalette.gold, textAlign: 'center', fontSize: 30 }}>🥊</Text>}
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ color: AdminPalette.text, fontSize: 14, fontWeight: '900' }}>{brawler.name}</Text>
                <Text style={{ color: AdminPalette.muted, fontSize: 10 }}>
                  {brawler.gadgets.length} gadżetów · {brawler.starPowers.length} gwiezdnych mocy · {(brawler.gears || []).length} gearów
                </Text>
              </View>
              <AdminButton title="Otwórz" kind="secondary" onPress={() => void openBrawler(brawler.id)} disabled={busy} />
            </View>
          </AdminCard>
        );
      }) : <AdminNotice tone="warning">Katalog Brawlerów jest niedostępny. Sprawdź połączenie z API Brawl Stars.</AdminNotice>}
    </View>
  );
}

export function WrappedScreen({ data, api }: { data: any; api: Api }) {
  const [days, setDays] = useState('30');
  const [current, setCurrent] = useState(data);
  const [busy, setBusy] = useState(false);
  useEffect(() => setCurrent(data), [data]);
  const changePeriod = async (value: string) => {
    setDays(value);
    setBusy(true);
    try {
      setCurrent(await api('/api/analytics?days=' + value));
    } catch (error) {
      Alert.alert('Wrapped', error instanceof Error ? error.message : 'Nie udało się pobrać podsumowania.');
    } finally {
      setBusy(false);
    }
  };
  const snapshots = Array.isArray(current?.snapshots) ? current.snapshots : [];
  const first = snapshots[0];
  const last = snapshots[snapshots.length - 1];
  const delta = first && last ? Number(last.trophies || 0) - Number(first.trophies || 0) : null;
  const best = snapshots.length ? Math.max(...snapshots.map((s: any) => Number(s.trophies || 0))) : null;
  const modes = Array.isArray(current?.modes) ? current.modes : [];
  const brawlers = Array.isArray(current?.brawlers) ? current.brawlers : [];
  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <ScreenTitle title="Twoje BrawlDaily Wrapped" subtitle="Podsumowanie liczone z rzeczywistych snapshotów, zapisanych bitew, aktywności i odbiorów misji. Brakujące dane nie są szacowane." />
        <AdminChoice label="Okres" value={days} options={[{ value: '7', label: '7 dni' }, { value: '30', label: '30 dni' }, { value: '365', label: 'Rok' }]} onChange={(v) => void changePeriod(v)} />
        {busy ? <AdminNotice>Ładowanie wybranego okresu…</AdminNotice> : null}
      </AdminCard>
      <AdminCard>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <AdminFact label="BITWY W LOGU" value={Number(current?.battles?.battles || 0)} accent />
          <AdminFact label="AKTYWNE DNI" value={Number(current?.activeDays || 0)} />
          <AdminFact label="MISJE ODEBRANE" value={Number(current?.claims?.c || 0)} />
          <AdminFact label="BC Z MISJI" value={Number(current?.claims?.bc || 0).toLocaleString('pl-PL')} />
          <AdminFact label="ZMIANA TROFEÓW" value={delta === null ? 'Brak pomiarów' : (delta > 0 ? '+' : '') + delta} />
          <AdminFact label="REKORD TROFEÓW" value={best === null ? 'Brak pomiarów' : best.toLocaleString('pl-PL')} />
        </View>
        <Text style={{ color: AdminPalette.muted, fontSize: 10, lineHeight: 15 }}>
          Liczby bitew obejmują tylko zachowane logi bitew. Zmiana trofeów jest liczona wyłącznie między pierwszym i ostatnim snapshotem w wybranym okresie.
        </Text>
      </AdminCard>
      <AdminCard>
        <ScreenTitle title="Najczęściej grane tryby" subtitle="Tylko tryby zarejestrowane w historii bitew." />
        {modes.length ? modes.map((item: any, i: number) => <AdminRow key={String(item.k) + i} title={String(item.k)} detail={String(item.c) + ' zarejestrowanych bitew'} />) : <AdminNotice>Brak zarejestrowanych bitew w tym okresie.</AdminNotice>}
      </AdminCard>
      <AdminCard>
        <ScreenTitle title="Najczęściej używani Brawlerzy" subtitle="Tylko postacie z zachowanych logów bitew." />
        {brawlers.length ? brawlers.map((item: any, i: number) => <AdminRow key={String(item.k) + i} title={String(item.k)} detail={String(item.c) + ' zarejestrowanych bitew'} />) : <AdminNotice>Brak danych o Brawlerach w tym okresie.</AdminNotice>}
      </AdminCard>
      <AdminCard>
        <ScreenTitle title="Historia trofeów" subtitle={snapshots.length + ' rzeczywistych pomiarów'} />
        {snapshots.length ? snapshots.slice(-12).reverse().map((item: any, i: number) => (
          <AdminRow key={String(item.created_at || i)}
            title={new Date(item.created_at).toLocaleString('pl-PL')}
            detail={Number(item.trophies || 0) + ' trofeów · rekord ' + Number(item.highest_trophies || 0) + ' · ' + Number(item.victories || 0) + ' zwycięstw'} />
        )) : <AdminNotice>Brak snapshotów w wybranym okresie. Po synchronizacjach konta pojawią się tu dane historyczne.</AdminNotice>}
      </AdminCard>
    </View>
  );
}

export function HelpScreen({ onOpen }: { onOpen: (id: string) => void }) {
  const sections = [
    { id: 'reports', title: 'Zgłoś problem lub naruszenie', description: 'Formularz zgłoszeń i odwołań do moderatorów.', icon: '🚩' },
    { id: 'settings', title: 'Konto i prywatność', description: 'Dane profilu, hasło, eksport i usunięcie konta.', icon: '🔐' },
    { id: 'data-export', title: 'Eksport danych', description: 'Przygotuj kopię danych konta w formacie JSON.', icon: '📦' },
  ];
  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <ScreenTitle title="Centrum pomocy" subtitle="Pomoc dotycząca konta BrawlDaily i korzystania z platformy." />
        <AdminNotice tone="warning">BrawlDaily nigdy nie prosi o hasło do gry Brawl Stars, tokeny ani kody weryfikacyjne.</AdminNotice>
      </AdminCard>
      {sections.map((entry) => (
        <AdminCard key={entry.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text style={{ fontSize: 25 }}>{entry.icon}</Text>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: AdminPalette.text, fontWeight: '900', fontSize: 13 }}>{entry.title}</Text>
              <Text style={{ color: AdminPalette.muted, fontSize: 10, lineHeight: 15 }}>{entry.description}</Text>
            </View>
            <AdminButton title="Otwórz" kind="secondary" onPress={() => onOpen(entry.id)} />
          </View>
        </AdminCard>
      ))}
      <AdminCard>
        <ScreenTitle title="Najczęstsze pytania" subtitle="Podstawowe informacje o koncie i działaniu platformy." />
        <AdminRow title="Czy BrawlDaily jest połączone z moim kontem Supercell?" detail="Połączenie odbywa się przez tag gracza i weryfikację zmiany ikony profilu. Nigdy nie podawaj hasła do Supercell ID." />
        <AdminRow title="Dlaczego saldo BrawlCoins nie odświeża się od razu?" detail="Odśwież ekran Portfela lub zsynchronizuj połączone konto. Historia i saldo są zwracane przez serwer." />
        <AdminRow title="Czy odłączenie konta Brawl Stars usuwa konto BrawlDaily?" detail="Nie. Odłączenie usuwa powiązanie gry, ale nie usuwa konta BrawlDaily ani historii użytkownika." />
        <AdminRow title="Jak zgłosić problem?" detail="Otwórz formularz Zgłoszenia i opisz problem. Administratorzy sprawdzają zgłoszenia w panelu." />
        <AdminRow title="Jak pobrać własne dane?" detail="Użyj Eksportu danych lub sekcji Twoje dane w Ustawieniach. Otrzymasz plik JSON z danymi zwróconymi przez API." />
      </AdminCard>
    </View>
  );
}

export function SettingsScreen({
  data, api, isTester, onSignOut, onReload,
}: {
  data: any; api: Api; isTester: boolean; onSignOut: () => Promise<void>; onReload: () => Promise<void>;
}) {
  const profile = data?.profile || {};
  const [displayName, setDisplayName] = useState(String(profile.display_name || ''));
  const [username, setUsername] = useState(String(profile.username || ''));
  const [bio, setBio] = useState(String(profile.bio || ''));
  const [visProfile, setVisProfile] = useState(String(profile.vis_profile || 'public'));
  const [visBc, setVisBc] = useState(String(profile.vis_bc || 'public'));
  const [visStats, setVisStats] = useState(String(profile.vis_stats || 'public'));
  const [visAchievements, setVisAchievements] = useState(String(profile.vis_achievements || 'public'));
  const [saving, setSaving] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [emailConfirm, setEmailConfirm] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    setDisplayName(String(profile.display_name || ''));
    setUsername(String(profile.username || ''));
    setBio(String(profile.bio || ''));
    setVisProfile(String(profile.vis_profile || 'public'));
    setVisBc(String(profile.vis_bc || 'public'));
    setVisStats(String(profile.vis_stats || 'public'));
    setVisAchievements(String(profile.vis_achievements || 'public'));
  }, [profile.user_id, profile.username, profile.display_name, profile.bio, profile.vis_profile, profile.vis_bc, profile.vis_stats, profile.vis_achievements]);
  const save = async () => {
    if (!displayName.trim() || displayName.trim().length < 2 || displayName.trim().length > 40 ||
        bio.length > 200 || !['public','friends','private'].includes(visProfile) ||
        !['public','friends','private'].includes(visBc) || !['public','friends','private'].includes(visStats) ||
        !['public','friends','private'].includes(visAchievements)) {
      Alert.alert('Nieprawidłowe dane', 'Sprawdź nazwę wyświetlaną (2–40 znaków), opis (do 200 znaków) i ustawienia prywatności.');
      return;
    }
    setSaving(true);
    try {
      await api('/api/profile', 'PATCH', {
        username, displayName: displayName.trim(), bio: bio.trim(),
        visProfile, visBc, visStats, visAchievements,
      });
      setNotice('Zapisano ustawienia profilu i prywatności.');
      await onReload();
    } catch (error) {
      Alert.alert('Profil', error instanceof Error ? error.message : 'Nie udało się zapisać profilu.');
    } finally {
      setSaving(false);
    }
  };
  const changePassword = async () => {
    if (!currentPassword || newPassword.length < 10 || newPassword !== confirmPassword) {
      Alert.alert('Nieprawidłowe hasło', 'Wpisz aktualne hasło oraz dwa identyczne nowe hasła (minimum 10 znaków).');
      return;
    }
    setAccountBusy(true);
    try {
      const result = await authClient.changePassword({ currentPassword, newPassword });
      if (result.error) throw new Error(result.error.message || 'Nie udało się zmienić hasła.');
      if (isTester) await api('/api/tester/password', 'POST', { changed: true });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await onReload();
      Alert.alert('Hasło zmienione', 'Hasło zostało bezpiecznie zaktualizowane.');
    } catch (error) {
      Alert.alert('Hasło', error instanceof Error ? error.message : 'Nie udało się zmienić hasła.');
    } finally {
      setAccountBusy(false);
    }
  };
  const exportData = async () => {
    setAccountBusy(true);
    try {
      const result = await api('/api/export');
      const content = JSON.stringify(result, null, 2);
      await Share.share({ title: 'BrawlDaily — eksport danych JSON', message: content });
    } catch (error) {
      Alert.alert('Eksport danych', error instanceof Error ? error.message : 'Nie udało się przygotować eksportu.');
    } finally {
      setAccountBusy(false);
    }
  };
  const deleteAccount = async () => {
    const email = String(data?.user?.email || '');
    if (!email || emailConfirm.trim() !== email) {
      Alert.alert('Potwierdzenie wymagane', 'Wpisz dokładnie adres e-mail konta.');
      return;
    }
    Alert.alert('Usunąć konto na stałe?', 'Usunięcie konta jest nieodwracalne. Usunie saldo, historię, znajomych, postęp i powiązanie konta Brawl Stars.', [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Usuń konto', style: 'destructive', onPress: async () => {
        setAccountBusy(true);
        try {
          await api('/api/account', 'DELETE', { confirm: email });
          await onSignOut();
          Alert.alert('Konto usunięte', 'Konto BrawlDaily zostało usunięte.');
        } catch (error) {
          Alert.alert('Usuwanie konta', error instanceof Error ? error.message : 'Nie udało się usunąć konta.');
        } finally {
          setAccountBusy(false);
        }
      } },
    ]);
  };

  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <ScreenTitle title="Profil i prywatność" subtitle="Ustawienia zapisują się na istniejącym koncie BrawlDaily." />
        <AdminInput label="Nazwa użytkownika" value={username} onChangeText={setUsername} autoCapitalize="none" />
        <AdminInput label="Nazwa wyświetlana" value={displayName} onChangeText={setDisplayName} />
        <AdminInput label="Opis profilu · do 200 znaków" value={bio} onChangeText={setBio} multiline />
        <AdminChoice label="Widoczność profilu" value={visProfile} options={[{ value: 'public', label: 'Wszyscy' }, { value: 'friends', label: 'Znajomi' }, { value: 'private', label: 'Tylko ja' }]} onChange={setVisProfile} />
        <AdminChoice label="Widoczność salda BrawlCoins" value={visBc} options={[{ value: 'public', label: 'Wszyscy' }, { value: 'friends', label: 'Znajomi' }, { value: 'private', label: 'Tylko ja' }]} onChange={setVisBc} />
        <AdminChoice label="Widoczność statystyk" value={visStats} options={[{ value: 'public', label: 'Wszyscy' }, { value: 'friends', label: 'Znajomi' }, { value: 'private', label: 'Tylko ja' }]} onChange={setVisStats} />
        <AdminChoice label="Widoczność osiągnięć" value={visAchievements} options={[{ value: 'public', label: 'Wszyscy' }, { value: 'friends', label: 'Znajomi' }, { value: 'private', label: 'Tylko ja' }]} onChange={setVisAchievements} />
        <AdminButton title={saving ? 'Zapisywanie…' : 'Zapisz profil i prywatność'} onPress={() => void save()} disabled={saving} />
        {notice ? <AdminNotice tone="success">{notice}</AdminNotice> : null}
      </AdminCard>

      <AdminCard>
        <ScreenTitle title="Zabezpieczenia konta" subtitle="Zmiana hasła jest realizowana przez Better Auth." />
        <AdminInput label="Aktualne hasło" value={currentPassword} onChangeText={setCurrentPassword} secure />
        <AdminInput label="Nowe hasło · minimum 10 znaków" value={newPassword} onChangeText={setNewPassword} secure />
        <AdminInput label="Powtórz nowe hasło" value={confirmPassword} onChangeText={setConfirmPassword} secure />
        <AdminButton title={accountBusy ? 'Przetwarzanie…' : 'Zmień hasło'} onPress={() => void changePassword()} disabled={accountBusy} />
      </AdminCard>

      <AdminCard>
        <ScreenTitle title="Twoje dane" subtitle="Pobierz kopię danych z istniejącego API BrawlDaily." />
        <AdminButton title="Udostępnij eksport danych JSON" kind="secondary" onPress={() => void exportData()} disabled={accountBusy} />
        <AdminButton title="Wyloguj" kind="secondary" onPress={() => void onSignOut()} disabled={accountBusy} />
      </AdminCard>

      <AdminCard>
        <ScreenTitle title="Usuń konto" subtitle="Operacja nieodwracalna. Zanim potwierdzisz, możesz pobrać eksport swoich danych." />
        <AdminNotice tone="warning">Usunięcie kasuje konto i powiązane dane zgodnie z polityką serwera. Nie wpisuj e-maila, jeśli nie chcesz trwale usunąć konta.</AdminNotice>
        <AdminInput label={'Wpisz e-mail konta: ' + String(data?.user?.email || '')} value={emailConfirm} onChangeText={setEmailConfirm} autoCapitalize="none" />
        <AdminButton title="Usuń konto na stałe" kind="danger" onPress={deleteAccount} disabled={accountBusy || !data?.user?.email || emailConfirm.trim() !== data.user.email} />
      </AdminCard>
    </View>
  );
}
