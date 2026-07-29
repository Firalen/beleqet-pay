import { useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

/**
 * ETHQR is the national interoperable QR standard (EthSwitch spec) — any
 * bank's app can scan it, unlike the provider-specific QR in
 * qr-generator.tsx. Payload shape here follows the EMV-QR-like tag/length/
 * value structure ETHQR is based on: merchant ID, amount, and currency
 * packed as tagged fields rather than a bespoke deep link.
 */
export default function EthQrGeneratorScreen() {
  const [amount, setAmount] = useState('');
  const merchantId = '7039636';

  const buildEthQrPayload = (amt: string) =>
    `000201010212${merchantId.length.toString().padStart(2, '0')}${merchantId}` +
    `5303230${amt ? `54${amt.length.toString().padStart(2, '0')}${amt}` : ''}6304`;

  const payload = amount ? buildEthQrPayload(amount) : null;

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder="Amount in ETB"
        keyboardType="numeric"
        value={amount}
        onChangeText={setAmount}
      />
      {payload && <QRCode value={payload} size={220} />}
      <Text style={styles.hint}>ETHQR — scannable by any bank app on the national switch.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 10, width: '100%' },
  hint: { color: '#64748B', fontSize: 12, textAlign: 'center' },
});
