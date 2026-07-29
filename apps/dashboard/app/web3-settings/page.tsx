async function getEscrows() {
  try {
    const res = await fetch(`${process.env.API_BASE_URL}/v1/web3/escrow`, { cache: 'no-store' });
    if (!res.ok) throw new Error('bad response');
    return res.json();
  } catch {
    return [];
  }
}

export default async function Web3SettingsPage() {
  const escrows = await getEscrows();
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Web3 / P2P settings</h2>
      <p className="text-slate-600 text-sm max-w-xl">
        Escrow contracts track agreed state only. Releasing funds requires a licensed
        custodian integration — see <code className="bg-slate-100 px-1 rounded">web3.provider.ts</code> for
        what is and isn&apos;t wired up yet.
      </p>
      <table className="w-full text-sm bg-white rounded-xl overflow-hidden shadow-sm">
        <thead className="bg-slate-100 text-left">
          <tr><th className="p-3">Counterparty</th><th className="p-3">Amount</th><th className="p-3">Asset</th><th className="p-3">Status</th></tr>
        </thead>
        <tbody>
          {escrows.map((e: any) => (
            <tr key={e.id} className="border-t border-slate-100">
              <td className="p-3">{e.counterpartyRef}</td>
              <td className="p-3">{e.amount}</td>
              <td className="p-3">{e.asset}</td>
              <td className="p-3">{e.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
