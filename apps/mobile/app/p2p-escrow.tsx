import { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:4000';

export default function P2pEscrowScreen() {
  const [escrows, setEscrows] = useState<any[]>([]);

  useEffect(() => {
    fetch(`${API_BASE_URL}/v1/web3/escrow`)
      .then((r) => r.json())
      .then(setEscrows)
      .catch(() => setEscrows([]));
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>P2P escrow</Text>
      <FlatList
        data={escrows}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text>{item.counterpartyRef}</Text>
            <Text>{item.amount} {item.asset}</Text>
            <Text style={styles.status}>{item.status}</Text>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.hint}>No escrow contracts yet.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24 },
  title: { fontSize: 18, fontWeight: '600', marginBottom: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  status: { color: '#64748B', fontSize: 12 },
  hint: { color: '#64748B', textAlign: 'center', marginTop: 40 },
});
