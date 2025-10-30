// scripts/approve.js
const hre = require("hardhat");

async function main() {
  const CONTRACT = "0x5FbDB2315678afecb367f032d93F642f64180aa3"; // đổi nếu redeploy
  const amount = hre.ethers.parseUnits(process.env.AMOUNT || "200", 18);

  const [owner, spender] = await hre.ethers.getSigners();
  const token = await hre.ethers.getContractAt("MyToken", CONTRACT, owner);

  console.log("Owner :", owner.address);
  console.log("Spender:", spender.address);
  console.log("Approve:", hre.ethers.formatUnits(amount, 18), "MTK");

  const tx = await token.approve(spender.address, amount);
  await tx.wait();

  const alw = await token.allowance(owner.address, spender.address);
  console.log("Allowance hiện tại:", hre.ethers.formatUnits(alw, 18));
}

main().catch((e) => { console.error(e); process.exit(1); });
