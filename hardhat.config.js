require("@nomicfoundation/hardhat-toolbox"); // dùng toolbox v4 cho Hardhat 2

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: { optimizer: { enabled: true, runs: 200 } }
  },
  networks: {
    hardhat: {
      // có thể để trống; mặc định là mạng local in-memory
    }
    // sepolia: { url: process.env.SEPOLIA_RPC, accounts: [process.env.PRIVATE_KEY] }
  }
};
