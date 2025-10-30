// src/components/HistoryPanel.jsx
import { useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";

function shorten(a) { return a ? a.slice(0, 6) + "..." + a.slice(-4) : ""; }
function fmt(n, d=18) { try { return ethers.formatUnits(n, d); } catch { return "0"; } }

export default function HistoryPanel({ provider, token, account, decimals = 18 }) {
  const [rows, setRows] = useState([]);     // {type, role, amount, from, to, owner, spender, tx, block}
  const tokenAddr = useMemo(() => token?.target?.toString?.() || "", [token]);

  // Hợp nhất và sắp xếp
  const addRows = (arr) => setRows((old) =>
    [...arr, ...old].sort((a,b) => b.block - a.block).slice(0, 200)
  );

  // Tải lịch sử quá khứ
  useEffect(() => {
    (async () => {
      if (!provider || !token || !account) return;
      const acc = account.toLowerCase();
      const res = [];

      // Approval: owner = account
      const ap1 = await token.queryFilter(token.filters.Approval(account, null), 0, "latest");
      for (const e of ap1) {
        res.push({ type:"Approval", role:"Owner",
          amount: fmt(e.args.value, decimals), owner: e.args.owner, spender: e.args.spender,
          tx: e.transactionHash, block: e.blockNumber
        });
      }

      // Approval: spender = account
      const ap2 = await token.queryFilter(token.filters.Approval(null, account), 0, "latest");
      for (const e of ap2) {
        res.push({ type:"Approval", role:"Spender",
          amount: fmt(e.args.value, decimals), owner: e.args.owner, spender: e.args.spender,
          tx: e.transactionHash, block: e.blockNumber
        });
      }

      // Transfer: from = account
      const tf1 = await token.queryFilter(token.filters.Transfer(account, null), 0, "latest");
      for (const e of tf1) {
        // phân biệt transferFrom bằng cách xem ai gửi tx
        const tx = await provider.getTransaction(e.transactionHash);
        const by = tx?.from;
        const isTF = by?.toLowerCase() !== e.args.from.toLowerCase(); // spender khác owner
        res.push({ type: isTF ? "TransferFrom" : "Transfer",
          role: "From", amount: fmt(e.args.value, decimals),
          from: e.args.from, to: e.args.to, spender: isTF ? by : undefined,
          tx: e.transactionHash, block: e.blockNumber
        });
      }

      // Transfer: to = account
      const tf2 = await token.queryFilter(token.filters.Transfer(null, account), 0, "latest");
      for (const e of tf2) {
        const tx = await provider.getTransaction(e.transactionHash);
        const by = tx?.from;
        const isTF = by?.toLowerCase() !== e.args.from.toLowerCase();
        res.push({ type: isTF ? "TransferFrom" : "Transfer",
          role: "To", amount: fmt(e.args.value, decimals),
          from: e.args.from, to: e.args.to, spender: isTF ? by : undefined,
          tx: e.transactionHash, block: e.blockNumber
        });
      }

      addRows(res);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, tokenAddr, account, decimals]);

  // Lắng nghe realtime
  useEffect(() => {
    if (!provider || !token || !account) return;
    const onApproval = async (owner, spender, value, ev) => {
      if (owner.toLowerCase() !== account.toLowerCase() &&
          spender.toLowerCase() !== account.toLowerCase()) return;
      addRows([{ type:"Approval",
        role: owner.toLowerCase() === account.toLowerCase() ? "Owner" : "Spender",
        amount: fmt(value, decimals), owner, spender, tx: ev.transactionHash, block: ev.blockNumber }]);
    };
    const onTransfer = async (from, to, value, ev) => {
      if (from.toLowerCase() !== account.toLowerCase() &&
          to.toLowerCase()   !== account.toLowerCase()) return;
      const tx = await provider.getTransaction(ev.transactionHash);
      const isTF = tx?.from?.toLowerCase() !== from.toLowerCase();
      addRows([{ type: isTF ? "TransferFrom" : "Transfer",
        role: from.toLowerCase() === account.toLowerCase() ? "From" : "To",
        amount: fmt(value, decimals), from, to, spender: isTF ? tx.from : undefined,
        tx: ev.transactionHash, block: ev.blockNumber }]);
    };
    token.on("Approval", onApproval);
    token.on("Transfer", onTransfer);
    return () => {
      token.removeListener("Approval", onApproval);
      token.removeListener("Transfer", onTransfer);
    };
  }, [provider, token, account, decimals]);

  return (
    <div className="bg-white p-6 rounded-xl shadow-md">
      <h2 className="text-lg font-semibold mb-3">Lịch sử giao dịch liên quan đến bạn</h2>
      {rows.length === 0 ? (
        <div className="text-sm text-gray-600">Chưa có sự kiện nào.</div>
      ) : (
        <div className="border rounded overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-100">
              <tr>
                <th className="text-left p-2">Block</th>
                <th className="text-left p-2">Loại</th>
                <th className="text-left p-2">Vai trò</th>
                <th className="text-left p-2">Chi tiết</th>
                <th className="text-right p-2">Số lượng</th>
                <th className="text-left p-2">Tx</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t">
                  <td className="p-2">{r.block}</td>
                  <td className="p-2">{r.type}</td>
                  <td className="p-2">{r.role}</td>
                  <td className="p-2 font-mono">
                    {r.type === "Approval" ? (
                      <>owner: {shorten(r.owner)} → spender: {shorten(r.spender)}</>
                    ) : (
                      <>
                        from: {shorten(r.from)} → to: {shorten(r.to)}
                        {r.spender && <span className="ml-2 text-xs text-gray-600">(spender: {shorten(r.spender)})</span>}
                      </>
                    )}
                  </td>
                  <td className="p-2 text-right">{r.amount}</td>
                  <td className="p-2 font-mono">{shorten(r.tx)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="text-xs text-gray-500 mt-2">Hiển thị tối đa 200 sự kiện gần nhất. Tự động cập nhật realtime.</div>
    </div>
  );
}
