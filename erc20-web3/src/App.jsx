// src/App.jsx
import { useEffect, useState } from "react";
import { ethers } from "ethers";
import MyTokenABI from "./abi/MyToken.json";
import ApprovePanel from "./components/ApprovePanel";
import HistoryPanel from "./components/HistoryPanel";   // <-- thêm

const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const CHAIN_ID_HEX = "0x7a69";
const CHAIN_ID_DEC = 31337n;

export default function App() {
  const [provider, setProvider] = useState(null);      // <-- thêm
  const [account, setAccount]   = useState(null);
  const [token, setToken]       = useState(null);
  const [info, setInfo]         = useState({ name: "", symbol: "", balance: "", decimals: 18 });
  const [err, setErr]           = useState("");

  const ensureNetwork = async () => {
    if (!window.ethereum) throw new Error("MetaMask chưa được cài.");
    try {
      await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_ID_HEX }] });
    } catch (e) {
      if (e.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{ chainId: CHAIN_ID_HEX, chainName: "Hardhat Localhost",
            nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
            rpcUrls: ["http://127.0.0.1:8545"] }],
        });
      } else { throw e; }
    }
  };

  const connectWallet = async () => {
    try {
      await ensureNetwork();
      const p = new ethers.BrowserProvider(window.ethereum);
      const net = await p.getNetwork();
      if (net.chainId !== CHAIN_ID_DEC) { setErr("Sai mạng. Hãy chọn Hardhat Localhost (31337)."); return; }

      const [addr] = await window.ethereum.request({ method: "eth_requestAccounts" });
      setAccount(addr);
      setProvider(p);                                   // <-- thêm

      const signer = await p.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, MyTokenABI.abi, signer);
      setToken(contract);
      setErr("");
    } catch (e) { console.error(e); setErr(e.message || "Không thể kết nối ví / contract."); }
  };

  useEffect(() => {
    if (!window.ethereum) return;
    const onAcc = (accs) => setAccount(accs[0]);
    const onChain = () => window.location.reload();
    window.ethereum.on("accountsChanged", onAcc);
    window.ethereum.on("chainChanged", onChain);
    return () => {
      window.ethereum.removeListener("accountsChanged", onAcc);
      window.ethereum.removeListener("chainChanged", onChain);
    };
  }, []);

  useEffect(() => {
    (async () => {
      if (!token || !account) return;
      try {
        const [name, symbol, decimals, bal] = await Promise.all([
          token.name(), token.symbol(), token.decimals(), token.balanceOf(account)
        ]);
        setInfo({ name, symbol, decimals, balance: ethers.formatUnits(bal, Number(decimals||18)) });
        setErr("");
      } catch (e) { console.error(e); setErr("Không đọc được dữ liệu từ contract. Kiểm tra ABI/địa chỉ."); }
    })();
  }, [token, account]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center p-6">
      <h1 className="text-3xl font-bold mb-6 text-blue-700">💎 ERC20 Approve dApp</h1>
      {err && <div className="mb-4 text-red-700 bg-red-100 border border-red-300 px-3 py-2 rounded">{err}</div>}

      {!account ? (
        <button onClick={connectWallet} className="px-6 py-3 bg-blue-600 text-white rounded-lg shadow hover:bg-blue-700">
          Kết nối MetaMask
        </button>
      ) : (
        <div className="w-full max-w-2xl space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-md">
            <p><b>Tài khoản:</b> {account}</p>
            <p><b>Token:</b> {info.name} {info.symbol && `(${info.symbol})`}</p>
            <p><b>Số dư:</b> {info.balance}</p>
            <ApprovePanel token={token} account={account} decimals={Number(info.decimals||18)} />
          </div>

          {/* BẢNG LỊCH SỬ */}
          <HistoryPanel provider={provider} token={token} account={account} decimals={Number(info.decimals||18)} />
        </div>
      )}
    </div>
  );
}
