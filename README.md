# VaultX

**Private Inactivity-Based Digital Asset Succession on Starknet**, built with [STRK20](https://strk20.starknet.io).

VaultX allows users to park digital assets in a self-custodied vault and privately designate a successor. While the owner stays active (via periodic on-chain heartbeats), they retain 100% control with zero counterparty risk. If the owner ceases checking in beyond a configurable inactivity window, the designated successor can initiate recovery and — after a dispute challenge period — claim the parked assets directly into a private STRK20 shielded balance or connected wallet.

> An **inactivity-triggered asset succession protocol**. Not a will, not death detection, not social recovery.

---

## 🏛️ System Architecture

```
                       ┌───────────────────────────────┐
                       │      Owner Parks Assets       │
                       │    (STRK / ETH via STRK20)    │
                       └───────────────┬───────────────┘
                                       │
                    ┌──────────────────┴──────────────────┐
                    │                                     │
           [Owner Stays Active]                 [Inactivity Timeout]
           • Periodic Heartbeats                • No check-ins for >90 days
           • Rotate Beneficiary Keys            • Status becomes ELIGIBLE
           • Emergency Private Exit             • Successor initiates recovery
                    │                                     │
           [Vault remains ACTIVE]               [14-Day Challenge Window]
                                                • Owner can cancel via Heartbeat
                                                • Dispute resolution time-lock
                                                          │
                                                [Succession Claimed]
                                                • Beneficiary signs with Ephemeral Key
                                                • Assets disburse to Destination Note
                                                • Vault settles to 0 STRK balance
```

---

## 🔐 Zero-Relationship Privacy Model

| Information | On-Chain Visibility | Cryptographic Mechanism |
| :--- | :--- | :--- |
| **Vault Exists / Token / Balance** | Public | Dynamic u256 asset balance |
| **Inactivity & Challenge Timers** | Public | Starknet block timestamp deltas |
| **Owner Wallet Linkage** | **Hidden** | Shielded STRK20 ingress |
| **Successor Identity & Wallet** | **Private** | Poseidon Commitment (`H(PubKey, Salt)`) |
| **Owner ↔ Successor Relationship** | **Zero-Knowledge** | Off-chain ephemeral keypair fragments |
| **Succession Claim Destination** | **Private Note** | Destination-bound ECDSA message signatures |

---

## 📦 Project Structure

```text
VaultX/
├── cairo/                        # Cairo 2.9.2 Smart Contracts
│   ├── src/
│   │   ├── vault_x.cairo         # Core State Machine & Inactivity Logic
│   │   ├── signing.cairo         # Poseidon Hashing & StarkCurve ECDSA Verifier
│   │   ├── types.cairo           # Vault, Status, and Parameter Structs
│   │   ├── interface.cairo       # IVaultX Dispatcher & ABI Definitions
│   │   └── events.cairo          # Heartbeat, Challenge, and Claim Events
│   └── Scarb.toml                # Cairo build & test manifest
│
├── packages/recovery-sdk/        # Client-Side ZK Cryptographic Engine
│   ├── src/
│   │   ├── index.ts              # Key Generation, Poseidon Commitments & SDK API
│   │   └── tests/                # Automated Node test suites
│   └── package.json
│
├── src/                          # Modern React 19 Frontend
│   ├── components/
│   │   └── TemplateObsidian.jsx  # Obsidian Terminal / Dark Glass Cryptographer Interface
│   ├── config/contracts.js       # Network definitions (Sepolia & Sandbox) & ABIs
│   ├── services/starknet.js      # Wallet discovery (Braavos, Argent X, Cartridge)
│   └── App.jsx                   # Protocol state machine & simulation engine
│
├── scripts/                      # Deployment & Testnet Utilities
│   ├── deploy_sepolia.js         # Automated Sepolia contract declaration & deployment
│   ├── setup_deployer.js         # Account generator & address derivation
│   └── check_deployer.js         # Testnet gas balance checker
│
└── PRODUCT.md                    # Detailed product architecture & threat model
```

---

## 🚀 Quickstart & Development

### 1. Install Dependencies
```bash
npm install
npm install --prefix packages/recovery-sdk
```

### 2. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000/](http://localhost:3000/) in your browser.

### 3. Run Automated Unit Tests

* **Run All Tests (SDK + Cairo)**:
  ```bash
  npm test
  ```

* **Cairo Smart Contract Test Suite**:
  ```bash
  scarb --manifest-path cairo/Scarb.toml test
  ```
  *(5/5 passing unit tests covering domain separation, Poseidon commitments, and lifecycle state changes)*.

* **Cryptographic Recovery SDK Test Suite**:
  ```bash
  npm run test:sdk
  ```
  *(8/8 passing tests covering Stark keypairs, URL fragment encoding, and signature binding)*.

### 4. Build for Production
```bash
npm run build
```

---

## 🛡️ License

[MIT](./LICENSE)
