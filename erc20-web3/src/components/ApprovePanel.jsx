import { useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";

const keyFor = (tokenAddr, owner) => `allow_spenders_${tokenAddr}_${owner}`;

// util đơn giản
const isAddr = (a) => {
  try { return ethers.isAddress(a); } catch { return false; }
};

export default function ApprovePanel({ token, account, decimals = 18 }) {
  const tokenAddr = token?.target?.toString?.() || ""; // ethers v6
  const storageKey = useMemo(() => keyFor(tokenAddr, account), [tokenAddr, account]);

  const [spender, setSpender] = useState("");
  const [amount, setAmount]   = useState("");
  const [allowance, setAllowance] = useState(null);
  const [spenders, setSpenders]   = useState([]);     // danh sách spender đã lưu
  const [table, setTable]         = useState([]);     // [{spender, allowance}]
  const [logs, setLogs]           = useState([]);     // lịch sử Approval
  const [loading, setLoading]     = useState(false);
  const [msg, setMsg]             = useState("");

  // load danh sách spender đã lưu (localStorage)
  useEffect(() => {
    if (!storageKey) return;
    const raw = localStorage.getItem(storageKey);
    setSpenders(raw ? JSON.parse(raw) : []);
  }, [storageKey]);

  // lưu lại khi thay đổi
  useEffect(() => {
    if (!storageKey) return;
    localStorage.setItem(storageKey, JSON.stringify(spenders));
  }, [storageKey, spenders]);

  // đọc allowance cho 1 spender
  const readAllowance = async (s) => {
    const a = await token.allowance(account, s);
    return ethers.formatUnits(a, decimals);
  };

  // nạp bảng allowance cho các spender đã lưu
  const refreshTable = async () => {
    if (!token || !account) return;
    const rows = await Promise.all(
      spenders.map(async (s) => ({ spender: s, allowance: await readAllowance(s) }))
    );
    setTable(rows);
  };

  // nạp lịch sử Approval (quá khứ)
  const loadLogs = async () => {
    if (!token || !account) return;
    const filter = token.filters.Approval(account); // owner = account
    const events = await token.queryFilter(filter, 0, "latest");
    const rows = events.map((e) => {
      const { owner, spender, value } = e.args;
      return {
        owner, spender,
        amount: ethers.formatUnits(value, decimals),
        tx: e.transactionHash,
        blockNumber: e.blockNumber,
      };
    }).reverse(); // mới nhất trước
    setLogs(rows);
  };

  // lắng nghe Approval (realtime)
  useEffect(() => {
    if (!token || !account) return;
    const listener = (owner, spender, value, event) => {
      if (owner.toLowerCase() !== account.toLowerCase()) return;
      const amt = ethers.formatUnits(value, decimals);
      setLogs((old) => [{ owner, spender, amount: amt, tx: event.transactionHash, blockNumber: event.blockNumber }, ...old]);
      // đồng bộ bảng
      if (spenders.includes(spender)) {
        readAllowance(spender).then((alw) => {
          setTable((t) => t.map((row) => row.spender === spender ? { ...row, allowance: alw } : row));
        });
      }
    };
    token.on("Approval", listener);
    return () => token.removeListener("Approval", listener);
  }, [token, account, decimals, spenders]);

  // nạp bảng & logs lần đầu
  useEffect(() => { refreshTable(); loadLogs(); /* eslint-disable-next-line */ }, [token, account]);

  const addSpender = async () => {
    setMsg("");
    if (!isAddr(spender)) { setMsg("Địa chỉ spender không hợp lệ."); return; }
    if (!spenders.includes(spender)) setSpenders([spender, ...spenders]);
    await refreshTable();
  };

  const checkOne = async () => {
    setMsg("");
    if (!isAddr(spender)) { setMsg("Địa chỉ spender không hợp lệ."); return; }
    const a = await readAllowance(spender);
    setAllowance(a);
    if (!spenders.includes(spender)) setSpenders([spender, ...spenders]);
  };

  const approveSpender = async () => {
    setMsg("");
    if (!isAddr(spender)) { setMsg("Địa chỉ spender không hợp lệ."); return; }
    if (!amount) { setMsg("Nhập số lượng token."); return; }
    setLoading(true);
    try {
      const tx = await token.approve(spender, ethers.parseUnits(String(amount), decimals));
      await tx.wait();
      setMsg("✅ Approve thành công.");
      setAllowance(await readAllowance(spender));
      if (!spenders.includes(spender)) setSpenders([spender, ...spenders]);
      await refreshTable();
    } catch (e) {
      console.error(e); setMsg("❌ Approve thất bại.");
    } finally { setLoading(false); }
  };

  const revokeSpender = async () => {
    setMsg("");
    if (!isAddr(spender)) { setMsg("Địa chỉ spender không hợp lệ."); return; }
    setLoading(true);
    try {
      const tx = await token.approve(spender, 0);
      await tx.wait();
      setMsg("🚫 Đã huỷ quyền.");
      setAllowance(await readAllowance(spender));
      await refreshTable();
    } catch (e) {
      console.error(e); setMsg("❌ Revoke thất bại.");
    } finally { setLoading(false); }
  };

  const removeFromList = (s) => setSpenders(spenders.filter((x) => x !== s));

  return (
    <div className="mt-6 border p-4 rounded-lg shadow-inner">
      <h2 className="text-lg font-semibold mb-3">Quản lý Allowance</h2>

      {msg && <div className="mb-3 text-sm text-gray-800">{msg}</div>}

      <input
        placeholder="Địa chỉ spender"
        value={spender}
        onChange={(e) => setSpender(e.target.value.trim())}
        className="border p-2 w-full mb-2 rounded"
      />
      <input
        placeholder="Số lượng token"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className="border p-2 w-full mb-3 rounded"
      />

      <div className="flex gap-2">
        <button onClick={approveSpender} disabled={loading} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:opacity-60">
          Approve
        </button>
        <button onClick={checkOne} disabled={loading} className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 disabled:opacity-60">
          Check
        </button>
        <button onClick={revokeSpender} disabled={loading} className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 disabled:opacity-60">
          Revoke
        </button>
        <button onClick={addSpender} disabled={loading} className="bg-gray-200 px-3 py-2 rounded hover:bg-gray-300">
          + Lưu spender
        </button>
      </div>

      {allowance !== null && (
        <p className="mt-3 text-sm text-gray-700">Allowance (spender hiện tại): <b>{allowance}</b></p>
      )}

      {/* Bảng tổng hợp allowance các spender đã lưu */}
      {table.length > 0 && (
        <div className="mt-5">
          <div className="font-semibold mb-2">Danh sách spender đã lưu</div>
          <div className="border rounded">
            <table className="w-full text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="text-left p-2">Spender</th>
                  <th className="text-right p-2">Allowance</th>
                  <th className="p-2">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {table.map((r) => (
                  <tr key={r.spender} className="border-t">
                    <td className="p-2 font-mono">{r.spender}</td>
                    <td className="p-2 text-right">{r.allowance}</td>
                    <td className="p-2 text-center">
                      <button onClick={() => { setSpender(r.spender); setAllowance(r.allowance); }} className="text-blue-600 hover:underline mr-2">Chọn</button>
                      <button onClick={() => removeFromList(r.spender)} className="text-red-600 hover:underline">Xoá</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Lịch sử Approval */}
      {logs.length > 0 && (
        <div className="mt-6">
          <div className="font-semibold mb-2">Lịch sử Approval (owner = tài khoản hiện tại)</div>
          <ul className="space-y-1 max-h-40 overflow-auto text-sm">
            {logs.map((l, i) => (
              <li key={i} className="border rounded p-2">
                <div className="font-mono truncate">spender: {l.spender}</div>
                <div>amount: {l.amount}</div>
                <div className="font-mono truncate">tx: {l.tx}</div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
