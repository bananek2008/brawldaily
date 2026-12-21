import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, BackHandler, Image, KeyboardAvoidingView, Linking, PanResponder,
  Platform, Pressable, RefreshControl, ScrollView, StatusBar, StyleSheet, Text,
  TextInput, View, useWindowDimensions
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { API_BASE_URL, authClient } from './lib/auth-client';
import type { EditorDocument, EditorElement, MeResponse, ModuleDefinition } from './lib/types';

type BuilderOpenAnimation = 'fade' | 'slide-up' | 'zoom' | 'none';
type BuilderClickAnimation = 'press' | 'pulse' | 'none';

function BuilderActionElement({
  children,
  onPress,
  style,
  openAnimation = 'fade',
  clickAnimation = 'press',
}: {
  children: React.ReactNode;
  onPress: () => void;
  style: any;
  openAnimation?: BuilderOpenAnimation;
  clickAnimation?: BuilderClickAnimation;
}) {
  const opacity = useRef(new Animated.Value(openAnimation === 'fade' ? 0 : 1)).current;
  const translateY = useRef(new Animated.Value(openAnimation === 'slide-up' ? 14 : 0)).current;
  const scale = useRef(new Animated.Value(openAnimation === 'zoom' ? 0.94 : 1)).current;

  useEffect(() => {
    const startOpacity = openAnimation === 'fade' ? 0 : 1;
    const startTranslate = openAnimation === 'slide-up' ? 14 : 0;
    const startScale = openAnimation === 'zoom' ? 0.94 : 1;
    opacity.setValue(startOpacity);
    translateY.setValue(startTranslate);
    scale.setValue(startScale);

    if (openAnimation === 'none') return;
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 210, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 190, useNativeDriver: true }),
    ]).start();
  }, [openAnimation, opacity, scale, translateY]);

  const handlePress = () => {
    onPress();
    if (clickAnimation === 'none') return;
    const target = clickAnimation === 'pulse' ? 1.055 : 0.96;
    Animated.sequence([
      Animated.timing(scale, { toValue: target, duration: 75, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 110, useNativeDriver: true }),
    ]).start();
  };

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }, { scale }] }]}>
      <Pressable onPress={handlePress} style={{ flex: 1, width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

const C = {
  bg: '#0B0813',
  surface: '#181322',
  surface2: '#221B2E',
  surface3: '#2B2238',
  line: '#3A304A',
  text: '#F9F6FF',
  muted: '#AEA6BE',
  blue: '#4D86FF',
  blueDark: '#244C9E',
  gold: '#FFC83D',
  green: '#59D69B',
  red: '#FF687D',
};

const MODULES: ModuleDefinition[] = [
  { id: 'tester-tools', title: 'Narzędzia testera', description: 'Testowe nagrody, reset i narzędzia konta.', route: '/api/tester/tools', icon: '🧪', testerOnly: true },
  { id: 'connect', title: 'Konto Brawl Stars', description: 'Połącz konto i zsynchronizuj postępy.', route: '/api/connect', icon: '🔗' },
  { id: 'data-export', title: 'Eksport danych', description: 'Pobierz kopię danych swojego konta.', route: '/api/export', icon: '📦' },
  { id: 'missions', title: 'Misje', description: 'Wykonuj zadania i odbieraj BrawlCoins.', route: '/api/missions/progress', icon: '🎯' },
  { id: 'achievements', title: 'Osiągnięcia', description: 'Odblokowuj cele i zdobywaj nagrody.', route: '/api/achievements', icon: '🏆' },
  { id: 'rewards', title: 'Dropy i Boxy', description: 'Program nagród, dropy i skrzynki.', route: '/api/rewards', icon: '🎁' },
  { id: 'wallet', title: 'BrawlCoins', description: 'Saldo i historia transakcji.', route: '/api/wallet', icon: '🪙' },
  { id: 'market', title: 'Market', description: 'Przedmioty, zestawy i kolekcje.', route: '/api/market', icon: '🛍️' },
  { id: 'seasons', title: 'Karnet sezonowy', description: 'Postęp sezonu, zadania i nagrody.', route: '/api/seasons', icon: '🎟️' },
  { id: 'inventory', title: 'Ekwipunek', description: 'Twoje przedmioty i wyposażenie.', route: '/api/inventory', icon: '🎒' },
  { id: 'rankings', title: 'Rankingi', description: 'Porównuj wyniki społeczności.', route: '/api/rankings', icon: '📊' },
  { id: 'friends', title: 'Znajomi', description: 'Znajdź graczy i zarządzaj znajomościami.', route: '/api/friends', icon: '👥' },
  { id: 'profile', title: 'Profil', description: 'Twoje statystyki i ustawienia profilu.', route: '/api/profile', icon: '👤' },
  { id: 'favorites', title: 'Ulubione', description: 'Zapisane profile i elementy.', route: '/api/favorites', icon: '⭐' },
  { id: 'analytics', title: 'Statystyki', description: 'Analiza aktywności i postępów.', route: '/api/analytics', icon: '📈' },
  { id: 'reports', title: 'Zgłoszenia', description: 'Zgłoś problem i sprawdź status.', route: '/api/reports', icon: '🚩' },
  { id: 'admin', title: 'Panel administratora', description: 'Zarządzanie platformą BrawlDaily.', route: '/api/admin', icon: '🛠️', adminOnly: true },
  { id: 'admin-testers', title: 'Konta testerów', description: 'Dostęp testowy i hasła tymczasowe.', route: '/api/admin/testers', icon: '🧪', adminOnly: true },
  { id: 'admin-screen-lock', title: 'Blokada ekranu', description: 'Komunikat i blokada dla testerów.', route: '/api/admin/screen-lock', icon: '🔒', adminOnly: true },
  { id: 'admin-seasons', title: 'Zarządzanie sezonami', description: 'Publikacja, poziomy i ekonomia sezonów.', route: '/api/admin/seasons', icon: '🗓️', adminOnly: true },
  { id: 'admin-market', title: 'Zarządzanie Marketem', description: 'Przedmioty, ceny i oferty.', route: '/api/admin/market', icon: '🛒', adminOnly: true },
  { id: 'admin-rewards', title: 'Konfiguracja nagród', description: 'Ustawienia systemu Dropów i Boxów.', route: '/api/admin/rewards', icon: '🎁', adminOnly: true },
  { id: 'admin-season-content', title: 'Zadania i kosmetyki sezonowe', description: 'Treści i nagrody karnetu.', route: '/api/admin/seasons/features', icon: '✨', adminOnly: true },
  { id: 'admin-navigation', title: 'Edytor nawigacji', description: 'Widoczność i nazwy elementów menu.', route: '/api/nav-config', postRoute: '/api/admin/nav-config', icon: '🧭', adminOnly: true },
  { id: 'admin-reward-assets', title: 'Grafiki nagród', description: 'Grafiki przedmiotów i nagród.', route: '/api/admin/reward-assets', icon: '🖼️', adminOnly: true },
  { id: 'admin-site-assets', title: 'Grafiki aplikacji', description: 'Logo i wspólne zasoby graficzne.', route: '/api/site-assets', postRoute: '/api/admin/site-assets', icon: '🎨', adminOnly: true },
  { id: 'admin-brawlers', title: 'Grafiki Brawlerów', description: 'Grafiki i etykiety postaci.', route: '/api/admin/brawlers', icon: '⭐', adminOnly: true },
];

const ADMIN_IDS = MODULES.filter((m) => m.adminOnly).map((m) => m.id);
const HOME_SHORTCUTS = ['missions', 'achievements', 'rewards', 'wallet', 'market', 'seasons'];
const EDITOR_PAGES = [
  { path: '/native-home', label: 'Ekran główny' },
  { path: '/native-connect', label: 'Konto Brawl Stars' },
  { path: '/native-missions', label: 'Misje' },
  { path: '/native-achievements', label: 'Osiągnięcia' },
  { path: '/native-rewards', label: 'Dropy i nagrody' },
  { path: '/native-wallet', label: 'BrawlCoins' },
  { path: '/native-market', label: 'Market' },
  { path: '/native-seasons', label: 'Karnet sezonowy' },
  { path: '/native-inventory', label: 'Ekwipunek' },
  { path: '/native-rankings', label: 'Rankingi' },
  { path: '/native-friends', label: 'Znajomi' },
  { path: '/native-profile', label: 'Profil' },
  { path: '/native-favorites', label: 'Ulubione' },
  { path: '/native-analytics', label: 'Statystyki' },
  { path: '/native-reports', label: 'Zgłoszenia' },
] as const;

const MODULE_EDITOR_PATHS: Record<string, string> = {
  connect: '/native-connect',
  missions: '/native-missions',
  achievements: '/native-achievements',
  rewards: '/native-rewards',
  wallet: '/native-wallet',
  market: '/native-market',
  seasons: '/native-seasons',
  inventory: '/native-inventory',
  rankings: '/native-rankings',
  friends: '/native-friends',
  profile: '/native-profile',
  favorites: '/native-favorites',
  analytics: '/native-analytics',
  reports: '/native-reports',
};

function formatCountdown(endValue: string | undefined, now: number): string {
  if (!endValue) return '';
  const end = Date.parse(endValue);
  if (!Number.isFinite(end)) return 'Nieprawidłowa data';
  const remaining = Math.max(0, end - now);
  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return days > 0
    ? days + ' d ' + hours + ' godz. ' + minutes + ' min'
    : hours > 0
      ? hours + ' godz. ' + minutes + ' min ' + seconds + ' s'
      : minutes + ' min ' + seconds + ' s';
}

type Screen = 'home' | 'login' | 'signup' | 'module' | 'editor' | 'password';
type Bundle = { data: any; catalog?: any; tasks?: any; cosmetics?: any; ended?: any };
type ScreenLock = { enabled?: boolean; heading?: string; message?: string; imageDataUrl?: string; endsAt?: string };

async function api(path: string, method: string = 'GET', payload?: unknown): Promise<any> {
  const cookie = await authClient.getCookie();
  const response = await fetch(API_BASE_URL + path, {
    method,
    headers: {
      Accept: 'application/json',
      ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(cookie ? { Cookie: cookie } : {}),
      'X-Requested-With': 'BrawlDaily-Expo',
    },
    credentials: 'omit',
    cache: 'no-store',
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({ error: 'Nie udało się odczytać odpowiedzi serwera.' }));
  if (!response.ok) {
    const message = result.error || result.message || 'Błąd połączenia z serwerem.';
    throw new Error(String(message));
  }
  return result;
}

function safeObject(value: any): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}
function titleFromKey(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
}
function displayValue(value: any): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Tak' : 'Nie';
  if (typeof value === 'object') return Array.isArray(value) ? value.length + ' elementów' : 'Szczegóły';
  return String(value);
}
function pickText(object: any, keys: string[], fallback: string): string {
  const source = safeObject(object);
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null && String(source[key]).trim()) return String(source[key]);
  }
  return fallback;
}
function asArray(value: any): any[] {
  return Array.isArray(value) ? value : [];
}
function shortDate(value: any): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('pl-PL');
}

function PrimaryButton({ title, onPress, secondary = false, disabled = false, loading = false, danger = false }: {
  title: string; onPress: () => void; secondary?: boolean; disabled?: boolean; loading?: boolean; danger?: boolean;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} style={({ pressed }) => [
      styles.button, secondary && styles.buttonSecondary, danger && styles.buttonDanger,
      (disabled || loading) && styles.buttonDisabled, pressed && !(disabled || loading) && styles.buttonPressed,
    ]}>
      {loading ? <ActivityIndicator size="small" color={secondary ? C.text : C.bg} /> : <Text style={[styles.buttonText, secondary && styles.buttonTextSecondary, danger && styles.buttonTextDanger]}>{title}</Text>}
    </Pressable>
  );
}

function Field({ label, value, onChangeText, placeholder, secure = false, multiline = false, keyboardType = 'default' }: {
  label: string; value: string; onChangeText: (value: string) => void; placeholder?: string;
  secure?: boolean; multiline?: boolean; keyboardType?: 'default' | 'email-address' | 'numeric';
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        secureTextEntry={secure}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        autoCorrect={false}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.inputMultiline]}
      />
    </View>
  );
}

function Panel({ children, style }: { children: React.ReactNode; style?: any }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}
function SectionHeading({ title, subtitle, action, onAction }: { title: string; subtitle?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.flexOne}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {action && onAction ? <Pressable onPress={onAction}><Text style={styles.linkText}>{action}</Text></Pressable> : null}
    </View>
  );
}
function Metric({ label, value, accent = false }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, accent && { color: C.gold }]} numberOfLines={1}>{String(value)}</Text>
    </View>
  );
}
function EmptyState({ title, message }: { title: string; message: string }) {
  return <Panel style={styles.emptyState}><Text style={styles.emptyMark}>✦</Text><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.mutedText}>{message}</Text></Panel>;
}

function RecordCard({ item, index, action, actionTitle, actionDisabled = false }: {
  item: any; index: number; action?: () => void; actionTitle?: string; actionDisabled?: boolean;
}) {
  const object = safeObject(item);
  const title = pickText(object, ['name', 'title', 'label', 'username', 'email', 'id'], 'Element ' + (index + 1));
  const subtitle = pickText(object, ['description', 'subtitle', 'category', 'status', 'reason'], '');
  const pairs = Object.entries(object).filter(([key, value]) =>
    !['name', 'title', 'label', 'username', 'email', 'id', 'description', 'subtitle', 'category', 'status', 'reason', 'image', 'image_url', 'image_data', 'image_data_url'].includes(key) &&
    (typeof value !== 'object' || value === null)
  ).slice(0, 4);
  return (
    <Panel style={styles.recordCard}>
      <View style={styles.recordHeader}>
        <View style={styles.recordIcon}><Text style={styles.recordIconText}>{String(title).slice(0, 1).toUpperCase()}</Text></View>
        <View style={styles.flexOne}>
          <Text style={styles.recordTitle} numberOfLines={2}>{title}</Text>
          {subtitle ? <Text style={styles.recordSubtitle} numberOfLines={2}>{subtitle}</Text> : null}
        </View>
      </View>
      {pairs.length ? <View style={styles.recordFacts}>{pairs.map(([key, value]) => (
        <View key={key} style={styles.recordFact}><Text style={styles.recordFactLabel}>{titleFromKey(key)}</Text><Text style={styles.recordFactValue}>{displayValue(value)}</Text></View>
      ))}</View> : null}
      {action && actionTitle ? <PrimaryButton title={actionTitle} onPress={action} disabled={actionDisabled} /> : null}
    </Panel>
  );
}

function JsonSummary({ value, depth = 0 }: { value: any; depth?: number }) {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) {
    if (!value.length) return <Text style={styles.mutedText}>Brak danych.</Text>;
    return <View style={{ gap: 9 }}>{value.slice(0, 30).map((item, index) => (
      <RecordCard key={String(item?.id ?? item?.name ?? index)} item={item} index={index} />
    ))}{value.length > 30 ? <Text style={styles.mutedText}>Wyświetlono 30 z {value.length} elementów.</Text> : null}</View>;
  }
  if (typeof value !== 'object') return <Text style={styles.bodyText}>{displayValue(value)}</Text>;
  const entries = Object.entries(value).filter(([key]) => !['image', 'image_url', 'image_data', 'image_data_url', 'password', 'token', 'secret'].includes(key));
  return (
    <View style={{ gap: 8 }}>
      {entries.slice(0, 24).map(([key, child]) => {
        if (child === null || child === undefined || typeof child !== 'object') {
          return <View key={key} style={styles.keyValue}><Text style={styles.keyLabel}>{titleFromKey(key)}</Text><Text style={styles.keyValueText}>{displayValue(child)}</Text></View>;
        }
        if (Array.isArray(child)) {
          return <View key={key} style={styles.nestedGroup}><Text style={styles.nestedTitle}>{titleFromKey(key)} · {child.length}</Text><JsonSummary value={child} depth={depth + 1} /></View>;
        }
        return <View key={key} style={styles.nestedGroup}><Text style={styles.nestedTitle}>{titleFromKey(key)}</Text><JsonSummary value={child} depth={depth + 1} /></View>;
      })}
      {entries.length > 24 ? <Text style={styles.mutedText}>Pozostałe pola ukryto.</Text> : null}
    </View>
  );
}

