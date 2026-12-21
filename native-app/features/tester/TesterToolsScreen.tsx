import React, { useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import {
  AdminButton, AdminCard, AdminChoice, AdminFact, AdminInput,
  AdminNotice, AdminPalette, AdminRow, AdminSectionTitle,
} from '../shared/AdminUi';

type Api = (path: string, method?: string, payload?: unknown) => Promise<any>;
type Props = { data: any; api: Api; onReload: () => Promise<void> };
type RewardType = 'bc' | 'keys' | 'fragments' | 'box' | 'item';

const CURRENCIES = [
  { value: 'bc', label: 'BrawlCoins' },
  { value: 'xp', label: 'XP profilu' },
  { value: 'keys', label: 'Klucze' },
  { value: 'fragments', label: 'Fragmenty Boxów' },
  { value: 'box', label: 'Boxy' },
];
const STATS = [
  { value: 'trophies', label: 'Pucharki' },
  { value: 'highest_trophies', label: 'Rekord pucharków' },
  { value: 'victories', label: 'Zwycięstwa' },
  { value: 'season_xp', label: 'XP sezonu' },
];

export default function TesterToolsScreen({ data, api, onReload }: Props) {
  const [busy, setBusy] = useState(false);
  const [currency, setCurrency] = useState('bc');
  const [currencyDirection, setCurrencyDirection] = useState('add');
  const [currencyAmount, setCurrencyAmount] = useState('100');
  const [stat, setStat] = useState('trophies');
  const [statDirection, setStatDirection] = useState('add');
  const [statAmount, setStatAmount] = useState('10');
  const [itemId, setItemId] = useState('');
  const [itemDirection, setItemDirection] = useState('add');
  const [rewardKind, setRewardKind] = useState<'drop' | 'box'>('drop');
  const [rewardMode, setRewardMode] = useState<'simulate' | 'grant'>('simulate');
  const [directType, setDirectType] = useState<RewardType>('bc');
  const [directAmount, setDirectAmount] = useState('100');
  const [directLabel, setDirectLabel] = useState('Nagroda testowa');
  const [directEmoji, setDirectEmoji] = useState('🎁');
  const [directItemId, setDirectItemId] = useState('');
  const [resetConfirmation, setResetConfirmation] = useState('');

  const marketItems = useMemo(() => Array.isArray(data?.marketItems) ? data.marketItems : [], [data?.marketItems]);
  const wallet = data?.wallet || {};

  const run = async (payload: Record<string, unknown>, success: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await api('/api/tester/tools', 'POST', payload);
      if (payload.action === 'open' && Array.isArray(result?.rewards)) {
        const description = result.rewards.map((reward: any) =>
          String(reward.emoji || '🎁') + ' ' + String(reward.label || reward.type) + ' × ' + String(reward.amount || 1)
        ).join('\n');
        Alert.alert(result.granted ? 'Nagroda przyznana' : 'Symulacja zakończona', description || success);
      } else {
        Alert.alert('Gotowe', success);
      }
      await onReload();
    } catch (error) {
      Alert.alert('Operacja nie powiodła się', error instanceof Error ? error.message : 'Spróbuj ponownie.');
    } finally {
      setBusy(false);
    }
  };

  const parseAmount = (value: string, max = 100000) => {
    const number = Number(value);
    return Number.isSafeInteger(number) && number >= 1 && number <= max ? number : null;
  };

  const resetTester = () => {
    if (resetConfirmation !== 'RESET') {
      Alert.alert('Potwierdzenie wymagane', 'Wpisz dokładnie RESET, aby odblokować tę operację.');
      return;
    }
    Alert.alert(
      'Ostatnie potwierdzenie',
      'Operacja usunie saldo, nagrody, ekwipunek, zakupy, misje, osiągnięcia, statystyki, snapshoty i powiązanie Brawl Stars. Konto oraz rola testera zostaną zachowane.',
      [
        { text: 'Anuluj', style: 'cancel' },
        { text: 'Resetuj postęp', style: 'destructive', onPress: () => {
          void run({ action: 'reset', confirmation: 'RESET' }, 'Postęp konta testowego został zresetowany.');
          setResetConfirmation('');
        } },
      ],
    );
  };

  if (!data) return <AdminNotice tone="warning">Brak danych narzędzi testera. Odśwież ekran, aby ponowić pobieranie.</AdminNotice>;

  return (
    <View style={{ gap: 12 }}>
      <AdminNotice tone="warning">
        Te narzędzia są dostępne wyłącznie dla przypisanych kont testerów. Zmiany wpływają na rzeczywisty stan konta testowego i są rejestrowane przez serwer.
      </AdminNotice>

      <AdminCard>
        <AdminSectionTitle title="Stan konta testowego" subtitle="Dane pobrane bezpośrednio z istniejącego API BrawlDaily." />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <AdminFact label="BRAWLCOINS" value={Number(data.balance || 0).toLocaleString('pl-PL')} accent />
          <AdminFact label="KLUCZE" value={Number(wallet.brawl_keys || 0)} />
          <AdminFact label="BOXY" value={Number(wallet.brawl_boxes || 0)} />
          <AdminFact label="FRAGMENTY" value={Number(wallet.box_fragments || 0)} />
        </View>
        <AdminRow title="Odebrane misje" detail={String(Number(data.missionClaims || 0)) + ' odbiorów'} />
        <AdminRow title="Zakupy Marketu" detail={String(Number(data.purchases || 0)) + ' pozycji'} />
        <AdminRow title="Nagrody" detail={String(Number(data.claims || 0)) + ' odbiorów'} />
        {data.linkedAccount ? <AdminRow title={'Połączone konto: ' + String(data.linkedAccount.name || 'Brawl Stars')} detail={'#' + String(data.linkedAccount.tag || '') + ' · ' + Number(data.linkedAccount.trophies || 0).toLocaleString('pl-PL') + ' pucharków'} /> : <Text style={{ color: AdminPalette.muted, fontSize: 11 }}>Brak połączonego konta Brawl Stars.</Text>}
        {data.latestSnapshot ? <AdminRow title="Ostatni snapshot" detail={Number(data.latestSnapshot.trophies || 0) + ' pucharków · rekord ' + Number(data.latestSnapshot.highest_trophies || 0) + ' · ' + Number(data.latestSnapshot.victories || 0) + ' zwycięstw'} /> : null}
        {data.latestSeason ? <AdminRow title={'Aktywny sezon: ' + String(data.latestSeason.name)} detail={Number(data.latestSeason.xp_total || 0).toLocaleString('pl-PL') + ' XP'} /> : null}
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title="Korekty walut" subtitle="Dodaj lub odejmij walutę na koncie testowym." />
        <AdminChoice label="Waluta" value={currency} options={CURRENCIES} onChange={setCurrency} />
        <AdminChoice label="Operacja" value={currencyDirection} options={[{ value: 'add', label: 'Dodaj' }, { value: 'remove', label: 'Odejmij' }]} onChange={setCurrencyDirection} />
        <AdminInput label="Ilość (1–100 000)" value={currencyAmount} onChangeText={setCurrencyAmount} keyboardType="numeric" />
        <AdminButton title={busy ? 'Zapisywanie…' : 'Zastosuj korektę waluty'} onPress={() => {
          const amount = parseAmount(currencyAmount);
          if (!amount) return Alert.alert('Nieprawidłowa ilość', 'Podaj liczbę całkowitą od 1 do 100 000.');
          void run({ action: 'currency', currency, direction: currencyDirection, amount }, 'Zaktualizowano walutę testera.');
        }} disabled={busy} />
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title="Korekty statystyk" subtitle="Zmiany dotyczą najnowszego snapshotu lub aktywnego sezonu." />
        <AdminChoice label="Statystyka" value={stat} options={STATS} onChange={setStat} />
        <AdminChoice label="Operacja" value={statDirection} options={[{ value: 'add', label: 'Dodaj' }, { value: 'remove', label: 'Odejmij' }]} onChange={setStatDirection} />
        <AdminInput label="Wartość (1–100 000)" value={statAmount} onChangeText={setStatAmount} keyboardType="numeric" />
        <AdminButton title="Zastosuj korektę statystyki" onPress={() => {
          const amount = parseAmount(statAmount);
          if (!amount) return Alert.alert('Nieprawidłowa wartość', 'Podaj liczbę całkowitą od 1 do 100 000.');
          void run({ action: 'stat', stat, direction: statDirection, amount }, 'Zaktualizowano statystykę testera.');
        }} disabled={busy} />
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title="Przedmioty Marketu" subtitle="Zmień posiadanie przedmiotu na koncie testowym." />
        <AdminChoice label="Przedmiot" value={itemId} options={marketItems.map((item: any) => ({
          value: String(item.id),
          label: String(item.name || item.id) + (item.owned ? ' · posiadany' : ''),
        }))} onChange={setItemId} />
        {marketItems.length === 0 ? <AdminNotice>Brak dostępnych przedmiotów Marketu.</AdminNotice> : null}
        <AdminChoice label="Operacja" value={itemDirection} options={[{ value: 'add', label: 'Dodaj posiadanie' }, { value: 'remove', label: 'Usuń posiadanie' }]} onChange={setItemDirection} />
        <AdminButton title="Zmień posiadanie przedmiotu" onPress={() => {
          if (!itemId) return Alert.alert('Wybierz przedmiot', 'Najpierw wybierz pozycję z Marketu.');
          void run({ action: 'item', itemId, direction: itemDirection }, 'Zaktualizowano stan przedmiotu.');
        }} disabled={busy || marketItems.length === 0} />
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title="Symulacja Dropów i Boxów" subtitle="Losowanie bez przyznawania lub rzeczywiste przyznanie." />
        <AdminChoice label="Rodzaj" value={rewardKind} options={[{ value: 'drop', label: 'Drop' }, { value: 'box', label: 'Box' }]} onChange={(v) => setRewardKind(v as 'drop' | 'box')} />
        <AdminChoice label="Tryb" value={rewardMode} options={[{ value: 'simulate', label: 'Tylko symulacja' }, { value: 'grant', label: 'Przyznaj nagrodę' }]} onChange={(v) => setRewardMode(v as 'simulate' | 'grant')} />
        {rewardMode === 'grant' ? <AdminNotice tone="warning">Wybrana nagroda zostanie zapisana w portfelu testowym i historii nagród.</AdminNotice> : null}
        <AdminButton title={rewardMode === 'grant' ? 'Wylosuj i przyznaj' : 'Zasymuluj losowanie'} onPress={() => {
          const action = () => void run({ action: 'open', kind: rewardKind, mode: rewardMode === 'grant' ? 'grant' : 'simulate' }, rewardMode === 'grant' ? 'Przyznano nagrodę.' : 'Symulacja zakończona.');
          if (rewardMode === 'grant') {
            Alert.alert('Przyznać prawdziwą nagrodę?', 'Nagroda trafi do portfela konta testowego.', [
              { text: 'Anuluj', style: 'cancel' }, { text: 'Przyznaj', onPress: action },
            ]);
          } else action();
        }} disabled={busy} />
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title="Przyznaj konkretną nagrodę" subtitle="Ręczne przyznanie nagrody wyłącznie na koncie testowym." />
        <AdminChoice label="Typ nagrody" value={directType} options={[
          { value: 'bc', label: 'BrawlCoins' }, { value: 'keys', label: 'Klucze' },
          { value: 'fragments', label: 'Fragmenty' }, { value: 'box', label: 'Box' },
          { value: 'item', label: 'Przedmiot Marketu' },
        ]} onChange={(v) => {
          const type = v as RewardType;
          setDirectType(type);
          if (type === 'item') setDirectAmount('1');
        }} />
        {directType === 'item' ? <AdminChoice label="Przedmiot Marketu" value={directItemId} options={marketItems.map((item: any) => ({ value: String(item.id), label: String(item.name || item.id) }))} onChange={setDirectItemId} /> : null}
        <AdminInput label="Ilość" value={directAmount} onChangeText={setDirectAmount} keyboardType="numeric" />
        <AdminInput label="Etykieta" value={directLabel} onChangeText={setDirectLabel} />
        <AdminInput label="Emoji" value={directEmoji} onChangeText={setDirectEmoji} />
        <AdminButton title="Przyznaj nagrodę" onPress={() => {
          const amount = Number(directAmount);
          const invalidAmount = !Number.isSafeInteger(amount) || amount < 1 || amount > 10000 ||
            (directType === 'item' && amount !== 1);
          if (invalidAmount || !directLabel.trim() || !directEmoji.trim() || (directType === 'item' && !directItemId)) {
            return Alert.alert('Uzupełnij dane', directType === 'item'
              ? 'Przedmiot Marketu można przyznać w ilości dokładnie 1. Uzupełnij także etykietę, emoji i wybierz przedmiot.'
              : 'Podaj całkowitą ilość od 1 do 10 000 oraz etykietę i emoji.');
          }
          Alert.alert('Potwierdź przyznanie', 'Przyznać ' + amount + ' × ' + directLabel + '?', [
            { text: 'Anuluj', style: 'cancel' },
            { text: 'Przyznaj', onPress: () => void run({
              action: 'grant',
              reward: { type: directType, amount, label: directLabel.trim(), emoji: directEmoji.trim(), ...(directType === 'item' ? { itemId: directItemId } : {}) },
            }, 'Przyznano nagrodę.') },
          ]);
        }} disabled={busy} />
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title="Ostatnia aktywność" subtitle="Najnowsze korekty BrawlCoins i odbiory nagród." />
        {(Array.isArray(data.ledger) ? data.ledger : []).map((entry: any, index: number) => (
          <AdminRow key={'ledger-' + index} title={String(entry.reason || 'Transakcja') + ' · ' + (Number(entry.amount || 0) > 0 ? '+' : '') + String(entry.amount) + ' BC'} detail={String(entry.created_at || '')} />
        ))}
        {(Array.isArray(data.rewardHistory) ? data.rewardHistory : []).map((entry: any, index: number) => (
          <AdminRow key={'reward-' + index} title={'Nagroda: ' + String(entry.source || 'Drop')} detail={String(entry.created_at || '') + ' · ' + JSON.stringify(entry.rewards || [])} />
        ))}
        {(!data.ledger?.length && !data.rewardHistory?.length) ? <Text style={{ color: AdminPalette.muted, fontSize: 11 }}>Brak ostatnich operacji.</Text> : null}
      </AdminCard>

      <AdminCard>
        <AdminSectionTitle title="Reset postępu konta testowego" subtitle="Konto i rola testera pozostają. Usuwany jest wyłącznie postęp tego konta." />
        <AdminNotice tone="warning">Reset obejmuje m.in. saldo, nagrody, ekwipunek, zakupy, misje, osiągnięcia, snapshoty, historię i powiązane postępy sezonowe. Nie wykonuje się automatycznie.</AdminNotice>
        <AdminInput label="Wpisz RESET, aby odblokować przycisk" value={resetConfirmation} onChangeText={setResetConfirmation} autoCapitalize="characters" />
        <AdminButton title="Resetuj postęp testera" kind="danger" disabled={busy || resetConfirmation !== 'RESET'} onPress={resetTester} />
      </AdminCard>
    </View>
  );
}
