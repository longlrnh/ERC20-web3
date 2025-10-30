// scripts/transferFrom.js
const hre = require("hardhat");

async function main() {
  const CONTRACT = "0x5FbDB2315678afecb367f032d93F642f64180aa3"; // đổi nếu redeploy
  const amount = hre.ethers.parseUnits(process.env.AMOUNT || "50", 18);

  const [owner, spender, to] = await hre.ethers.getSigners();
  const tokenAsSpender = await hre.ethers.getContractAt("MyToken", CONTRACT, spender);

  console.log("Spender :", spender.address);
  console.log("From(owner):", owner.address);
  console.log("To       :", to.address);
  console.log("transferFrom:", hre.ethers.formatUnits(amount,18), "MTK");

  const tx = await tokenAsSpender.transferFrom(owner.address, to.address, amount);
  await tx.wait();

  const tokenAsOwner = await hre.ethers.getContractAt("MyToken", CONTRACT, owner);
  const balOwner = await tokenAsOwner.balanceOf(owner.address);
  const balTo = await tokenAsOwner.balanceOf(to.address);
  const alw = await tokenAsOwner.allowance(owner.address, spender.address);

  console.log("Owner balance :", hre.ethers.formatUnits(balOwner, 18));
  console.log("To balance    :", hre.ethers.formatUnits(balTo, 18));
  console.log("Allowance left:", hre.ethers.formatUnits(alw, 18));
}

main().catch((e) => { console.error(e); process.exit(1); });