export default function App() {
  const { width: windowWidth } = useWindowDimensions();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [section, setSection] = useState('missions');
  const [booting, setBooting] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [moduleLoading, setModuleLoading] = useState(false);
  const [moduleError, setModuleError] = useState('');
  const [moduleBundle, setModuleBundle] = useState<Bundle | null>(null);
  const [homeStats, setHomeStats] = useState<any>(null);
  const [screenLock, setScreenLock] = useState<ScreenLock | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [testerCurrentPassword, setTesterCurrentPassword] = useState('');
  const [testerPassword, setTesterPassword] = useState('');
  const [testerPasswordAgain, setTesterPasswordAgain] = useState('');
  const [marketEditId, setMarketEditId] = useState('');
  const [marketName, setMarketName] = useState('');
  const [marketDescription, setMarketDescription] = useState('');
  const [marketCategory, setMarketCategory] = useState('pin');
  const [marketRarity, setMarketRarity] = useState('common');
  const [marketPrice, setMarketPrice] = useState('100');
  const [marketEmoji, setMarketEmoji] = useState('✨');
  const [marketOfferType, setMarketOfferType] = useState('standard');
  const [marketFeatured, setMarketFeatured] = useState(false);
  const [marketImageUrl, setMarketImageUrl] = useState<string | null>(null);
  const [marketStartsAt, setMarketStartsAt] = useState('');
  const [marketEndsAt, setMarketEndsAt] = useState('');
  const [marketBonusConfig, setMarketBonusConfig] = useState('{}');
  const [adminTesterEmail, setAdminTesterEmail] = useState('');
  const [adminTesterName, setAdminTesterName] = useState('');
  const [adminBcUsername, setAdminBcUsername] = useState('');
  const [adminBcAmount, setAdminBcAmount] = useState('');
  const [adminBcReason, setAdminBcReason] = useState('');
  const [adminJsonAction, setAdminJsonAction] = useState('');
  const [lockEnabled, setLockEnabled] = useState(false);
  const [lockHeading, setLockHeading] = useState('Wrócimy wkrótce');
  const [lockMessage, setLockMessage] = useState('Aplikacja jest obecnie aktualizowana.');
  const [lockEndsAt, setLockEndsAt] = useState(new Date(Date.now() + 86400000).toISOString());
  const [lockImage, setLockImage] = useState<string | null>(null);
  const [adminJsonPayload, setAdminJsonPayload] = useState('{}');
  const [actionBusy, setActionBusy] = useState(false);
  const [editorLoading, setEditorLoading] = useState(false);
  const [editorSaving, setEditorSaving] = useState(false);
  const [editorPath, setEditorPath] = useState('/native-home');
  const [editorSavedJson, setEditorSavedJson] = useState('{}');
  const [editorElements, setEditorElements] = useState<Record<string, EditorElement>>({});
  const editorElementsRef = useRef<Record<string, EditorElement>>(editorElements);
  editorElementsRef.current = editorElements;
  const [editorSelectedId, setEditorSelectedId] = useState('');
  const [editorVerticalGuide, setEditorVerticalGuide] = useState(false);
  const [editorHorizontalGuide, setEditorHorizontalGuide] = useState(false);
  const [editorMessage, setEditorMessage] = useState('');
  const [homeBuilderElements, setHomeBuilderElements] = useState<Record<string, EditorElement>>({});
  const [homeBuilderVisibility, setHomeBuilderVisibility] = useState<Record<string, boolean>>({});
  const [moduleBuilderDocuments, setModuleBuilderDocuments] = useState<Record<string, Record<string, EditorElement>>>({});
  const [moduleBuilderVisibility, setModuleBuilderVisibility] = useState<Record<string, Record<string, boolean>>>({});
  const [clockNow, setClockNow] = useState(Date.now());
  const dragStart = useRef<{ id: string; x: number; y: number }>({ id: '', x: 0, y: 0 });
  const resizeStart = useRef<{ id: string; width: number; height: number }>({ id: '', width: 0, height: 0 });
  const canvasWidth = Math.max(240, Math.min(windowWidth - 32, 520));
  const canvasHeight = Math.min(1400, Object.values(editorElements).reduce((max, item) => {
    const created = item.created;
    return created && !item.deleted
      ? Math.max(max, Number(created.y || 0) + Number(created.height || 60) + 48)
      : max;
  }, 620));
  const editorDirty = JSON.stringify(editorElements) !== editorSavedJson;

  const visibleModules = useMemo(() => MODULES.filter((module) =>
    (!module.adminOnly || me?.isAdmin) && (!module.testerOnly || me?.isTester)
  ), [me?.isAdmin, me?.isTester]);
  const activeModule = useMemo(() => MODULES.find((module) => module.id === section), [section]);

  const refreshMe = useCallback(async () => {
    const result = await api('/api/me');
    setMe(result as MeResponse);
    if (result.authenticated && result.isTester) {
      const lock = await api('/api/screen-lock').catch(() => ({ enabled: false }));
      setScreenLock(lock.enabled ? lock : null);
    } else {
      setScreenLock(null);
    }
    return result as MeResponse;
  }, []);

  const loadHomeStats = useCallback(async () => {
    try {
      const [progress, wallet] = await Promise.all([
        api('/api/missions/progress'),
        api('/api/wallet'),
      ]);
      setHomeStats({ progress, wallet });
    } catch {
      setHomeStats(null);
    }
  }, []);

  const loadHomeBuilder = useCallback(async () => {
    try {
      const result = await api('/api/site-builder?path=%2Fnative-home');
      setHomeBuilderElements(safeObject(result.document?.elements) as Record<string, EditorElement>);
      setHomeBuilderVisibility({});
    } catch {
      setHomeBuilderElements({});
      setHomeBuilderVisibility({});
    }
  }, []);

  const loadSection = useCallback(async (id: string) => {
    const definition = MODULES.find((module) => module.id === id);
    if (!definition) return;
    setModuleLoading(true);
    setModuleError('');
    try {
      const data = await api(definition.route);
      const bundle: Bundle = { data };
      if (id === 'admin-screen-lock') {
        const config = safeObject(data?.config);
        setLockEnabled(config.enabled === true);
        setLockHeading(String(config.heading || 'Wrócimy wkrótce'));
        setLockMessage(String(config.message || 'Aplikacja jest obecnie aktualizowana.'));
        setLockEndsAt(new Date(config.ends_at || Date.now() + 86400000).toISOString());
        setLockImage(typeof config.image_data_url === 'string' ? config.image_data_url : null);
      }
      if (id === 'admin-rewards') {
        setAdminJsonPayload(JSON.stringify(data?.config ?? {}, null, 2));
      }
      if (id === 'missions' || id === 'achievements') {
        bundle.catalog = await api('/api/native/catalog');
      }
      if (id === 'seasons') {
        const [tasks, cosmetics, ended] = await Promise.all([
          api('/api/seasons/tasks'), api('/api/seasons/cosmetics'), api('/api/seasons/ended'),
        ]);
        bundle.tasks = tasks;
        bundle.cosmetics = cosmetics;
        bundle.ended = ended;
      }
      setModuleBundle(bundle);
      const nativeEditorPath = MODULE_EDITOR_PATHS[id];
      if (nativeEditorPath) {
        void api('/api/site-builder?path=' + encodeURIComponent(nativeEditorPath))
          .then((builderResult) => {
            setModuleBuilderDocuments((current) => ({
              ...current,
              [nativeEditorPath]: safeObject(builderResult.document?.elements) as Record<string, EditorElement>,
            }));
          })
          .catch(() => {
            setModuleBuilderDocuments((current) => ({ ...current, [nativeEditorPath]: {} }));
          });
      }
    } catch (error) {
      setModuleBundle(null);
      setModuleError(error instanceof Error ? error.message : 'Nie udało się pobrać danych.');
    } finally {
      setModuleLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const start = async () => {
      try {
        const result = await refreshMe();
        if (result.authenticated) {
          await Promise.all([loadHomeStats(), loadHomeBuilder()]);
          if (result.mustChangePassword) setScreen('password');
          else setScreen('home');
        } else {
          setScreen('login');
        }
      } catch {
        setScreen('login');
      } finally {
        if (mounted) setBooting(false);
      }
    };
    void start();
    return () => { mounted = false; };
  }, [loadHomeStats, loadHomeBuilder, refreshMe]);

  useEffect(() => {
    const timer = setInterval(() => setClockNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (screen === 'module' && me?.authenticated) void loadSection(section);
  }, [screen, section, me?.authenticated, loadSection]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (menuOpen) { setMenuOpen(false); return true; }
      if (screen === 'editor') { leaveEditor(); return true; }
      if (screen === 'module') { setScreen('home'); return true; }
      if (screen === 'signup') { setScreen('login'); return true; }
      return false;
    });
    return () => subscription.remove();
  }, [menuOpen, screen, editorDirty, editorSaving, editorElements, editorPath]);

  const openModule = (id: string) => {
    setSection(id);
    setScreen('module');
    setMenuOpen(false);
  };

  const refreshAll = async () => {
    setRefreshing(true);
    try {
      await refreshMe();
      await Promise.all([loadHomeStats(), loadHomeBuilder()]);
      if (screen === 'module') await loadSection(section);
    } catch (error) {
      Alert.alert('Odświeżanie', error instanceof Error ? error.message : 'Nie udało się odświeżyć danych.');
    } finally {
      setRefreshing(false);
    }
  };

  const performAction = async (path: string, method: string, payload: any, success: string, reload = true) => {
    setActionBusy(true);
    try {
      await api(path, method, payload);
      if (reload && screen === 'module') await loadSection(section);
      await refreshMe();
      await loadHomeStats();
      Alert.alert('Gotowe', success);
    } catch (error) {
      Alert.alert('Nie udało się wykonać operacji', error instanceof Error ? error.message : 'Spróbuj ponownie.');
    } finally {
      setActionBusy(false);
    }
  };

  const signIn = async () => {
    setAuthBusy(true); setAuthError('');
    try {
      const result = await authClient.signIn.email({ email: authEmail.trim(), password: authPassword });
      if (result.error) throw new Error(result.error.message || 'Nie udało się zalogować.');
      setAuthPassword('');
      const current = await refreshMe();
      if (!current.authenticated) throw new Error('Serwer nie potwierdził zalogowania.');
      await Promise.all([loadHomeStats(), loadHomeBuilder()]);
      setScreen(current.mustChangePassword ? 'password' : 'home');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Nie udało się zalogować.');
    } finally {
      setAuthBusy(false);
    }
  };

  const signUp = async () => {
    setAuthBusy(true); setAuthError('');
    try {
      const result = await authClient.signUp.email({
        name: authName.trim(), email: authEmail.trim(), password: authPassword,
      });
      if (result.error) throw new Error(result.error.message || 'Rejestracja jest niedostępna.');
      const current = await refreshMe();
      if (current.authenticated) {
        await Promise.all([loadHomeStats(), loadHomeBuilder()]);
        setScreen(current.mustChangePassword ? 'password' : 'home');
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Nie udało się utworzyć konta.');
    } finally {
      setAuthBusy(false);
    }
  };

  const signOut = async () => {
    try {
      await authClient.signOut();
      setMe({ authenticated: false });
      setScreen('login');
      setMenuOpen(false);
      setScreenLock(null);
    } catch (error) {
      Alert.alert('Wylogowanie', error instanceof Error ? error.message : 'Nie udało się wylogować.');
    }
  };

  const submitTesterPassword = async () => {
    if (!testerCurrentPassword || testerPassword.length < 8 || testerPassword !== testerPasswordAgain) {
      Alert.alert('Nieprawidłowe hasło', 'Wpisz dwa identyczne hasła o długości co najmniej 8 znaków.');
      return;
    }
    setActionBusy(true);
    try {
      await api('/api/auth/change-password', 'POST', { currentPassword: testerCurrentPassword, newPassword: testerPassword, revokeOtherSessions: true });
      await api('/api/tester/password', 'POST', { changed: true });
      setTesterCurrentPassword(''); setTesterPassword(''); setTesterPasswordAgain('');
      const current = await refreshMe();
      if (current.authenticated) {
        await Promise.all([loadHomeStats(), loadHomeBuilder()]);
        setScreen('home');
      }
      Alert.alert('Hasło zmienione', 'Możesz już korzystać z BrawlDaily.');
    } catch (error) {
      Alert.alert('Zmiana hasła', error instanceof Error ? error.message : 'Nie udało się zmienić hasła.');
    } finally {
      setActionBusy(false);
    }
  };

  const chooseImage = async (): Promise<string | null> => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Dostęp do zdjęć', 'Zezwól aplikacji na dostęp do zdjęć, aby wybrać grafikę.');
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: false, quality: 0.82, base64: true,
    });
    if (result.canceled || !result.assets[0]?.base64) return null;
    const asset = result.assets[0];
    const mime = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
    return 'data:' + mime + ';base64,' + asset.base64;
  };

  const loadEditor = async (path: string = editorPath) => {
    if (!me?.isAdmin) {
      Alert.alert('Edytor Strony', 'Dostęp do edytora mają wyłącznie administratorzy.');
      return;
    }
    if (editorSaving) {
      Alert.alert('Edytor Strony', 'Poczekaj na zakończenie zapisywania zmian.');
      return;
    }
    setEditorLoading(true);
    setEditorMessage('');
    try {
      const result = await api('/api/site-builder?path=' + encodeURIComponent(path));
      const elements = safeObject(result.document?.elements) as Record<string, EditorElement>;
      const snapshot = JSON.stringify(elements);
      setEditorPath(path);
      setEditorElements(elements);
      setEditorSavedJson(snapshot);
      setEditorSelectedId('');
      setEditorVerticalGuide(false);
      setEditorHorizontalGuide(false);
      setScreen('editor');
    } catch (error) {
      Alert.alert('Edytor Strony', error instanceof Error ? error.message : 'Nie udało się wczytać wybranej sekcji.');
    } finally {
      setEditorLoading(false);
    }
  };

  const updateEditor = (id: string, patch: Partial<EditorElement>, createdPatch?: Record<string, any>, stylePatch?: Record<string, string>) => {
    setEditorElements((current) => {
      const existing = current[id] || {};
      return {
        ...current,
        [id]: {
          ...existing,
          ...patch,
          ...(createdPatch ? { created: { ...(existing.created || { type: 'text', x: 24, y: 24, width: 220, height: 72 }), ...createdPatch } } : {}),
          ...(stylePatch ? { style: { ...(existing.style || {}), ...stylePatch } } : {}),
        },
      };
    });
  };

  const addEditorElement = (type: 'text' | 'button' | 'panel' | 'shape' | 'image', image: string | null = null) => {
    const id = 'builder:' + Date.now() + '-' + Math.floor(Math.random() * 9999);
    const visibleCount = Object.values(editorElements).filter((item) => item.created && !item.deleted).length;
    const created: any = {
      type,
      text: type === 'button' ? 'Nowy przycisk' : type === 'image' || type === 'shape' ? '' : 'Nowy element',
      x: 26,
      y: Math.min(900, 30 + (visibleCount % 8) * 82),
      width: type === 'button' ? 190 : 220,
      height: type === 'panel' ? 120 : type === 'shape' ? 90 : 68,
      image,
      href: '',
    };
    setEditorElements((current) => ({
      ...current,
      [id]: {
        created,
        text: created.text,
        style: {
          color: '#FFFFFF',
          backgroundColor: type === 'button' ? '#315FCB' : '#221B2E',
          fontSize: '16',
          borderRadius: '14',
          padding: '10',
        },
      },
    }));
    setEditorSelectedId(id);
  };

  const saveEditor = async (): Promise<boolean> => {
    if (!me?.isAdmin) {
      setEditorMessage('Brak uprawnień administratora. Zmiany nie zostały zapisane.');
      return false;
    }
    if (editorSaving) return false;

    const snapshot = JSON.stringify(editorElements);
    setEditorSaving(true);
    setEditorMessage('Zapisywanie zmian w bazie BrawlDaily…');
    try {
      const result = await api('/api/site-builder', 'POST', {
        path: editorPath,
        document: { elements: JSON.parse(snapshot) },
      });
      setEditorSavedJson(snapshot);
      const hasNewerChanges = JSON.stringify(editorElementsRef.current) !== snapshot;
      setEditorMessage(hasNewerChanges
        ? 'Zapisano poprzednią wersję. Nowsze zmiany nadal czekają na zapis.'
        : 'Zapisano ' + String(result.count ?? Object.keys(editorElements).length) + ' elementów · ' + (EDITOR_PAGES.find((page) => page.path === editorPath)?.label || editorPath) + '.');
      if (editorPath === '/native-home') await loadHomeBuilder();
      return !hasNewerChanges;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Nie udało się zapisać zmian.';
      setEditorMessage('Błąd zapisu: ' + message);
      Alert.alert('Nie udało się zapisać', message);
      return false;
    } finally {
      setEditorSaving(false);
    }
  };

  const changeEditorPage = (nextPath: string) => {
    if (nextPath === editorPath || editorLoading || editorSaving) return;
    if (!editorDirty) {
      void loadEditor(nextPath);
      return;
    }
    Alert.alert(
      'Niezapisane zmiany',
      'Na bieżącej planszy są niezapisane zmiany. Zapisz je przed przejściem do kolejnego ekranu albo świadomie je odrzuć.',
      [
        { text: 'Wróć do edycji', style: 'cancel' },
        { text: 'Odrzuć i przejdź', style: 'destructive', onPress: () => void loadEditor(nextPath) },
        { text: 'Zapisz i przejdź', onPress: () => { void saveEditor().then((saved) => { if (saved) void loadEditor(nextPath); }); } },
      ],
    );
  };

  const refreshEditor = () => {
    if (editorLoading || editorSaving) return;
    if (!editorDirty) {
      void loadEditor(editorPath);
      return;
    }
    Alert.alert(
      'Niezapisane zmiany',
      'Odświeżenie zastąpi niezapisane zmiany wersją z serwera.',
      [
        { text: 'Anuluj', style: 'cancel' },
        { text: 'Odrzuć i odśwież', style: 'destructive', onPress: () => void loadEditor(editorPath) },
        { text: 'Zapisz', onPress: () => { void saveEditor(); } },
      ],
    );
  };

  const leaveEditor = () => {
    if (editorSaving) {
      Alert.alert('Zapisywanie', 'Poczekaj na zakończenie zapisywania zmian.');
      return;
    }
    if (!editorDirty) {
      setScreen('home');
      return;
    }
    Alert.alert(
      'Niezapisane zmiany',
      'Czy zapisać zmiany przed opuszczeniem Edytora Strony?',
      [
        { text: 'Wróć do edycji', style: 'cancel' },
        { text: 'Odrzuć zmiany', style: 'destructive', onPress: () => setScreen('home') },
        { text: 'Zapisz i wyjdź', onPress: () => { void saveEditor().then((saved) => { if (saved) setScreen('home'); }); } },
      ],
    );
  };

  const openBuilderDestination = (href: string): boolean => {
    const destination = href.trim();
    if (!destination) return false;
    const normalized = destination.replace(/^\/+/, '');
    const module = MODULES.find((item) =>
      item.id === normalized ||
      item.route === destination ||
      item.route === '/' + normalized
    );
    if (module) {
      if ((module.adminOnly && !me?.isAdmin) || (module.testerOnly && !me?.isTester)) {
        Alert.alert('Brak dostępu', 'To miejsce jest niedostępne dla tego konta.');
        return true;
      }
      openModule(module.id);
      return true;
    }
    if (/^https:\/\//i.test(destination)) {
      void Linking.openURL(destination).catch(() => Alert.alert('Link', 'Nie udało się otworzyć tego adresu.'));
      return true;
    }
    Alert.alert('Nieobsługiwany adres', 'Wpisz identyfikator modułu, ścieżkę modułu lub bezpieczny adres HTTPS.');
    return true;
  };

  const runEditorAction = (id: string) => {
    const element = editorElements[id];
    if (!element) return;
    if (element.action && element.targetId) {
      const targetId = element.targetId;
      setEditorElements((current) => {
        const target = current[targetId];
        if (!target || target.deleted) return current;
        const hidden = element.action === 'close'
          ? true
          : element.action === 'open'
            ? false
            : !target.hidden;
        return { ...current, [targetId]: { ...target, hidden } };
      });
    } else {
      const href = element.created?.href || element.href || '';
      if (href) openBuilderDestination(href);
    }
    setEditorSelectedId('');
  };

  const runHomeBuilderAction = (id: string, element: EditorElement) => {
    if (element.action && element.targetId) {
      const targetId = element.targetId;
      setHomeBuilderVisibility((current) => {
        const target = homeBuilderElements[targetId];
        if (!target || target.deleted) return current;
        const currentlyHidden = current[targetId] ?? target.hidden === true;
        const hidden = element.action === 'close'
          ? true
          : element.action === 'open'
            ? false
            : !currentlyHidden;
        return { ...current, [targetId]: hidden };
      });
      return;
    }
    const href = element.created?.href || element.href || '';
    if (href) openBuilderDestination(href);
  };

  const runModuleBuilderAction = (path: string, id: string, element: EditorElement) => {
    if (element.action && element.targetId) {
      const targetId = element.targetId;
      setModuleBuilderVisibility((current) => {
        const target = moduleBuilderDocuments[path]?.[targetId];
        if (!target || target.deleted) return current;
        const pageVisibility = current[path] || {};
        const currentlyHidden = pageVisibility[targetId] ?? target.hidden === true;
        const hidden = element.action === 'close'
          ? true
          : element.action === 'open'
            ? false
            : !currentlyHidden;
        return { ...current, [path]: { ...pageVisibility, [targetId]: hidden } };
      });
      return;
    }
    const href = element.created?.href || element.href || '';
    if (href) openBuilderDestination(href);
  };

  const renderAuth = () => (
    <KeyboardAvoidingView style={styles.authWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
        <View style={styles.brandIcon}><Text style={styles.brandStar}>★</Text></View>
        <Text style={styles.brandKicker}>BRAWL DAILY</Text>
        <Text style={styles.authTitle}>{screen === 'signup' ? 'Utwórz konto' : 'Witaj ponownie'}</Text>
        <Text style={styles.authSubtitle}>Twoje postępy, nagrody i społeczność w jednym miejscu.</Text>
        <Panel style={styles.authPanel}>
          {screen === 'signup' ? <Field label="Nazwa użytkownika" value={authName} onChangeText={setAuthName} placeholder="Twoja nazwa" /> : null}
          <Field label="Adres e-mail" value={authEmail} onChangeText={setAuthEmail} placeholder="nazwa@email.com" keyboardType="email-address" />
          <Field label="Hasło" value={authPassword} onChangeText={setAuthPassword} placeholder="Wpisz hasło" secure />
          {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
          <PrimaryButton title={authBusy ? 'Logowanie…' : screen === 'signup' ? 'Zarejestruj się' : 'Zaloguj się'} onPress={() => void (screen === 'signup' ? signUp() : signIn())} disabled={!authEmail.trim() || authPassword.length < 8 || authBusy || (screen === 'signup' && !authName.trim())} loading={authBusy} />
          <PrimaryButton title={screen === 'signup' ? 'Mam już konto' : 'Utwórz konto'} secondary onPress={() => { setAuthError(''); setScreen(screen === 'signup' ? 'login' : 'signup'); }} />
        </Panel>
        <Text style={styles.authFootnote}>Dane konta i postępy są synchronizowane z serwerem BrawlDaily.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  const renderPasswordChange = () => (
    <KeyboardAvoidingView style={styles.authWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
        <View style={styles.brandIcon}><Text style={styles.brandStar}>🔐</Text></View>
        <Text style={styles.authTitle}>Zmień hasło testera</Text>
        <Text style={styles.authSubtitle}>To konto ma hasło tymczasowe. Ustaw własne hasło, aby przejść dalej do BrawlDaily.</Text>
        <Panel style={styles.authPanel}>
          <Field label="Obecne hasło" value={testerCurrentPassword} onChangeText={setTesterCurrentPassword} placeholder="Hasło tymczasowe" secure />
          <Field label="Nowe hasło" value={testerPassword} onChangeText={setTesterPassword} placeholder="Minimum 8 znaków" secure />
          <Field label="Powtórz nowe hasło" value={testerPasswordAgain} onChangeText={setTesterPasswordAgain} placeholder="Wpisz ponownie nowe hasło" secure />
          <PrimaryButton title="Zapisz nowe hasło i kontynuuj" onPress={() => void submitTesterPassword()} disabled={!testerCurrentPassword || testerPassword.length < 8 || testerPassword !== testerPasswordAgain || actionBusy} loading={actionBusy} />
        </Panel>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <Pressable style={styles.brandButton} onPress={() => { setScreen('home'); setMenuOpen(false); }}>
        <View style={styles.miniBrand}><Text style={styles.miniBrandText}>★</Text></View>
        <View><Text style={styles.headerBrand}>BRAWL DAILY</Text><Text style={styles.headerCaption}>NATIVE APP</Text></View>
      </Pressable>
      <View style={styles.headerRight}>
        <View style={styles.balancePill}><Text style={styles.balanceIcon}>◈</Text><Text style={styles.balanceText}>{Number(me?.balance ?? 0).toLocaleString('pl-PL')}</Text></View>
        <Pressable style={[styles.menuButton, menuOpen && styles.menuButtonActive]} onPress={() => setMenuOpen((value) => !value)}>
          <Text style={styles.menuButtonText}>{menuOpen ? '×' : '•••'}</Text>
        </Pressable>
      </View>
    </View>
  );

  const renderMenu = () => menuOpen ? (
    <Panel style={styles.menuPanel}>
      <View style={styles.menuTop}>
        <View><Text style={styles.menuTitle}>Menu aplikacji</Text><Text style={styles.mutedText}>{me?.user?.name || me?.user?.email}</Text></View>
        <Pressable onPress={() => setMenuOpen(false)}><Text style={styles.closeText}>✕</Text></Pressable>
      </View>
      <ScrollView style={{ maxHeight: 420 }} nestedScrollEnabled>
        {visibleModules.map((module) => (
          <Pressable key={module.id} style={styles.menuItem} onPress={() => openModule(module.id)}>
            <Text style={styles.menuItemIcon}>{module.icon}</Text>
            <View style={styles.flexOne}><Text style={styles.menuItemTitle}>{module.title}</Text><Text style={styles.menuItemSubtitle}>{module.description}</Text></View>
            <Text style={styles.menuChevron}>›</Text>
          </Pressable>
        ))}
        {me?.isAdmin ? <Pressable style={styles.menuItem} onPress={() => void loadEditor('/native-home')}>
          <Text style={styles.menuItemIcon}>🧩</Text><View style={styles.flexOne}><Text style={styles.menuItemTitle}>Edytor Strony</Text><Text style={styles.menuItemSubtitle}>Edytuj elementy wszystkich ekranów aplikacji.</Text></View><Text style={styles.menuChevron}>›</Text>
        </Pressable> : null}
        <Pressable style={styles.menuItem} onPress={() => void signOut()}>
          <Text style={styles.menuItemIcon}>↪</Text><View style={styles.flexOne}><Text style={styles.menuItemTitle}>Wyloguj</Text><Text style={styles.menuItemSubtitle}>Zakończ bieżącą sesję.</Text></View><Text style={styles.menuChevron}>›</Text>
        </Pressable>
      </ScrollView>
    </Panel>
  ) : null;

  const renderBuilderCanvas = (
    elements: Record<string, EditorElement>,
    visibility: Record<string, boolean>,
    onAction: (id: string, element: EditorElement) => void,
  ) => {
    const visibleEntries = Object.entries(elements).filter(([id, item]) =>
      !!item.created && !item.deleted && !(visibility[id] ?? (item.hidden === true))
    );
    if (!visibleEntries.length) return null;
    const canvasHeight = Math.max(160, Math.min(1000, visibleEntries.reduce((max, [, item]) => {
      const created = item.created;
      return created
        ? Math.max(max, Number(created.y || 0) + Number(created.height || 60) + 28)
        : max;
    }, 160)));

    return (
      <View style={[styles.homeBuilderCanvas, { width: canvasWidth, height: canvasHeight }]}>
        {visibleEntries.map(([id, item]) => {
          const created = item.created!;
          const width = Math.max(24, Math.min(canvasWidth, Number(created.width || 180)));
          const height = Math.max(24, Math.min(1000, Number(created.height || 60)));
          const backgroundColor = item.style?.backgroundColor ||
            (created.type === 'button' ? '#315FCB' : created.type === 'panel' || created.type === 'shape' ? '#221B2E' : 'transparent');
          const textValue = item.countdown
            ? String(created.text || item.text || 'Odliczanie') + '\\n' + formatCountdown(item.countdownEnd, clockNow)
            : String(created.text || item.text || (created.type === 'shape' ? '' : 'Element'));
          return (
            <BuilderActionElement
              key={id}
              onPress={() => onAction(id, item)}
              openAnimation={item.openAnimation || 'fade'}
              clickAnimation={item.clickAnimation || 'press'}
              style={{
                position: 'absolute',
                left: Math.max(0, Math.min(canvasWidth - width, Number(created.x || 0))),
                top: Math.max(0, Number(created.y || 0)),
                width,
                height,
                borderRadius: Math.max(0, Math.min(48, Number(item.style?.borderRadius || 12))),
                backgroundColor,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                padding: 5,
              }}
            >
              {created.type === 'image' && (created.image || item.image)
                ? <Image source={{ uri: created.image || item.image }} style={styles.homeBuilderImage} resizeMode="cover" />
                : created.type === 'shape'
                  ? null
                  : <Text numberOfLines={4} style={{
                      color: item.style?.color || '#FFFFFF',
                      fontSize: Math.max(8, Math.min(48, Number(item.style?.fontSize || 16))),
                      fontWeight: created.type === 'button' ? '800' : '500',
                      textAlign: 'center',
                    }}>{textValue}</Text>}
            </BuilderActionElement>
          );
        })}
      </View>
    );
  };

  const renderHome = () => {
    const progress = safeObject(homeStats?.progress);
    const items = safeObject(progress.items);
    const missionCount = Object.keys(items).length;
    const balance = Number(me?.balance ?? homeStats?.wallet?.balance ?? 0);
    const profile = safeObject(me?.profile);
    return (
      <ScrollView style={styles.flex} contentContainerStyle={styles.screenContent} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refreshAll()} tintColor={C.gold} />}>
        <View style={styles.hero}>
          <View style={styles.heroTopLine}>
            <Text style={styles.heroKicker}>CENTRUM GRACZA</Text>
            <View style={styles.onlineTag}><View style={styles.onlineDot} /><Text style={styles.onlineText}>ONLINE</Text></View>
          </View>
          <Text style={styles.heroTitle}>Witaj, {me?.user?.name?.split(' ')[0] || 'Graczu'}!</Text>
          <Text style={styles.heroCopy}>Twój progres, misje i nagrody czekają na Ciebie.</Text>
          <View style={styles.heroStats}>
            <View style={styles.heroBalance}>
              <Text style={styles.heroStatLabel}>TWOJE BRAWLCOINS</Text>
              <Text style={styles.heroBalanceValue}>◈ {balance.toLocaleString('pl-PL')}</Text>
            </View>
            <View style={styles.heroStatMini}>
              <Text style={styles.heroStatLabel}>MISJE</Text>
              <Text style={styles.heroStatValue}>{missionCount}</Text>
            </View>
          </View>
        </View>

        {renderBuilderCanvas(homeBuilderElements, homeBuilderVisibility, runHomeBuilderAction)}

        <View style={styles.metricsGrid}>
          <Metric label="KONTO" value={me?.user?.name || 'Gracz'} />
          <Metric label="STATUS" value={me?.isAdmin ? 'Administrator' : me?.isTester ? 'Tester' : 'Gracz'} accent />
        </View>

        <SectionHeading title="Szybki dostęp" subtitle="Najważniejsze funkcje BrawlDaily" />
        <View style={styles.shortcutGrid}>
          {HOME_SHORTCUTS.map((id) => {
            const module = MODULES.find((item) => item.id === id)!;
            return (
              <Pressable key={id} style={({ pressed }) => [styles.shortcut, pressed && styles.buttonPressed]} onPress={() => openModule(id)}>
                <Text style={styles.shortcutIcon}>{module.icon}</Text>
                <Text style={styles.shortcutTitle}>{module.title}</Text>
                <Text style={styles.shortcutArrow}>Otwórz ›</Text>
              </Pressable>
            );
          })}
        </View>

        {me?.isAdmin ? (
          <Panel style={styles.adminBanner}>
            <View style={styles.adminBannerIcon}><Text style={{ fontSize: 24 }}>🛠️</Text></View>
            <View style={styles.flexOne}>
              <Text style={styles.adminBannerTitle}>Panel administratora</Text>
              <Text style={styles.mutedText}>Zarządzaj BrawlDaily i edytuj ekran główny.</Text>
            </View>
            <PrimaryButton title="Otwórz" onPress={() => openModule('admin')} />
            <PrimaryButton title="Edytor" secondary onPress={() => void loadEditor('/native-home')} />
          </Panel>
        ) : null}

        <SectionHeading title="Twoje konto" subtitle="Bieżąca sesja i synchronizacja" />
        <Panel>
          <View style={styles.accountRow}>
            <View style={styles.avatarLarge}><Text style={styles.avatarLargeText}>{(me?.user?.name || 'G').slice(0, 1).toUpperCase()}</Text></View>
            <View style={styles.flexOne}>
              <Text style={styles.accountName}>{me?.user?.name}</Text>
              <Text style={styles.mutedText}>{me?.user?.email}</Text>
            </View>
            <View style={styles.goodBadge}><Text style={styles.goodBadgeText}>AKTYWNE</Text></View>
          </View>
          <View style={styles.divider} />
          <View style={styles.profileFacts}>
            <Text style={styles.mutedText}>Nazwa profilu</Text>
            <Text style={styles.bodyText}>{pickText(profile, ['username', 'display_name'], me?.user?.name || '—')}</Text>
          </View>
          <PrimaryButton title="Otwórz profil" secondary onPress={() => openModule('profile')} />
        </Panel>
      </ScrollView>
    );
  };

  const renderMissions = (data: any, catalog: any) => {
    const missions = asArray(catalog?.missions);
    const progress = safeObject(data?.items);
    if (!missions.length) return <JsonSummary value={data} />;
    return (
      <View style={{ gap: 10 }}>
        <View style={styles.metricsGrid}><Metric label="DOSTĘPNE ZADANIA" value={missions.length} /><Metric label="SYNCHRONIZACJA" value={pickText(data?.sync, ['status'], 'Gotowe')} accent /></View>
        {missions.map((mission, index) => {
          const id = String(mission.id);
          const state = safeObject(progress[id]);
          const stateName = String(state.state || state.status || 'idle');
          const canClaim = stateName === 'ready';
          const status = stateName === 'ready' ? 'Gotowa do odbioru'
            : stateName === 'claimed' ? 'Odebrana'
            : stateName === 'locked' ? 'Zablokowana'
            : stateName === 'needs_link' ? 'Wymaga połączenia konta'
            : stateName === 'inactive' ? 'Nieaktywna'
            : stateName === 'unavailable' ? 'Niedostępna'
            : stateName === 'in_progress' ? 'W trakcie'
            : 'Oczekuje';
          return <RecordCard key={id} item={{ ...mission, status, current: state.value, target: state.target, reward: state.bc ?? mission.bc ?? mission.reward }} index={index}
            action={() => void performAction('/api/missions/' + encodeURIComponent(id) + '/claim', 'POST', {}, 'Nagroda za misję została odebrana.')}
            actionTitle={canClaim ? 'Odbierz nagrodę' : stateName === 'claimed' ? 'Odebrano' : status} actionDisabled={!canClaim || actionBusy} />;
        })}
      </View>
    );
  };

  const renderAchievements = (data: any, catalog: any) => {
    const achievements = asArray(catalog?.achievements);
    const states = safeObject(data?.states);
    if (!achievements.length) return <JsonSummary value={data} />;
    return (
      <View style={{ gap: 10 }}>
        <View style={styles.metricsGrid}><Metric label="OSIĄGNIĘCIA" value={achievements.length} /><Metric label="ODKRYTE" value={Object.keys(states).length} accent /></View>
        {achievements.map((achievement, index) => {
          const rawState = states[String(achievement.id)];
          const state = safeObject(rawState);
          const stateName = typeof rawState === 'string' ? rawState : String(state.state || state.status || 'locked');
          const canClaim = stateName === 'unlocked' || state.canClaim === true || stateName === 'ready' || stateName === 'claimable';
          const claimed = stateName === 'claimed' || state.claimed === true;
          const status = claimed ? 'Odebrane' : canClaim ? 'Odblokowane · czeka na odbiór' : stateName === 'unavailable' ? 'Niedostępne' : 'Zablokowane';
          return <RecordCard key={String(achievement.id)} item={{ ...achievement, status, progress: state.progress, reward: state.reward ?? achievement.bc ?? achievement.reward }} index={index}
            action={() => void performAction('/api/achievements/' + encodeURIComponent(String(achievement.id)) + '/claim', 'POST', {}, 'Nagroda za osiągnięcie została odebrana.')}
            actionTitle={claimed ? 'Odebrano' : canClaim ? 'Odbierz nagrodę' : status} actionDisabled={!canClaim || claimed || actionBusy} />;
        })}
      </View>
    );
  };

  const renderMarket = (data: any) => {
    const items = asArray(data?.items);
    const bundles = asArray(data?.bundles);
    const collections = asArray(data?.collections);
    return (
      <View style={{ gap: 12 }}>
        <View style={styles.heroMini}><Text style={styles.heroStatLabel}>TWOJE SALDO</Text><Text style={styles.heroBalanceValue}>◈ {Number(data?.balance ?? me?.balance ?? 0).toLocaleString('pl-PL')}</Text><Text style={styles.heroCopy}>Wybieraj przedmioty, zestawy i uzupełniaj kolekcje.</Text></View>
        <SectionHeading title="Przedmioty" subtitle={items.length + ' dostępnych ofert'} />
        {items.length ? items.map((item, index) => <RecordCard key={String(item.id ?? index)} item={item} index={index}
          action={() => void performAction('/api/market', 'POST', { itemId: item.id }, 'Zakup został zrealizowany.')}
          actionTitle={item.owned ? 'W posiadaniu' : 'Kup za ' + displayValue(item.price) + ' BC'} actionDisabled={item.owned || actionBusy} />) : <EmptyState title="Brak ofert" message="W Market nie ma obecnie dostępnych przedmiotów." />}
        {bundles.length ? <><SectionHeading title="Zestawy" subtitle="Kilka przedmiotów w jednej ofercie" />{bundles.map((item, index) => <RecordCard key={String(item.id ?? index)} item={item} index={index} action={() => void performAction('/api/market', 'POST', { bundleId: item.id }, 'Zestaw został kupiony.')} actionTitle="Kup zestaw" actionDisabled={actionBusy || item.available === false} />)}</> : null}
        {collections.length ? <><SectionHeading title="Kolekcje" subtitle="Uzupełnij kolekcję i odbierz premię" />{collections.map((item, index) => <RecordCard key={String(item.id ?? index)} item={item} index={index} action={() => void performAction('/api/market/collections/claim', 'POST', { collectionId: item.id }, 'Nagroda za kolekcję została odebrana.')} actionTitle={item.claimed ? 'Odebrano' : 'Odbierz nagrodę'} actionDisabled={actionBusy || item.claimed || Number(item.ownedCount) < Number(item.totalCount)} />)}</> : null}
      </View>
    );
  };

  const renderSeasons = (data: any, tasks: any, cosmetics: any, ended: any) => {
    const seasonData = data?.season;
    const season = seasonData?.season;
    const levels = asArray(seasonData?.levels);
    const taskItems = asArray(tasks?.tasks);
    const cosmeticItems = asArray(cosmetics?.items);
    const endedSeason = ended?.season;
    const progressPercent = seasonData?.nextXp
      ? Math.max(0, Math.min(100, ((Number(seasonData.xp || 0) - Number(seasonData.currentXp || 0)) /
          Math.max(1, Number(seasonData.nextXp) - Number(seasonData.currentXp || 0))) * 100))
      : 100;
    return (
      <View style={{ gap: 12 }}>
        {season ? <Panel style={styles.seasonCard}>
          <Text style={styles.eyebrow}>SEZON BRAWLDAILY</Text>
          <Text style={styles.sectionTitle}>{season.name || 'Aktualny sezon'}</Text>
          <Text style={styles.bodyText}>{season.subtitle || 'Zdobywaj XP i odblokowuj kolejne poziomy.'}</Text>
          <View style={styles.metricsGrid}>
            <Metric label="POZIOM" value={seasonData.level || 1} accent />
            <Metric label="ŁĄCZNE XP" value={Number(seasonData.xp || 0).toLocaleString('pl-PL')} />
          </View>
          <View style={styles.progressTrack}><View style={[styles.progressFill, { width: (progressPercent + '%') as `${number}%` }]} /></View>
          <Text style={styles.mutedText}>{seasonData.nextXp ? 'Do następnego poziomu: ' + Math.max(0, Number(seasonData.nextXp) - Number(seasonData.xp || 0)) + ' XP' : 'Maksymalny poziom sezonu.'}</Text>
          <View style={styles.recordFacts}>
            <View style={styles.recordFact}><Text style={styles.recordFactLabel}>Koniec sezonu</Text><Text style={styles.recordFactValue}>{shortDate(season.ends_at)}</Text></View>
            <View style={styles.recordFact}><Text style={styles.recordFactLabel}>Ścieżka Premium</Text><Text style={styles.recordFactValue}>{seasonData.premium ? 'Aktywna' : 'Nieaktywna'}</Text></View>
          </View>
        </Panel> : <EmptyState title="Brak aktywnego sezonu" message="Nowy sezon pojawi się tutaj po publikacji." />}
        {levels.length ? <>
          <SectionHeading title="Nagrody karnetu" subtitle={levels.length + ' poziomów · ścieżka darmowa i Premium'} />
          {levels.slice(0, 60).map((level, index) => {
            const ready = Number(seasonData?.xp || 0) >= Number(level.xp_required || 0);
            const free = safeObject(level.free_reward);
            const premium = safeObject(level.premium_reward);
            const freeText = pickText(free, ['name'], free.type === 'brawlcoins' ? String(free.amount || 0) + ' BrawlCoins' : titleFromKey(String(free.type || 'Nagroda')));
            const premiumText = pickText(premium, ['name'], premium.type === 'brawlcoins' ? String(premium.amount || 0) + ' BrawlCoins' : titleFromKey(String(premium.type || 'Nagroda')));
            return <Panel key={'season-level-' + level.level} style={styles.levelCard}>
              <View style={styles.levelHeader}><Text style={styles.levelNumber}>POZIOM {level.level}</Text><Text style={styles.mutedText}>{Number(level.xp_required || 0).toLocaleString('pl-PL')} XP</Text></View>
              <View style={styles.levelReward}><Text style={styles.levelTrack}>DARMOWA</Text><Text style={styles.levelRewardName}>{freeText}</Text></View>
              <View style={styles.levelRewardPremium}><Text style={styles.levelTrackPremium}>PREMIUM</Text><Text style={styles.levelRewardName}>{premiumText}</Text></View>
              <View style={styles.levelActions}>
                <PrimaryButton title={level.freeClaimed ? 'Odebrano' : ready ? 'Odbierz darmową' : 'Zablokowana'} secondary onPress={() => void performAction('/api/seasons/rewards/claim', 'POST', { level: Number(level.level), track: 'free' }, 'Darmowa nagroda została odebrana.')} disabled={!ready || level.freeClaimed || actionBusy} />
                {seasonData.premium ? <PrimaryButton title={level.premiumClaimed ? 'Odebrano Premium' : ready ? 'Odbierz Premium' : 'Zablokowana'} onPress={() => void performAction('/api/seasons/rewards/claim', 'POST', { level: Number(level.level), track: 'premium' }, 'Nagroda Premium została odebrana.')} disabled={!ready || level.premiumClaimed || actionBusy} /> : null}
              </View>
            </Panel>;
          })}
        </> : null}
        {taskItems.length ? <>
          <SectionHeading title="Zadania sezonowe" subtitle="Wykonuj aktywności, aby zdobywać XP." />
          {taskItems.map((task, index) => <RecordCard key={String(task.id ?? index)} item={{ ...task, progress: String(task.progress ?? 0) + ' / ' + String(task.target_count ?? 0), status: task.claimed ? 'Odebrano' : task.locked ? 'Zablokowane' : task.complete ? 'Gotowe' : 'W trakcie' }} index={index}
            action={() => void performAction('/api/seasons/tasks', 'POST', { taskId: task.id }, 'Odebrano XP za zadanie.')}
            actionTitle={task.claimed ? 'Odebrano' : task.locked ? 'Zablokowane' : task.complete ? 'Odbierz XP' : 'W trakcie'}
            actionDisabled={actionBusy || task.claimed === true || task.locked === true || task.complete !== true} />)}
        </> : null}
        {cosmeticItems.length ? <>
          <SectionHeading title="Kosmetyki" subtitle="Odblokowane przedmioty można wyposażyć." />
          {cosmeticItems.map((item, index) => <RecordCard key={String(item.id ?? index)} item={item} index={index}
            action={() => void performAction('/api/seasons/cosmetics', 'PATCH', { slot: item.category, cosmeticId: item.id }, 'Kosmetyk został wyposażony.')}
            actionTitle={item.equipped_slot ? 'Wyposażono · ' + item.equipped_slot : item.owned ? 'Wyposaż' : 'Nieodblokowany'}
            actionDisabled={actionBusy || !item.owned || !item.equippable || !!item.equipped_slot} />)}
        </> : null}
        {endedSeason ? <Panel><SectionHeading title="Nagrody z zakończonego sezonu" subtitle={endedSeason.name} /><JsonSummary value={ended?.rewards} /><PrimaryButton title="Odbierz nagrody końcowe" secondary onPress={() => void performAction('/api/seasons/ended', 'POST', { seasonId: endedSeason.id }, 'Nagrody końcowe zostały odebrane.')} /></Panel> : null}
      </View>
    );
  };
  const renderTestersAdmin = (data: any) => (
    <View style={{ gap: 12 }}>
      <Panel>
        <Text style={styles.cardTitle}>Dodaj konto testera</Text>
        <Field label="Nazwa użytkownika" value={adminTesterName} onChangeText={setAdminTesterName} placeholder="Nazwa testera" />
        <Field label="Adres Gmail" value={adminTesterEmail} onChangeText={setAdminTesterEmail} placeholder="tester@gmail.com" keyboardType="email-address" />
        <PrimaryButton title="Utwórz dostęp testowy" onPress={() => void performAction('/api/admin/testers', 'POST', { name: adminTesterName.trim(), email: adminTesterEmail.trim() }, 'Dostęp testowy został utworzony.')} disabled={!adminTesterName.trim() || !adminTesterEmail.trim() || actionBusy} />
      </Panel>
      <SectionHeading title="Konta testerów" subtitle={asArray(data?.testers).length + ' przypisanych kont'} />
      {asArray(data?.testers).map((item, index) => <RecordCard key={String(item.user_id ?? index)} item={item} index={index} action={() => Alert.alert('Usuń testera', 'Czy na pewno odebrać dostęp temu kontu?', [{ text: 'Anuluj', style: 'cancel' }, { text: 'Usuń', style: 'destructive', onPress: () => void performAction('/api/admin/testers', 'DELETE', { userId: item.user_id }, 'Dostęp testowy został odebrany.') }])} actionTitle="Odbierz dostęp" />)}
    </View>
  );

  const renderAdminDashboard = (data: any) => {
    const counts = safeObject(data?.counts);
    return (
      <View style={{ gap: 12 }}>
        <View style={styles.metricsGrid}>
          {Object.entries(counts).slice(0, 6).map(([key, value]) => <Metric key={key} label={titleFromKey(key)} value={displayValue(value)} accent={key === 'open_reports'} />)}
        </View>
        <Panel>
          <Text style={styles.cardTitle}>Korekta BrawlCoins</Text>
          <Field label="Nazwa użytkownika" value={adminBcUsername} onChangeText={setAdminBcUsername} placeholder="username" />
          <Field label="Kwota (dodatnia lub ujemna)" value={adminBcAmount} onChangeText={setAdminBcAmount} placeholder="np. 250 lub -100" keyboardType="numeric" />
          <Field label="Powód korekty" value={adminBcReason} onChangeText={setAdminBcReason} placeholder="Krótki opis, minimum 5 znaków" />
          <PrimaryButton title="Zapisz korektę" onPress={() => void performAction('/api/admin', 'POST', { action: 'adjust_bc', username: adminBcUsername.trim(), amount: Number(adminBcAmount), reason: adminBcReason.trim() }, 'Saldo zostało skorygowane.')} disabled={!adminBcUsername.trim() || !Number(adminBcAmount) || adminBcReason.trim().length < 5 || actionBusy} />
        </Panel>
        <SectionHeading title="Ostatnie zgłoszenia" subtitle={asArray(data?.reports).length + ' wpisów'} />
        {asArray(data?.reports).slice(0, 12).map((item, index) => <RecordCard key={String(item.id ?? index)} item={item} index={index} action={() => Alert.alert('Rozstrzygnij zgłoszenie', 'Wybierz status w panelu administracyjnym strony API.')} actionTitle="Szczegóły" />)}
        <SectionHeading title="Narzędzia administratora" subtitle="Wybierz obszar zarządzania" />
        {MODULES.filter((m) => m.adminOnly && m.id !== 'admin').map((module) => (
          <Pressable key={module.id} style={styles.adminTool} onPress={() => openModule(module.id)}>
            <Text style={styles.adminToolIcon}>{module.icon}</Text><View style={styles.flexOne}><Text style={styles.adminToolTitle}>{module.title}</Text><Text style={styles.mutedText}>{module.description}</Text></View><Text style={styles.menuChevron}>›</Text>
          </Pressable>
        ))}
        <PrimaryButton title="Otwórz Edytor Strony" secondary onPress={() => void loadEditor()} loading={editorLoading} />
      </View>
    );
  };

  const renderAdminMarket = (data: any) => {
    const categories = asArray(data?.categories).length ? asArray(data.categories) : ['pin', 'spray', 'profile_icon', 'title', 'profile_theme'];
    const rarities = asArray(data?.rarities).length ? asArray(data.rarities) : ['common', 'rare', 'epic', 'mythic', 'legendary', 'limited'];
    const offers = asArray(data?.offers).length ? asArray(data.offers) : ['standard', 'new', 'featured', 'limited', 'seasonal', 'rotating'];
    const beginEdit = (item: any) => {
      setMarketEditId(String(item.id || ''));
      setMarketName(String(item.name || ''));
      setMarketDescription(String(item.description || ''));
      setMarketCategory(String(item.category || 'pin'));
      setMarketRarity(String(item.rarity || 'common'));
      setMarketPrice(String(item.price ?? 100));
      setMarketEmoji(String(item.emoji || '✨'));
      setMarketOfferType(String(item.offer_type || 'standard'));
      setMarketFeatured(item.featured === true);
      setMarketImageUrl(item.image_url || null);
      setMarketStartsAt(item.starts_at ? new Date(item.starts_at).toISOString() : '');
      setMarketEndsAt(item.ends_at ? new Date(item.ends_at).toISOString() : '');
      setMarketBonusConfig(JSON.stringify(item.bonus_config || {}, null, 2));
    };
    const resetEditor = () => {
      setMarketEditId(''); setMarketName(''); setMarketDescription('');
      setMarketCategory('pin'); setMarketRarity('common'); setMarketPrice('100');
      setMarketEmoji('✨'); setMarketOfferType('standard'); setMarketFeatured(false);
      setMarketImageUrl(null); setMarketStartsAt(''); setMarketEndsAt('');
      setMarketBonusConfig('{}');
    };
    return <View style={{ gap: 12 }}>
      <Panel>
        <SectionHeading title={marketEditId ? 'Edytuj przedmiot' : 'Dodaj przedmiot do Marketu'} subtitle={marketEditId ? 'ID: ' + marketEditId : 'Nowa oferta zostanie od razu dodana do katalogu.'} action={marketEditId ? 'Nowy' : undefined} onAction={marketEditId ? resetEditor : undefined} />
        <Field label="Nazwa przedmiotu" value={marketName} onChangeText={setMarketName} placeholder="np. Złota ramka" />
        <Field label="Opis" value={marketDescription} onChangeText={setMarketDescription} placeholder="Opis wyświetlany graczom" multiline />
        <Field label="Emoji" value={marketEmoji} onChangeText={setMarketEmoji} placeholder="✨" />
        <Text style={styles.fieldLabel}>Kategoria</Text>
        <View style={styles.marketOptionRow}>{categories.map((value: string) => <PrimaryButton key={value} title={titleFromKey(value)} secondary={marketCategory !== value} onPress={() => setMarketCategory(value)} />)}</View>
        <Text style={styles.fieldLabel}>Rzadkość</Text>
        <View style={styles.marketOptionRow}>{rarities.map((value: string) => <PrimaryButton key={value} title={titleFromKey(value)} secondary={marketRarity !== value} onPress={() => setMarketRarity(value)} />)}</View>
        <Text style={styles.fieldLabel}>Rodzaj oferty</Text>
        <View style={styles.marketOptionRow}>{offers.map((value: string) => <PrimaryButton key={value} title={titleFromKey(value)} secondary={marketOfferType !== value} onPress={() => setMarketOfferType(value)} />)}</View>
        <Field label="Cena w BrawlCoins" value={marketPrice} onChangeText={setMarketPrice} placeholder="100" keyboardType="numeric" />
        <View style={styles.editorNumberRow}>
          <PrimaryButton title={marketFeatured ? 'Wyróżniony' : 'Zwykły'} secondary={!marketFeatured} onPress={() => setMarketFeatured((value) => !value)} />
          <PrimaryButton title={marketImageUrl ? 'Zmień grafikę' : 'Dodaj grafikę'} secondary onPress={() => void (async () => { const image = await chooseImage(); if (image) setMarketImageUrl(image); })()} />
        </View>
        {marketImageUrl ? <Image source={{ uri: marketImageUrl }} style={{ height: 150, width: '100%', borderRadius: 13, backgroundColor: C.surface2 }} resizeMode="contain" /> : null}
        {marketImageUrl ? <PrimaryButton title="Usuń grafikę" secondary danger onPress={() => setMarketImageUrl(null)} /> : null}
        <Field label="Początek oferty · ISO (opcjonalnie)" value={marketStartsAt} onChangeText={setMarketStartsAt} placeholder="2026-12-20T12:00:00.000Z" />
        <Field label="Koniec oferty · ISO (opcjonalnie)" value={marketEndsAt} onChangeText={setMarketEndsAt} placeholder="2026-12-31T23:59:00.000Z" />
        <Field label="Bonusy · JSON (daily / weekly / monthly / event)" value={marketBonusConfig} onChangeText={setMarketBonusConfig} multiline placeholder="{}" />
        <PrimaryButton title={marketEditId ? 'Zapisz zmiany przedmiotu' : 'Dodaj przedmiot'} onPress={() => {
          try {
            const bonusConfig = JSON.parse(marketBonusConfig);
            const price = Number(marketPrice);
            if (!marketName.trim() || !Number.isInteger(price) || price < 1 || price > 100000) {
              Alert.alert('Nieprawidłowe dane', 'Podaj nazwę oraz całkowitą cenę od 1 do 100 000 BrawlCoins.');
              return;
            }
            void performAction('/api/admin/market', 'POST', {
              action: 'save', id: marketEditId || undefined, name: marketName.trim(),
              description: marketDescription.trim(), category: marketCategory, rarity: marketRarity,
              price, emoji: marketEmoji.trim() || '✨', imageUrl: marketImageUrl,
              bonusConfig, offerType: marketOfferType, featured: marketFeatured,
              startsAt: marketStartsAt || null, endsAt: marketEndsAt || null,
            }, 'Przedmiot został zapisany.');
          } catch {
            Alert.alert('Nieprawidłowy JSON', 'Popraw konfigurację bonusów.');
          }
        }} disabled={actionBusy || !marketName.trim()} />
      </Panel>
      <SectionHeading title="Przedmioty w Market" subtitle={asArray(data?.items).length + ' pozycji'} />
      {asArray(data?.items).map((item, index) => <RecordCard key={String(item.id || index)} item={item} index={index}
        action={() => beginEdit(item)} actionTitle="Edytuj przedmiot" />)}
      <Panel>
        <Text style={styles.cardTitle}>Archiwizacja ofert</Text>
        <Text style={styles.mutedText}>Archiwizacja wyłącza ofertę, ale nie usuwa historii zakupów ani przedmiotów posiadanych przez graczy.</Text>
        {asArray(data?.items).filter((item) => item.active !== false).map((item, index) => <View key={'archive-' + String(item.id || index)} style={styles.adminTool}>
          <View style={styles.flexOne}><Text style={styles.adminToolTitle}>{item.name}</Text><Text style={styles.mutedText}>{item.id}</Text></View>
          <PrimaryButton title="Archiwizuj" secondary danger onPress={() => Alert.alert('Archiwizować ofertę?', String(item.name), [{ text: 'Anuluj', style: 'cancel' }, { text: 'Archiwizuj', style: 'destructive', onPress: () => void performAction('/api/admin/market', 'POST', { action: 'archive', id: item.id }, 'Oferta została zarchiwizowana.') }])} />
        </View>)}
      </Panel>
    </View>;
  };

  const renderScreenLockAdmin = () => (
    <View style={{ gap: 12 }}>
      <Panel style={{ backgroundColor: '#242424', borderColor: '#454545' }}>
        <View style={styles.accountRow}>
          <View style={styles.flexOne}>
            <Text style={styles.cardTitle}>Blokada dla kont testerów</Text>
            <Text style={styles.mutedText}>Blokada pojawia się wyłącznie na kontach testowych, nie na zwykłych kontach użytkowników.</Text>
          </View>
          <View style={[styles.goodBadge, { backgroundColor: lockEnabled ? '#49303A' : '#183F38' }]}>
            <Text style={[styles.goodBadgeText, { color: lockEnabled ? C.red : C.green }]}>{lockEnabled ? 'WŁĄCZONA' : 'WYŁĄCZONA'}</Text>
          </View>
        </View>
        <View style={styles.editorNumberRow}>
          <PrimaryButton title={lockEnabled ? 'Wyłącz blokadę' : 'Włącz blokadę'} onPress={() => setLockEnabled((value) => !value)} secondary={!lockEnabled} danger={lockEnabled} />
          <PrimaryButton title="Podgląd" secondary onPress={() => Alert.alert(lockHeading, lockMessage + '\n\nKoniec: ' + shortDate(lockEndsAt))} />
        </View>
      </Panel>
      <Panel>
        <Text style={styles.cardTitle}>Treść ekranu blokady</Text>
        <Field label="Nagłówek" value={lockHeading} onChangeText={setLockHeading} placeholder="Wrócimy wkrótce" />
        <Field label="Komunikat" value={lockMessage} onChangeText={setLockMessage} placeholder="Krótka informacja dla testerów" multiline />
        <Field label="Koniec blokady · data i godzina ISO" value={lockEndsAt} onChangeText={setLockEndsAt} placeholder="2026-12-21T18:00:00.000Z" />
        {lockImage ? <Image source={{ uri: lockImage }} style={{ width: '100%', height: 150, borderRadius: 13, backgroundColor: '#252525' }} resizeMode="contain" /> : <View style={styles.lockImagePlaceholder}><Text style={styles.mutedText}>Nie dodano grafiki</Text></View>}
        <View style={styles.editorNumberRow}>
          <PrimaryButton title={lockImage ? 'Zmień grafikę' : 'Dodaj grafikę'} secondary onPress={() => void (async () => { const image = await chooseImage(); if (image) setLockImage(image); })()} />
          <PrimaryButton title="Usuń grafikę" secondary danger disabled={!lockImage} onPress={() => setLockImage(null)} />
        </View>
        <PrimaryButton title="Zapisz ustawienia blokady" onPress={() => {
          const parsed = new Date(lockEndsAt);
          if (!lockHeading.trim() || !lockMessage.trim() || !Number.isFinite(parsed.getTime())) {
            Alert.alert('Nieprawidłowe dane', 'Uzupełnij nagłówek, komunikat i prawidłową datę zakończenia.');
            return;
          }
          void performAction('/api/admin/screen-lock', 'POST', {
            enabled: lockEnabled, heading: lockHeading.trim(), message: lockMessage.trim(),
            endsAt: parsed.toISOString(), imageDataUrl: lockImage,
          }, 'Zapisano blokadę ekranu.');
        }} disabled={actionBusy || !lockHeading.trim() || !lockMessage.trim()} />
      </Panel>
      <Panel>
        <Text style={styles.cardTitle}>Jak działa blokada</Text>
        <Text style={styles.mutedText}>Zapisane ustawienia są odczytywane przez aplikację po zalogowaniu konta testera. Wyłączenie blokady przywraca normalne korzystanie z aplikacji.</Text>
      </Panel>
    </View>
  );

  const renderAdminRewards = () => (
    <View style={{ gap: 12 }}>
      <Panel>
        <Text style={styles.cardTitle}>Konfiguracja programu Dropów i Boxów</Text>
        <Text style={styles.mutedText}>Edytujesz pełny zapis konfiguracji używany przez serwer. Zachowaj prawidłowy format JSON i identyfikatory przedmiotów z Marketu.</Text>
        <Field label="Konfiguracja programu nagród (JSON)" value={adminJsonPayload} onChangeText={setAdminJsonPayload} multiline placeholder="Wczytywanie konfiguracji…" />
        <PrimaryButton title="Zapisz konfigurację nagród" onPress={() => {
          try {
            const config = JSON.parse(adminJsonPayload);
            void performAction('/api/admin/rewards', 'POST', { config }, 'Konfiguracja Dropów i Boxów została zapisana.');
          } catch {
            Alert.alert('Nieprawidłowy JSON', 'Popraw konfigurację przed zapisaniem.');
          }
        }} disabled={actionBusy || !adminJsonPayload.trim()} />
        <PrimaryButton title="Przywróć wersję z serwera" secondary onPress={() => void loadSection('admin-rewards')} />
      </Panel>
      <Panel>
        <Text style={styles.cardTitle}>Elementy konfiguracji</Text>
        <JsonSummary value={{
          dropPool: safeObject(moduleBundle?.data?.config).dropPool,
          boxPool: safeObject(moduleBundle?.data?.config).boxPool,
          calendarDays: asArray(safeObject(moduleBundle?.data?.config).calendar).length,
          milestones: asArray(safeObject(moduleBundle?.data?.config).milestones).length,
          vaultItems: asArray(safeObject(moduleBundle?.data?.config).vault).length,
        }} />
      </Panel>
    </View>
  );

  const renderGenericModule = (id: string, data: any) => {
    if (id === 'admin-testers') return renderTestersAdmin(data);
    if (id === 'admin-market') return renderAdminMarket(data);
    if (id === 'admin-screen-lock') return renderScreenLockAdmin();
    if (id === 'admin-rewards') return renderAdminRewards();
    if (id === 'admin') return renderAdminDashboard(data);
    if (id === 'market') return renderMarket(data);
    if (id === 'seasons') return renderSeasons(data, moduleBundle?.tasks, moduleBundle?.cosmetics, moduleBundle?.ended);
    if (id === 'missions') return renderMissions(data, moduleBundle?.catalog);
    if (id === 'achievements') return renderAchievements(data, moduleBundle?.catalog);
    if (id === 'wallet') {
      return <View style={{ gap: 12 }}>
        <View style={styles.heroMini}><Text style={styles.heroStatLabel}>AKTUALNE SALDO</Text><Text style={styles.heroBalanceValue}>◈ {Number(data?.balance ?? me?.balance ?? 0).toLocaleString('pl-PL')}</Text></View>
        <SectionHeading title="Historia transakcji" subtitle={asArray(data?.ledger).length + ' transakcji'} />
        {asArray(data?.ledger).map((item, index) => <RecordCard key={String(item.id ?? index)} item={item} index={index} />)}
      </View>;
    }
    if (id === 'rewards') {
      const wallet = safeObject(data?.wallet);
      const milestones = asArray(data?.milestones);
      const vault = asArray(data?.vault);
      const calendar = asArray(data?.calendarDays);
      const history = asArray(data?.claims);
      const rewardName = (reward: any) => {
        const value = safeObject(reward);
        if (value.type === 'bc' || value.type === 'brawlcoins') return Number(value.amount || 0).toLocaleString('pl-PL') + ' BrawlCoins';
        if (value.type === 'box') return Number(value.amount || 1) + ' × BrawlDaily Box';
        return pickText(value, ['name', 'label', 'title'], titleFromKey(String(value.type || 'Nagroda')));
      };
      return <View style={{ gap: 12 }}>
        <View style={styles.heroMini}>
          <Text style={styles.heroStatLabel}>TWÓJ PORTFEL NAGRÓD</Text>
          <View style={styles.metricsGrid}>
            <Metric label="BRAWLCOINS" value={Number(data?.balance || 0).toLocaleString('pl-PL')} accent />
            <Metric label="KLUCZE" value={Number(wallet.brawl_keys || 0)} />
            <Metric label="BOXY" value={Number(wallet.brawl_boxes || 0)} />
            <Metric label="FRAGMENTY" value={Number(wallet.box_fragments || 0) + ' / ' + Number(data?.fragmentGoal || 10)} />
          </View>
          <Text style={styles.mutedText}>Dzienny limit nagród BC: pozostało {Number(data?.dailyBcRemaining || 0)} z {Number(data?.dailyBcCap || 0)}.</Text>
        </View>

        <Panel>
          <SectionHeading title="Dzienny Drop" subtitle={data?.dropClaimed ? 'Dzisiejszy Drop został już odebrany.' : 'Wykonaj co najmniej jedną misję dzienną, aby odblokować Drop.'} />
          <View style={styles.recordFacts}>
            <View style={styles.recordFact}><Text style={styles.recordFactLabel}>Aktualna seria</Text><Text style={styles.recordFactValue}>{Number(data?.streak || 0)} dni</Text></View>
            <View style={styles.recordFact}><Text style={styles.recordFactLabel}>Status</Text><Text style={styles.recordFactValue}>{data?.dropClaimed ? 'Odebrano' : data?.canDailyDrop ? 'Gotowy' : 'Zablokowany'}</Text></View>
          </View>
          {asArray(data?.dropOdds).slice(0, 5).map((reward, index) => <View key={'drop-odd-' + index} style={styles.keyValue}><Text style={styles.keyLabel}>{rewardName(reward)}</Text><Text style={styles.keyValueText}>{Number(reward.percent || 0).toFixed(1)}%</Text></View>)}
          <PrimaryButton title={data?.dropClaimed ? 'Drop odebrany' : 'Otwórz dzienny Drop'} onPress={() => void performAction('/api/rewards', 'POST', { action: 'open', kind: 'drop' }, 'Dzienny Drop został otwarty.')} disabled={!data?.canDailyDrop || actionBusy} />
        </Panel>

        <Panel>
          <SectionHeading title="BrawlDaily Box" subtitle="Otwórz posiadany Box lub wymień fragmenty na kolejny." />
          <View style={styles.recordFacts}>
            <View style={styles.recordFact}><Text style={styles.recordFactLabel}>Posiadane Boxy</Text><Text style={styles.recordFactValue}>{Number(wallet.brawl_boxes || 0)}</Text></View>
            <View style={styles.recordFact}><Text style={styles.recordFactLabel}>Fragmenty do wymiany</Text><Text style={styles.recordFactValue}>{Number(wallet.box_fragments || 0)} / {Number(data?.fragmentGoal || 10)}</Text></View>
          </View>
          <PrimaryButton title="Otwórz Box" onPress={() => void performAction('/api/rewards', 'POST', { action: 'open', kind: 'crafted_box' }, 'Box został otwarty.')} disabled={Number(wallet.brawl_boxes || 0) < 1 || actionBusy} />
          <PrimaryButton title="Wymień fragmenty na Box" secondary onPress={() => void performAction('/api/rewards', 'POST', { action: 'exchange_fragments' }, 'Wymieniono fragmenty na Box.')} disabled={Number(wallet.box_fragments || 0) < Number(data?.fragmentGoal || 10) || actionBusy} />
          {asArray(data?.boxOdds).slice(0, 5).map((entry, index) => <View key={'box-odd-' + index} style={styles.keyValue}><Text style={styles.keyLabel}>{asArray(entry.rewards).map(rewardName).join(' + ')}</Text><Text style={styles.keyValueText}>{Number(entry.percent || 0).toFixed(1)}%</Text></View>)}
        </Panel>

        <Panel>
          <SectionHeading title="Nagrody dzienne" subtitle="Odbieraj dostępne bonusy i nagrody za aktywność." />
          <View style={styles.recordFact}>
            <Text style={styles.recordFactLabel}>Pierwsze logowanie</Text>
            <Text style={styles.recordFactValue}>{data?.firstLoginReward ? rewardName(data.firstLoginReward) : 'Brak nagrody'}</Text>
          </View>
          <PrimaryButton title={data?.firstLoginAvailable ? 'Odbierz bonus za logowanie' : 'Bonus niedostępny lub odebrany'} onPress={() => void performAction('/api/rewards', 'POST', { action: 'first_login' }, 'Bonus za logowanie został odebrany.')} disabled={!data?.firstLoginAvailable || actionBusy} />
          <View style={styles.recordFact}>
            <Text style={styles.recordFactLabel}>Dzień specjalny</Text>
            <Text style={styles.recordFactValue}>{data?.luckyDay?.reward ? rewardName(data.luckyDay.reward) : data?.nextLuckyDay ? 'Następny bonus: ' + shortDate(data.nextLuckyDay.date) : 'Brak bonusu na dziś'}</Text>
          </View>
          <PrimaryButton title={data?.luckyDayAvailable ? 'Odbierz dzisiejszy bonus' : data?.luckyDayActivityRequired ? 'Wykonaj misję dzienną' : 'Bonus niedostępny'} onPress={() => void performAction('/api/rewards', 'POST', { action: 'lucky_day' }, 'Bonus dnia został odebrany.')} disabled={!data?.luckyDayAvailable || actionBusy} />
          <View style={styles.recordFact}>
            <Text style={styles.recordFactLabel}>Łańcuch misji dziennych</Text>
            <Text style={styles.recordFactValue}>{data?.chainReady ? rewardName(data?.chainReward) : data?.chainClaimed ? 'Odebrano dzisiaj' : 'Wykonaj wszystkie wymagane misje'}</Text>
          </View>
          <PrimaryButton title={data?.chainClaimed ? 'Łańcuch odebrany' : 'Odbierz nagrodę za łańcuch'} onPress={() => void performAction('/api/rewards', 'POST', { action: 'daily_chain' }, 'Nagroda za łańcuch została odebrana.')} disabled={!data?.chainReady || data?.chainClaimed || actionBusy} />
          <View style={styles.recordFact}>
            <Text style={styles.recordFactLabel}>Weekendowa skrzynia</Text>
            <Text style={styles.recordFactValue}>{Number(data?.weeklyClaims || 0)} / {Number(data?.weekendRequired || 0)} misji tygodniowych</Text>
          </View>
          <PrimaryButton title="Odbierz weekendową skrzynię" onPress={() => void performAction('/api/rewards', 'POST', { action: 'weekend' }, 'Weekendowa skrzynia została odebrana.')} disabled={!data?.weekendAvailable || data?.weekendClaimed || actionBusy} />
        </Panel>

        {calendar.length ? <Panel>
          <SectionHeading title="Kalendarz nagród" subtitle={'Dzień ' + Number(data?.calendarIndex || 0) + ' w cyklu'} />
          {calendar.map((day, index) => <RecordCard key={'calendar-' + String(day.day || index)} item={{ title: 'Dzień ' + day.index, description: rewardName(day.reward), status: day.status, date: shortDate(day.day) }} index={index}
            action={() => void performAction('/api/rewards', 'POST', { action: 'calendar' }, 'Nagroda z kalendarza została odebrana.')}
            actionTitle={day.status === 'available' ? 'Odbierz nagrodę' : day.status === 'claimed' ? 'Odebrano' : day.status === 'missed' ? 'Pominięto' : 'Oczekuje'}
            actionDisabled={day.status !== 'available' || actionBusy} />)}
        </Panel> : null}

        {milestones.length ? <Panel>
          <SectionHeading title="Kamienie milowe" subtitle="Nagrody za łączną liczbę zdobytych BrawlCoins." />
          {milestones.map((item, index) => <RecordCard key={'milestone-' + item.id} item={{ title: item.name || 'Kamień milowy', description: rewardName(item.reward), threshold: Number(item.threshold || 0).toLocaleString('pl-PL') + ' BC', status: item.claimed ? 'Odebrano' : item.unlocked ? 'Odblokowano' : 'W trakcie' }} index={index}
            action={() => void performAction('/api/rewards', 'POST', { action: 'milestone', id: item.id }, 'Nagroda za kamień milowy została odebrana.')}
            actionTitle={item.claimed ? 'Odebrano' : item.unlocked ? 'Odbierz' : 'Zablokowane'} actionDisabled={!item.unlocked || item.claimed || actionBusy} />)}
        </Panel> : null}

        {vault.length ? <Panel>
          <SectionHeading title="Skarbiec" subtitle="Wymieniaj klucze na specjalne nagrody." />
          {vault.map((item, index) => <RecordCard key={'vault-' + item.id} item={{ title: item.name || 'Nagroda ze skarbca', description: rewardName(item.reward), cost: Number(item.costKeys || 0) + ' kluczy', status: item.owned ? 'Posiadasz' : 'Dostępna' }} index={index}
            action={() => void performAction('/api/rewards', 'POST', { action: 'vault', id: item.id }, 'Nagroda ze skarbca została odebrana.')}
            actionTitle={item.owned ? 'Posiadasz' : 'Odbierz'} actionDisabled={item.owned || Number(wallet.brawl_keys || 0) < Number(item.costKeys || 0) || actionBusy} />)}
        </Panel> : null}

        <Panel>
          <SectionHeading title="Historia nagród" subtitle={history.length + ' ostatnich wpisów'} />
          {history.length ? history.map((entry, index) => <RecordCard key={'reward-history-' + String(entry.claim_key || index)} item={{ title: entry.source || 'Nagroda', description: asArray(entry.rewards).map(rewardName).join(', '), date: shortDate(entry.created_at) }} index={index} />) : <EmptyState title="Brak historii" message="Odebrane nagrody pojawią się tutaj." />}
        </Panel>
      </View>;
    }
    if (id === 'profile') {
      return <View style={{ gap: 12 }}>
        <Panel><View style={styles.accountRow}><View style={styles.avatarLarge}><Text style={styles.avatarLargeText}>{(me?.user?.name || 'G').slice(0, 1).toUpperCase()}</Text></View><View style={styles.flexOne}><Text style={styles.accountName}>{me?.user?.name}</Text><Text style={styles.mutedText}>{me?.user?.email}</Text></View></View><JsonSummary value={data?.profile || data} /></Panel>
        <PrimaryButton title="Wyloguj się" secondary danger onPress={() => void signOut()} />
      </View>;
    }
    if (id.startsWith('admin-')) {
      const listValues = Object.entries(safeObject(data)).filter(([, value]) => Array.isArray(value));
      return <View style={{ gap: 12 }}>
        <Panel><Text style={styles.cardTitle}>{activeModule?.title}</Text><Text style={styles.mutedText}>{activeModule?.description}</Text><JsonSummary value={Object.fromEntries(Object.entries(safeObject(data)).filter(([, value]) => !Array.isArray(value)))} /></Panel>
        {listValues.map(([key, value]) => <View key={key}><SectionHeading title={titleFromKey(key)} subtitle={asArray(value).length + ' elementów'} />{asArray(value).map((item, index) => <RecordCard key={String(item?.id ?? index)} item={item} index={index} />)}</View>)}
        <Panel>
          <Text style={styles.cardTitle}>Zaawansowana operacja API</Text>
          <Text style={styles.mutedText}>Panel używa tych samych zabezpieczonych endpointów administratora. Wpisz obiekt JSON zgodny z operacją wybranej sekcji.</Text>
          <Field label="Treść żądania JSON" value={adminJsonPayload} onChangeText={setAdminJsonPayload} multiline placeholder='{"action":"..."}' />
          <PrimaryButton title="Wyślij zmianę" onPress={() => {
            try {
              const payload = JSON.parse(adminJsonPayload);
              void performAction(activeModule?.postRoute || activeModule?.route || '', 'POST', payload, 'Zmiana została zapisana.');
            } catch {
              Alert.alert('Nieprawidłowy JSON', 'Popraw treść żądania i spróbuj ponownie.');
            }
          }} disabled={actionBusy} />
          <PrimaryButton title="Odśwież dane" secondary onPress={() => void loadSection(section)} />
        </Panel>
      </View>;
    }
    const arrays = Object.entries(safeObject(data)).filter(([, value]) => Array.isArray(value));
    const scalar = Object.fromEntries(Object.entries(safeObject(data)).filter(([, value]) => !Array.isArray(value)));
    return (
      <View style={{ gap: 12 }}>
        {Object.keys(scalar).length ? <Panel><JsonSummary value={scalar} /></Panel> : null}
        {arrays.map(([key, value]) => (
          <View key={key}>
            <SectionHeading title={titleFromKey(key)} subtitle={asArray(value).length + ' elementów'} />
            {asArray(value).map((item, index) => <RecordCard key={String(item?.id ?? item?.name ?? index)} item={item} index={index} />)}
          </View>
        ))}
        {!Object.keys(scalar).length && !arrays.length ? <EmptyState title="Brak danych" message="Nie ma jeszcze informacji w tej sekcji." /> : null}
        <PrimaryButton title="Odśwież" secondary onPress={() => void loadSection(section)} />
      </View>
    );
  };

  const renderModule = () => {
    const editorPath = MODULE_EDITOR_PATHS[section];
    const pageElements = editorPath ? moduleBuilderDocuments[editorPath] : undefined;
    const pageVisibility = editorPath ? moduleBuilderVisibility[editorPath] || {} : {};
    return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.screenContent} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refreshAll()} tintColor={C.gold} />}>
      <View style={styles.pageIntro}>
        <Pressable onPress={() => setScreen('home')} style={styles.backLine}><Text style={styles.backText}>‹ Wróć do pulpitu</Text></Pressable>
        <View style={styles.pageTitleRow}><Text style={styles.pageIcon}>{activeModule?.icon || '✦'}</Text><View style={styles.flexOne}><Text style={styles.pageTitle}>{activeModule?.title || 'BrawlDaily'}</Text><Text style={styles.pageCopy}>{activeModule?.description}</Text></View></View>
      </View>
      {editorPath && pageElements ? renderBuilderCanvas(pageElements, pageVisibility, (id, element) => runModuleBuilderAction(editorPath, id, element)) : null}
      {moduleLoading ? <Panel style={styles.loadingPanel}><ActivityIndicator color={C.gold} size="large" /><Text style={styles.mutedText}>Pobieranie danych z BrawlDaily…</Text></Panel>
        : moduleError ? <Panel><Text style={styles.errorTitle}>Nie udało się załadować sekcji</Text><Text style={styles.mutedText}>{moduleError}</Text><PrimaryButton title="Spróbuj ponownie" onPress={() => void loadSection(section)} /></Panel>
          : moduleBundle ? renderGenericModule(section, moduleBundle.data)
            : <EmptyState title="Brak danych" message="Odśwież sekcję, aby spróbować ponownie." />}
    </ScrollView>
    );
  };

  const renderEditor = () => {
    const layerIds = Object.keys(editorElements).filter((id) =>
      !!editorElements[id]?.created && !editorElements[id]?.deleted
    );
    const ids = layerIds.filter((id) => !editorElements[id]?.hidden);
    const selected = editorElements[editorSelectedId];
    const selectedCreated = selected?.created || {
      type: 'text', text: selected?.text || '', x: 0, y: 0, width: 180, height: 60,
    };

    const renderCanvasItem = (id: string) => {
      const element = editorElements[id];
      const created = element.created || {
        type: 'text', text: element.text || '', x: 24, y: 24, width: 180, height: 60,
      };
      const isSelected = editorSelectedId === id;
      const x = Number(created.x || 0);
      const y = Number(created.y || 0);
      const w = Math.max(24, Number(created.width || 180));
      const h = Math.max(24, Number(created.height || 60));
      const color = element.style?.color || '#FFFFFF';
      const backgroundColor = element.style?.backgroundColor ||
        (created.type === 'button' ? '#315FCB' : created.type === 'panel' || created.type === 'shape' ? '#221B2E' : 'transparent');
      const displayText = element.countdown
        ? (String(created.text || element.text || 'Odliczanie') + '\n' + formatCountdown(element.countdownEnd, clockNow))
        : String(created.text || element.text || (created.type === 'image' ? 'Wybierz obraz' : created.type === 'shape' ? '' : 'Element'));

      const pan = PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          dragStart.current = { id, x, y };
          setEditorSelectedId(id);
        },
        onPanResponderMove: (_event, gesture) => {
          const start = dragStart.current;
          if (start.id !== id) return;
          let nextX = Math.max(0, Math.min(canvasWidth - w, start.x + gesture.dx));
          let nextY = Math.max(0, Math.min(canvasHeight - h, start.y + gesture.dy));
          const vertical = Math.abs((nextX + w / 2) - canvasWidth / 2) <= 14;
          const horizontal = Math.abs((nextY + h / 2) - canvasHeight / 2) <= 14;
          if (vertical) nextX = canvasWidth / 2 - w / 2;
          if (horizontal) nextY = canvasHeight / 2 - h / 2;
          setEditorVerticalGuide(vertical);
          setEditorHorizontalGuide(horizontal);
          setEditorElements((current) => ({
            ...current,
            [id]: {
              ...current[id],
              created: { ...(current[id].created || created), x: Math.round(nextX), y: Math.round(nextY) },
            },
          }));
        },
        onPanResponderRelease: () => { setEditorVerticalGuide(false); setEditorHorizontalGuide(false); },
        onPanResponderTerminate: () => { setEditorVerticalGuide(false); setEditorHorizontalGuide(false); },
      });

      const resize = PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          resizeStart.current = { id, width: w, height: h };
          setEditorSelectedId(id);
        },
        onPanResponderMove: (_event, gesture) => {
          const start = resizeStart.current;
          if (start.id !== id) return;
          setEditorElements((current) => ({
            ...current,
            [id]: {
              ...current[id],
              created: {
                ...(current[id].created || created),
                width: Math.max(24, Math.min(1000, Math.round(start.width + gesture.dx))),
                height: Math.max(24, Math.min(1000, Math.round(start.height + gesture.dy))),
              },
            },
          }));
        },
      });

      return (
        <View
          key={id}
          {...pan.panHandlers}
          style={[
            styles.editorElement,
            { left: x, top: y, width: w, height: h, backgroundColor, borderRadius: Number(element.style?.borderRadius || 12) },
            isSelected && styles.editorElementSelected,
          ]}
        >
          {created.type === 'image' && (created.image || element.image)
            ? <Image source={{ uri: created.image || element.image }} style={styles.editorImage} resizeMode="cover" />
            : created.type === 'shape'
              ? null
              : <Text numberOfLines={4} style={{
                  color,
                  fontSize: Math.max(8, Math.min(48, Number(element.style?.fontSize || 16))),
                  textAlign: 'center',
                  fontWeight: created.type === 'button' ? '700' : '500',
                }}>{displayText}</Text>}
          {isSelected ? <View style={styles.editorSelectionDot} /> : null}
          {isSelected ? <View {...resize.panHandlers} style={styles.editorResizeHandle}><Text style={styles.editorResizeGlyph}>↘</Text></View> : null}
        </View>
      );
    };

    return (
      <ScrollView style={styles.flex} contentContainerStyle={styles.editorScreenContent} keyboardShouldPersistTaps="handled">
        <View style={styles.pageIntro}>
          <Pressable onPress={leaveEditor} style={styles.backLine}><Text style={styles.backText}>‹ Wróć do aplikacji</Text></Pressable>
          <Text style={styles.pageTitle}>Edytor Strony</Text>
          <Text style={styles.pageCopy}>Wybierz ekran, dodawaj i układaj elementy na planszy, edytuj ich wygląd oraz zachowanie. Zmiany zapisują się w bazie BrawlDaily.</Text>
        </View>

        <Panel style={styles.editorToolbar}>
          <View style={styles.editorCanvasTop}>
            <View style={styles.flexOne}>
              <Text style={styles.cardTitle}>Edytowany ekran</Text>
              <Text style={styles.mutedText}>{EDITOR_PAGES.find((page) => page.path === editorPath)?.label || editorPath}</Text>
            </View>
            <Text style={[styles.editorDirtyLabel, editorDirty ? styles.editorDirtyWarning : styles.editorDirtySaved]}>
              {editorDirty ? '● NIEZAPISANE' : '✓ ZAPISANO'}
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.editorPageList}>
            {EDITOR_PAGES.map((page) => (
              <Pressable
                key={page.path}
                onPress={() => changeEditorPage(page.path)}
                style={[styles.editorPageChip, editorPath === page.path && styles.editorPageChipActive]}
              >
                <Text style={[styles.editorPageChipText, editorPath === page.path && styles.editorPageChipTextActive]}>{page.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </Panel>

        <Panel style={styles.editorToolbar}>
          <Text style={styles.cardTitle}>Narzędzia elementów</Text>
          <View style={styles.editorAddRow}>
            {(['text', 'button', 'panel', 'shape', 'image'] as const).map((type) => (
              <Pressable
                key={type}
                onPress={() => {
                  if (type === 'image') {
                    void (async () => {
                      try {
                        const image = await chooseImage();
                        if (image) addEditorElement('image', image);
                      } catch (error) {
                        Alert.alert('Wybór grafiki', error instanceof Error ? error.message : 'Nie udało się wybrać grafiki.');
                      }
                    })();
                  } else {
                    addEditorElement(type);
                  }
                }}
                style={styles.editorCircleButton}
              >
                <Text style={styles.editorAddIcon}>{type === 'text' ? 'T' : type === 'button' ? '▣' : type === 'panel' ? '▤' : type === 'shape' ? '◯' : '▧'}</Text>
                <Text style={styles.editorAddLabel}>{type === 'text' ? 'Tekst' : type === 'button' ? 'Przycisk' : type === 'panel' ? 'Panel' : type === 'shape' ? 'Kształt' : 'Obraz'}</Text>
              </Pressable>
            ))}
          </View>
        </Panel>

        <View style={styles.editorCanvasFrame}>
          <View style={styles.editorCanvasTop}>
            <Text style={styles.editorCanvasLabel}>PODGLĄD · {EDITOR_PAGES.find((page) => page.path === editorPath)?.label?.toUpperCase() || 'EKRAN'}</Text>
            <Text style={styles.editorCanvasCount}>{ids.length} widocznych / {layerIds.length} warstw</Text>
          </View>
          <View style={[styles.editorCanvas, { width: canvasWidth, height: canvasHeight }]}>
            <View pointerEvents="none" style={styles.editorCanvasGlow} />
            <View pointerEvents="none" style={[styles.editorGuideVertical, { opacity: editorVerticalGuide ? 1 : 0 }]} />
            <View pointerEvents="none" style={[styles.editorGuideHorizontal, { opacity: editorHorizontalGuide ? 1 : 0 }]} />
            {ids.map(renderCanvasItem)}
            {!ids.length ? <View style={styles.editorCanvasEmpty}><Text style={styles.mutedText}>Dodaj pierwszy element na tej planszy</Text></View> : null}
          </View>
          <Text style={styles.editorHint}>Przeciągaj elementy palcem. Żółte linie pojawiają się przy wyrównaniu do środka. Uchwyt w prawym dolnym rogu zmienia rozmiar.</Text>
        </View>

        <Panel>
          <SectionHeading title="Warstwy" subtitle="Wybieraj elementy, zmieniaj ich widoczność i kolejność przez dodawanie." />
          {layerIds.length ? layerIds.slice().reverse().map((id) => {
            const item = editorElements[id];
            const created = item.created!;
            const isSelected = editorSelectedId === id;
            const label = String(created.text || created.type || 'Element').trim() || 'Element';
            return (
              <View key={id} style={styles.editorLayerRow}>
                <Pressable onPress={() => setEditorSelectedId(id)} style={[styles.editorLayerSelect, isSelected && styles.editorLayerSelected]}>
                  <Text style={styles.editorLayerType}>{created.type === 'text' ? 'T' : created.type === 'button' ? '▣' : created.type === 'image' ? '▧' : created.type === 'panel' ? '▤' : '◯'}</Text>
                  <View style={styles.flexOne}>
                    <Text style={styles.editorLayerTitle} numberOfLines={1}>{label}</Text>
                    <Text style={styles.editorLayerSubtitle} numberOfLines={1}>{id}</Text>
                  </View>
                </Pressable>
                <Pressable onPress={() => updateEditor(id, { hidden: !item.hidden })} style={styles.editorLayerVisibility}>
                  <Text style={styles.editorLayerVisibilityText}>{item.hidden ? 'Pokaż' : 'Ukryj'}</Text>
                </Pressable>
              </View>
            );
          }) : <Text style={styles.mutedText}>Ta plansza nie ma jeszcze żadnych warstw.</Text>}
        </Panel>

        {selected ? <Panel>
          <SectionHeading title="Właściwości elementu" subtitle={editorSelectedId} />
          <Field label="Treść" value={String(selectedCreated.text || selected.text || '')} onChangeText={(value) => updateEditor(editorSelectedId, { text: value }, { text: value })} placeholder="Wpisz tekst elementu" multiline />
          <Field label="Adres / trasa po kliknięciu" value={String(selectedCreated.href || selected.href || '')} onChangeText={(value) => updateEditor(editorSelectedId, { href: value }, { href: value })} placeholder="/missions, profile lub https://..." />
          <Field
            label="Akcja elementu: none / open / close / toggle"
            value={String(selected.action || 'none')}
            onChangeText={(value) => {
              const action = value.trim().toLowerCase();
              if (action === 'none') updateEditor(editorSelectedId, { action: undefined, targetId: undefined });
              else if (action === 'open' || action === 'close' || action === 'toggle') updateEditor(editorSelectedId, { action });
            }}
            placeholder="none / open / close / toggle"
          />
          <Field label="ID elementu docelowego dla akcji" value={String(selected.targetId || '')} onChangeText={(value) => updateEditor(editorSelectedId, { targetId: value })} placeholder="builder:..." />
          {layerIds.some((id) => id !== editorSelectedId) ? (
            <View style={styles.editorTargetRow}>
              {layerIds.filter((id) => id !== editorSelectedId).map((id) => {
                const target = editorElements[id];
                const title = String(target.created?.text || target.created?.type || id).trim();
                return (
                  <Pressable key={id} onPress={() => updateEditor(editorSelectedId, { targetId: id })} style={[styles.editorTargetChip, selected.targetId === id && styles.editorPageChipActive]}>
                    <Text style={styles.editorTargetChipText} numberOfLines={1}>{title || id}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <View style={styles.editorNumberRow}>
            <View style={styles.flexOne}><Field label="X" value={String(selectedCreated.x)} onChangeText={(value) => updateEditor(editorSelectedId, {}, { x: Number(value) || 0 })} keyboardType="numeric" /></View>
            <View style={styles.flexOne}><Field label="Y" value={String(selectedCreated.y)} onChangeText={(value) => updateEditor(editorSelectedId, {}, { y: Number(value) || 0 })} keyboardType="numeric" /></View>
          </View>
          <View style={styles.editorNumberRow}>
            <View style={styles.flexOne}><Field label="Szerokość" value={String(selectedCreated.width)} onChangeText={(value) => updateEditor(editorSelectedId, {}, { width: Math.max(24, Math.min(1000, Number(value) || 24)) })} keyboardType="numeric" /></View>
            <View style={styles.flexOne}><Field label="Wysokość" value={String(selectedCreated.height)} onChangeText={(value) => updateEditor(editorSelectedId, {}, { height: Math.max(24, Math.min(1000, Number(value) || 24)) })} keyboardType="numeric" /></View>
          </View>
          <View style={styles.editorNumberRow}>
            <View style={styles.flexOne}><Field label="Rozmiar tekstu" value={String(selected.style?.fontSize || '16')} onChangeText={(value) => updateEditor(editorSelectedId, {}, undefined, { fontSize: value })} keyboardType="numeric" /></View>
            <View style={styles.flexOne}><Field label="Zaokrąglenie" value={String(selected.style?.borderRadius || '14')} onChangeText={(value) => updateEditor(editorSelectedId, {}, undefined, { borderRadius: value })} keyboardType="numeric" /></View>
          </View>
          <Field label="Kolor tekstu (HEX)" value={String(selected.style?.color || '#FFFFFF')} onChangeText={(value) => updateEditor(editorSelectedId, {}, undefined, { color: value })} placeholder="#FFFFFF" />
          <Field label="Kolor tła (HEX)" value={String(selected.style?.backgroundColor || '#221B2E')} onChangeText={(value) => updateEditor(editorSelectedId, {}, undefined, { backgroundColor: value })} placeholder="#221B2E" />
          <Field label="Animacja otwierania: fade / slide-up / zoom / none" value={String(selected.openAnimation || 'fade')} onChangeText={(value) => updateEditor(editorSelectedId, { openAnimation: value as EditorElement['openAnimation'] })} placeholder="fade" />
          <Field label="Animacja kliknięcia: press / pulse / none" value={String(selected.clickAnimation || 'press')} onChangeText={(value) => updateEditor(editorSelectedId, { clickAnimation: value as EditorElement['clickAnimation'] })} placeholder="press" />
          <Field label="Koniec odliczania · ISO 8601" value={String(selected.countdownEnd || '')} onChangeText={(value) => updateEditor(editorSelectedId, { countdownEnd: value })} placeholder="2027-01-01T22:00:00Z" />
          <PrimaryButton title={selected.countdown ? 'Wyłącz odliczanie' : 'Włącz odliczanie'} secondary onPress={() => updateEditor(editorSelectedId, { countdown: !selected.countdown })} />
          {selectedCreated.type === 'image' ? <PrimaryButton title="Zmień obraz" secondary onPress={() => void (async () => { try { const image = await chooseImage(); if (image) updateEditor(editorSelectedId, { image }, { image }); } catch (error) { Alert.alert('Grafika', error instanceof Error ? error.message : 'Nie udało się zmienić grafiki.'); } })()} /> : null}
          <PrimaryButton title="🔑 Uruchom działanie i odznacz" onPress={() => runEditorAction(editorSelectedId)} />
          <PrimaryButton title="Usuń zaznaczony element" secondary danger onPress={() => {
            updateEditor(editorSelectedId, { deleted: true });
            setEditorSelectedId('');
          }} />
          <PrimaryButton title="Odznacz element" secondary onPress={() => setEditorSelectedId('')} />
        </Panel> : <EmptyState title="Nic nie zaznaczono" message="Dotknij element na podglądzie lub wybierz go z listy warstw, aby otworzyć właściwości." />}

        {editorMessage ? <Text style={editorDirty ? styles.editorDirtyWarning : styles.successText}>{editorMessage}</Text> : null}
        <PrimaryButton title={editorSaving ? 'Zapisywanie…' : editorDirty ? 'Zapisz wszystkie zmiany' : 'Wszystkie zmiany zapisane'} onPress={() => void saveEditor()} loading={editorSaving} disabled={!editorDirty || editorSaving} />
        <PrimaryButton title="Wczytaj ponownie z serwera" secondary onPress={refreshEditor} loading={editorLoading} disabled={editorLoading || editorSaving} />
      </ScrollView>
    );
  };

  const renderLock = () => {
    if (!screenLock?.enabled) return null;
    const ends = screenLock.endsAt ? new Date(screenLock.endsAt) : null;
    const remaining = ends && !Number.isNaN(ends.getTime()) ? Math.max(0, ends.getTime() - Date.now()) : 0;
    const minutes = Math.floor(remaining / 60000);
    const hours = Math.floor(minutes / 60);
    return (
      <View style={styles.lockOverlay}>
        {screenLock.imageDataUrl ? <Image source={{ uri: screenLock.imageDataUrl }} style={styles.lockImage} resizeMode="contain" /> : <View style={styles.lockIcon}><Text style={{ fontSize: 42 }}>🔧</Text></View>}
        <Text style={styles.lockTitle}>{screenLock.heading || 'Trwają prace techniczne'}</Text>
        <Text style={styles.lockCopy}>{screenLock.message || 'Aplikacja jest chwilowo niedostępna.'}</Text>
        <Text style={styles.lockTime}>Pozostały czas: {hours} godz. {minutes % 60} min</Text>
      </View>
    );
  };

  const renderBottomNav = () => (
    <View style={styles.bottomNav}>
      <Pressable style={[styles.bottomNavItem, screen === 'home' && styles.bottomNavActive]} onPress={() => { setScreen('home'); setMenuOpen(false); }}><Text style={styles.bottomNavIcon}>⌂</Text><Text style={styles.bottomNavLabel}>Start</Text></Pressable>
      <Pressable style={[styles.bottomNavItem, screen === 'module' && section === 'missions' && styles.bottomNavActive]} onPress={() => openModule('missions')}><Text style={styles.bottomNavIcon}>◎</Text><Text style={styles.bottomNavLabel}>Misje</Text></Pressable>
      <Pressable style={[styles.bottomNavItem, screen === 'module' && section === 'market' && styles.bottomNavActive]} onPress={() => openModule('market')}><Text style={styles.bottomNavIcon}>◇</Text><Text style={styles.bottomNavLabel}>Market</Text></Pressable>
      <Pressable style={[styles.bottomNavItem, screen === 'module' && section === 'profile' && styles.bottomNavActive]} onPress={() => openModule('profile')}><Text style={styles.bottomNavIcon}>◉</Text><Text style={styles.bottomNavLabel}>Profil</Text></Pressable>
      <Pressable style={[styles.bottomNavItem, menuOpen && styles.bottomNavActive]} onPress={() => setMenuOpen((value) => !value)}><Text style={styles.bottomNavIcon}>•••</Text><Text style={styles.bottomNavLabel}>Więcej</Text></Pressable>
    </View>
  );

  if (booting) {
    return <SafeAreaView style={styles.safeArea}><StatusBar barStyle="light-content" backgroundColor={C.bg} /><View style={styles.boot}><View style={styles.brandIcon}><Text style={styles.brandStar}>★</Text></View><ActivityIndicator color={C.gold} size="large" /><Text style={styles.mutedText}>Uruchamianie BrawlDaily…</Text></View></SafeAreaView>;
  }

  if (!me?.authenticated || screen === 'login' || screen === 'signup') {
    return <SafeAreaView style={styles.safeArea}><StatusBar barStyle="light-content" backgroundColor={C.bg} />{renderAuth()}</SafeAreaView>;
  }
  if (screen === 'password') {
    return <SafeAreaView style={styles.safeArea}><StatusBar barStyle="light-content" backgroundColor={C.bg} />{renderPasswordChange()}</SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      {renderHeader()}
      <View style={styles.flex}>
        {screenLock?.enabled ? renderLock() : screen === 'editor' ? renderEditor() : screen === 'module' ? renderModule() : renderHome()}
      </View>
      {renderMenu()}
      {!screenLock?.enabled && screen !== 'editor' ? renderBottomNav() : null}
      {screen === 'editor' ? <View style={styles.editorFooter}><PrimaryButton title="Powrót" secondary onPress={leaveEditor} /><PrimaryButton title={editorDirty ? 'Zapisz' : 'Zapisano'} onPress={() => void saveEditor()} loading={editorSaving} disabled={!editorDirty || editorSaving} /></View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.bg },
  flex: { flex: 1 },
  flexOne: { flex: 1, minWidth: 0 },
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, backgroundColor: C.bg },
  header: { minHeight: 66, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: C.bg },
  brandButton: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  miniBrand: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#14284B', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#31558E' },
  miniBrandText: { color: C.gold, fontSize: 23, fontWeight: '900' },
  headerBrand: { color: C.text, fontSize: 13, fontWeight: '900', letterSpacing: 1.4 },
  headerCaption: { color: C.muted, fontSize: 9, letterSpacing: 1.8, marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  balancePill: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 11, paddingVertical: 8, backgroundColor: C.surface2, borderRadius: 18, borderWidth: 1, borderColor: C.line },
  balanceIcon: { color: C.gold, fontSize: 15, fontWeight: '900' },
  balanceText: { color: C.text, fontSize: 12, fontWeight: '800' },
  menuButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.blue, justifyContent: 'center', alignItems: 'center' },
  menuButtonActive: { backgroundColor: C.red },
  menuButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', letterSpacing: 1.2 },
  screenContent: { padding: 16, paddingBottom: 28, gap: 16 },
  hero: { borderRadius: 24, padding: 20, backgroundColor: '#172B4E', borderWidth: 1, borderColor: '#31558E', overflow: 'hidden' },
  heroTopLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroKicker: { color: '#AFC6F8', fontWeight: '900', letterSpacing: 1.8, fontSize: 9 },
  onlineTag: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: '#183F38', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5 },
  onlineDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green },
  onlineText: { color: C.green, fontWeight: '900', fontSize: 9 },
  heroTitle: { color: C.text, fontWeight: '900', fontSize: 29, marginTop: 17 },
  heroCopy: { color: '#CFD9EF', fontSize: 13, lineHeight: 19, marginTop: 5 },
  heroStats: { flexDirection: 'row', gap: 10, marginTop: 19 },
  heroBalance: { flex: 1, backgroundColor: '#0D1D35', borderRadius: 15, padding: 13, borderWidth: 1, borderColor: '#3A5F93' },
  heroStatMini: { width: 88, backgroundColor: '#0D1D35', borderRadius: 15, padding: 13, borderWidth: 1, borderColor: '#3A5F93' },
  heroStatLabel: { color: '#AFC6F8', fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  heroBalanceValue: { color: C.gold, fontSize: 22, fontWeight: '900', marginTop: 6 },
  heroStatValue: { color: C.text, fontSize: 22, fontWeight: '900', marginTop: 6 },
  heroMini: { backgroundColor: '#172B4E', borderRadius: 20, padding: 18, borderWidth: 1, borderColor: '#31558E' },
  metricsGrid: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  metric: { flexGrow: 1, flexBasis: '45%', borderRadius: 17, backgroundColor: C.surface, padding: 14, borderWidth: 1, borderColor: C.line, minWidth: 110 },
  metricLabel: { color: C.muted, fontSize: 9, fontWeight: '900', letterSpacing: 1.1 },
  metricValue: { color: C.text, fontSize: 17, fontWeight: '800', marginTop: 7 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 3, marginBottom: 2, gap: 10 },
  sectionTitle: { color: C.text, fontSize: 18, fontWeight: '900' },
  sectionSubtitle: { color: C.muted, fontSize: 11, marginTop: 4, lineHeight: 16 },
  linkText: { color: C.blue, fontWeight: '800', fontSize: 12 },
  shortcutGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shortcut: { width: '48%', minHeight: 120, backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 14, justifyContent: 'space-between' },
  shortcutIcon: { fontSize: 25 },
  shortcutTitle: { color: C.text, fontWeight: '800', fontSize: 14, marginTop: 13 },
  shortcutArrow: { color: C.blue, fontWeight: '800', fontSize: 11, marginTop: 5 },
  panel: { padding: 15, borderRadius: 19, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, gap: 11 },
  adminBanner: { backgroundColor: '#202B46', borderColor: '#49679E' },
  adminBannerIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#35496E', alignItems: 'center', justifyContent: 'center' },
  adminBannerTitle: { color: C.text, fontSize: 15, fontWeight: '900' },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarLarge: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.blueDark, alignItems: 'center', justifyContent: 'center' },
  avatarLargeText: { color: '#FFFFFF', fontWeight: '900', fontSize: 20 },
  accountName: { color: C.text, fontSize: 15, fontWeight: '800' },
  goodBadge: { backgroundColor: '#183F38', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5 },
  goodBadgeText: { color: C.green, fontSize: 9, fontWeight: '900' },
  divider: { height: 1, backgroundColor: C.line },
  profileFacts: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bodyText: { color: C.text, fontSize: 13, lineHeight: 19 },
  mutedText: { color: C.muted, fontSize: 11, lineHeight: 17 },
  cardTitle: { color: C.text, fontSize: 15, fontWeight: '900' },
  fieldWrap: { gap: 6 },
  fieldLabel: { color: C.muted, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  input: { minHeight: 45, paddingHorizontal: 12, borderRadius: 12, backgroundColor: C.surface2, color: C.text, borderWidth: 1, borderColor: C.line, fontSize: 13 },
  inputMultiline: { minHeight: 100, paddingTop: 11 },
  button: { minHeight: 44, borderRadius: 13, backgroundColor: C.blue, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  buttonSecondary: { backgroundColor: C.surface2, borderWidth: 1, borderColor: C.line },
  buttonDanger: { borderColor: '#78404C', backgroundColor: '#3A1D29' },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { opacity: 0.75, transform: [{ scale: 0.99 }] },
  buttonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  buttonTextSecondary: { color: C.text },
  buttonTextDanger: { color: '#FF9CAB' },
  recordCard: { gap: 12 },
  recordHeader: { flexDirection: 'row', gap: 11, alignItems: 'center' },
  recordIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.surface3, justifyContent: 'center', alignItems: 'center' },
  recordIconText: { color: C.gold, fontWeight: '900', fontSize: 15 },
  recordTitle: { color: C.text, fontWeight: '900', fontSize: 14 },
  recordSubtitle: { color: C.muted, fontSize: 11, marginTop: 4, lineHeight: 16 },
  recordFacts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  recordFact: { minWidth: '46%', flex: 1, padding: 9, backgroundColor: C.surface2, borderRadius: 11 },
  recordFactLabel: { color: C.muted, fontSize: 9, fontWeight: '800' },
  recordFactValue: { color: C.text, fontSize: 11, fontWeight: '700', marginTop: 4 },
  keyValue: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomColor: C.line, borderBottomWidth: StyleSheet.hairlineWidth, gap: 10 },
  keyLabel: { color: C.muted, fontSize: 11, flex: 1 },
  keyValueText: { color: C.text, fontSize: 11, fontWeight: '700', flex: 1, textAlign: 'right' },
  nestedGroup: { padding: 10, backgroundColor: C.surface2, borderRadius: 12, gap: 8 },
  nestedTitle: { color: C.gold, fontWeight: '900', fontSize: 11 },
  emptyState: { alignItems: 'center', paddingVertical: 27 },
  emptyMark: { fontSize: 25, color: C.gold },
  emptyTitle: { fontSize: 15, fontWeight: '900', color: C.text },
  pageIntro: { gap: 9, marginBottom: 2 },
  backLine: { alignSelf: 'flex-start', paddingVertical: 4 },
  backText: { color: C.blue, fontWeight: '800', fontSize: 12 },
  pageTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pageIcon: { fontSize: 29 },
  pageTitle: { color: C.text, fontSize: 25, fontWeight: '900' },
  pageCopy: { color: C.muted, fontSize: 12, lineHeight: 18 },
  loadingPanel: { alignItems: 'center', paddingVertical: 30 },
  errorText: { color: C.red, fontSize: 12, lineHeight: 18 },
  errorTitle: { color: C.red, fontWeight: '900', fontSize: 15 },
  successText: { color: C.green, fontSize: 12, fontWeight: '800' },
  pageIntroKicker: { color: C.gold, fontSize: 10, letterSpacing: 1.5, fontWeight: '900' },
  eyebrow: { color: C.gold, fontSize: 9, letterSpacing: 1.4, fontWeight: '900' },
  seasonCard: { backgroundColor: '#1C2945', borderColor: '#3D5A8D' },
  progressTrack: { height: 9, borderRadius: 9, backgroundColor: '#0E1728', overflow: 'hidden' },
  progressFill: { height: 9, borderRadius: 9, backgroundColor: C.gold },
  levelCard: { padding: 12, gap: 8 },
  levelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  levelNumber: { color: C.gold, fontSize: 11, fontWeight: '900' },
  levelReward: { backgroundColor: '#1B2A42', borderRadius: 11, padding: 10, gap: 4 },
  levelRewardPremium: { backgroundColor: '#30253C', borderRadius: 11, padding: 10, gap: 4 },
  levelTrack: { color: C.green, fontWeight: '900', fontSize: 9, letterSpacing: 0.8 },
  levelTrackPremium: { color: C.gold, fontWeight: '900', fontSize: 9, letterSpacing: 0.8 },
  levelRewardName: { color: C.text, fontSize: 12, fontWeight: '800' },
  levelActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  menuPanel: { position: 'absolute', top: 72, right: 12, left: 12, zIndex: 50, elevation: 18, backgroundColor: '#171323' },
  menuTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.line },
  menuTitle: { color: C.text, fontSize: 17, fontWeight: '900' },
  closeText: { color: C.red, fontSize: 22, fontWeight: '900', paddingHorizontal: 8 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomColor: C.line, borderBottomWidth: StyleSheet.hairlineWidth },
  menuItemIcon: { fontSize: 21, width: 32, textAlign: 'center' },
  menuItemTitle: { color: C.text, fontSize: 13, fontWeight: '800' },
  menuItemSubtitle: { color: C.muted, fontSize: 10, marginTop: 3, lineHeight: 14 },
  menuChevron: { color: C.blue, fontSize: 23, fontWeight: '700' },
  bottomNav: { minHeight: 60, backgroundColor: '#120E1B', borderTopWidth: 1, borderTopColor: C.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 4, paddingBottom: 3 },
  bottomNavItem: { minWidth: 58, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 5, paddingHorizontal: 7, borderRadius: 12 },
  bottomNavActive: { backgroundColor: '#202B46' },
  bottomNavIcon: { color: C.text, fontWeight: '900', fontSize: 18 },
  bottomNavLabel: { color: C.muted, fontWeight: '700', fontSize: 9 },
  authWrap: { flex: 1, backgroundColor: C.bg },
  authContent: { flexGrow: 1, justifyContent: 'center', padding: 22, gap: 14 },
  brandIcon: { width: 76, height: 76, alignSelf: 'center', borderRadius: 24, backgroundColor: '#14284B', borderWidth: 1, borderColor: '#31558E', alignItems: 'center', justifyContent: 'center' },
  brandStar: { color: C.gold, fontSize: 43, fontWeight: '900' },
  brandKicker: { color: C.gold, letterSpacing: 3, fontWeight: '900', textAlign: 'center', fontSize: 10 },
  authTitle: { color: C.text, fontSize: 29, fontWeight: '900', textAlign: 'center' },
  authSubtitle: { color: C.muted, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  authPanel: { marginTop: 8, padding: 18 },
  authFootnote: { color: C.muted, fontSize: 10, textAlign: 'center', lineHeight: 15 },
  adminTool: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, backgroundColor: C.surface, borderRadius: 15, borderWidth: 1, borderColor: C.line },
  adminToolIcon: { fontSize: 22, width: 32, textAlign: 'center' },
  adminToolTitle: { color: C.text, fontSize: 13, fontWeight: '800' },
  editorToolbar: { gap: 12 },
  marketOptionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  editorScreenContent: { paddingHorizontal: 10, paddingTop: 12, paddingBottom: 24, gap: 12 },
  editorPageList: { gap: 7, paddingVertical: 2 },
  editorPageChip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface2 },
  editorPageChipActive: { backgroundColor: '#1C3157', borderColor: C.blue },
  editorPageChipText: { color: C.muted, fontSize: 10, fontWeight: '800' },
  editorPageChipTextActive: { color: '#FFFFFF' },
  editorTargetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  editorTargetChip: { maxWidth: '48%', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 12, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.line },
  editorTargetChipText: { color: C.muted, fontSize: 9, fontWeight: '800' },
  editorDirtyLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  editorDirtyWarning: { color: C.gold, fontSize: 11, fontWeight: '800' },
  editorDirtySaved: { color: C.green },
  editorAddRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 5 },
  editorCircleButton: { width: 55, alignItems: 'center', justifyContent: 'center', gap: 5 },
  editorAddIcon: { color: C.gold, fontSize: 20, fontWeight: '900' },
  editorAddLabel: { color: C.muted, fontSize: 9, fontWeight: '800' },
  editorCanvasFrame: { padding: 8, backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.line, gap: 9, alignItems: 'center' },
  homeBuilderCanvas: { alignSelf: 'center', position: 'relative', backgroundColor: '#101525', borderWidth: 1, borderColor: C.line, borderRadius: 16, overflow: 'hidden' },
  homeBuilderImage: { width: '100%', height: '100%' },
  editorLayerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editorLayerSelect: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1, minWidth: 0, padding: 9, borderRadius: 12, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.line },
  editorLayerSelected: { borderColor: C.gold, backgroundColor: '#2A2632' },
  editorLayerType: { color: C.gold, fontSize: 17, fontWeight: '900', width: 24, textAlign: 'center' },
  editorLayerTitle: { color: C.text, fontSize: 11, fontWeight: '800' },
  editorLayerSubtitle: { color: C.muted, fontSize: 8 },
  editorLayerVisibility: { minWidth: 54, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 11, backgroundColor: '#1B2A42', alignItems: 'center' },
  editorLayerVisibilityText: { color: '#BFD3FF', fontSize: 9, fontWeight: '900' },
  editorCanvasTop: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  editorCanvasLabel: { color: C.muted, fontSize: 9, letterSpacing: 1, fontWeight: '900' },
  editorCanvasCount: { color: C.gold, fontSize: 10, fontWeight: '800' },
  editorCanvas: { backgroundColor: '#0D1020', borderRadius: 15, borderWidth: 1, borderColor: '#59617C', overflow: 'hidden' },
  editorCanvasGlow: { position: 'absolute', width: '70%', height: '45%', left: '15%', top: '25%', backgroundColor: '#172B4E', opacity: 0.22, borderRadius: 150 },
  editorGuideVertical: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, backgroundColor: C.gold, zIndex: 2 },
  editorGuideHorizontal: { position: 'absolute', top: '50%', left: 0, right: 0, height: 1, backgroundColor: C.gold, zIndex: 2 },
  editorElement: { position: 'absolute', alignItems: 'center', justifyContent: 'center', padding: 5, borderWidth: 1, borderColor: 'transparent', zIndex: 3, overflow: 'hidden' },
  editorElementSelected: { borderColor: C.gold, borderWidth: 2 },
  editorSelectionDot: { position: 'absolute', right: 2, top: 2, width: 7, height: 7, borderRadius: 4, backgroundColor: C.gold },
  editorResizeHandle: { position: 'absolute', right: 0, bottom: 0, width: 19, height: 19, borderTopLeftRadius: 8, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', zIndex: 5 },
  editorResizeGlyph: { color: '#181322', fontSize: 12, fontWeight: '900' },
  editorImage: { width: '100%', height: '100%' },
  editorCanvasEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  editorHint: { color: C.muted, fontSize: 9, textAlign: 'center', lineHeight: 14 },
  editorNumberRow: { flexDirection: 'row', gap: 10 },
  editorFooter: { flexDirection: 'row', gap: 10, backgroundColor: C.bg, padding: 10, borderTopWidth: 1, borderTopColor: C.line },
  lockImagePlaceholder: { height: 120, borderRadius: 13, borderWidth: 1, borderColor: '#555555', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', backgroundColor: '#252525' },
  lockOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: '#171717', alignItems: 'center', justifyContent: 'center', padding: 28, zIndex: 100, gap: 14 },
  lockImage: { width: 180, height: 140 },
  lockIcon: { width: 92, height: 92, borderRadius: 24, backgroundColor: '#252525', alignItems: 'center', justifyContent: 'center' },
  lockTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '900', textAlign: 'center' },
  lockCopy: { color: '#D5D5D5', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  lockTime: { color: C.gold, fontSize: 12, fontWeight: '800', marginTop: 8 },
});
