import React, { useState } from 'react';
import { Alert, Share, Text, View } from 'react-native';
import { AdminButton, AdminCard, AdminNotice, AdminSectionTitle } from '../shared/AdminUi';

export default function DataExportScreen({ data }: { data: any }) {
  const [sharing, setSharing] = useState(false);
  const exportJson = async () => {
    if (!data || sharing) return;
    setSharing(true);
    try {
      const json = JSON.stringify(data, null, 2);
      const result = await Share.share({
        title: 'BrawlDaily — kopia danych konta',
        message: json,
      });
      if (result.action === Share.sharedAction) {
        Alert.alert('Eksport przygotowany', 'Dane JSON zostały przekazane do wybranej aplikacji.');
      }
    } catch (error) {
      Alert.alert('Eksport nie powiódł się', error instanceof Error ? error.message : 'Nie udało się przygotować kopii danych.');
    } finally {
      setSharing(false);
    }
  };

  const sections = data && typeof data === 'object'
    ? Object.entries(data).map(([key, value]) => ({
        key,
        count: Array.isArray(value) ? value.length : value && typeof value === 'object' ? Object.keys(value as object).length : 1,
      }))
    : [];

  return (
    <View style={{ gap: 12 }}>
      <AdminCard>
        <AdminSectionTitle title="Eksport danych konta" subtitle="Kopia jest pobierana z istniejącego API BrawlDaily; dane nie są usuwane z konta." />
        <AdminNotice tone="info">Wybierz aplikację do udostępnienia kopii JSON — na przykład zapis do plików lub wysłanie na własny adres. Eksport obejmuje wyłącznie dane zwrócone przez endpoint konta.</AdminNotice>
        {sections.map((entry) => (
          <Text key={entry.key} style={{ color: '#AEA6BE', fontSize: 11 }}>
            • {entry.key}: {entry.count} {Array.isArray(data[entry.key]) ? 'pozycji' : 'pól'}
          </Text>
        ))}
        <AdminButton title={sharing ? 'Przygotowywanie…' : 'Udostępnij kopię JSON'} onPress={() => void exportJson()} disabled={sharing || !data} />
      </AdminCard>
    </View>
  );
}
