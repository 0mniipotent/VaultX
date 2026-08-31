import { NetworkConfig, VaultData } from '../types';

// Starknet Sepolia & Mainnet Network Configurations
export const STARKNET_NETWORKS: Record<string, NetworkConfig> = {
  sepolia: {
    chainId: '0x534e5f5345504f4c4941', // SN_SEPOLIA
    name: 'Starknet Sepolia',
    rpcUrl: 'https://api.cartridge.gg/x/starknet/sepolia',
    fallbackRpcUrls: [
      'https://starknet-sepolia.drpc.org',
      'https://free-rpc.nethermind.io/sepolia-juno'
    ],
    explorerUrl: 'https://sepolia.starkscan.co',
    voyagerUrl: 'https://sepolia.voyager.online',
    tokens: {
      STRK: {
        address: '0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d',
        decimals: 18,
        symbol: 'STRK',
        name: 'Starknet Token'
      },
      ETH: {
        address: '0x049d36570d4e46f48e99674bd3fcc84644ddd6b96f7c741b1562b82f9e004dc7',
        decimals: 18,
        symbol: 'ETH',
        name: 'Ether'
      },
      USDC: {
        address: '0x053c91253bc9682c04929ca02ed00b3e423f6710d2ee7e0d5ebb06f3ecf368a8',
        decimals: 6,
        symbol: 'USDC',
        name: 'USD Coin'
      }
    },
    vaultXAddress: process.env.NEXT_PUBLIC_VAULTX_ADDRESS || '0x544aa7af47e136ef4efe246010ad74b690201d4bcf09fcca3fd00fa8ccb985c'
  }
};

export const GENESIS_VAULT: VaultData = {
  vaultId: '3',
  token: 'STRK',
  amount: '1.00',
  ownerControlKey: '0x56d7e0bb06b5126c234cb055be1900e1e3d0ef0175db47cca57ade794893cde',
  ownerControlPubKey: '0x56d7e0bb06b5126c234cb055be1900e1e3d0ef0175db47cca57ade794893cde',
  ownerControlPrivKey: '0x49867b218ca6926ba4585a0171bb63d0c6ce61e4ed79159ececfe99f89daba9',
  beneficiaryPubKey: '0x51a3f9b332fe273536e4a954a799c234d5ff8a7143ff7bb8f4221b60b13c51',
  beneficiaryPrivKey: '0x877279cdc5bb006143c725bc55168443a8b703d224738f10738954038ebcee',
  beneficiarySalt: '0x51a3f9b3abd5dd2438',
  beneficiaryCommitment: '0x177e6cd33fce928ad02cbefda184ae639a8a06f3c0ef58a8b8a2ee9ba656850',
  inactivityPeriodDays: 90,
  challengePeriodDays: 14,
  inactivityPeriodSecs: 120,
  challengePeriodSecs: 180,
  lastHeartbeat: 1724945400,
  status: 'ACTIVE'
};

export const getExplorerTxUrl = (txHash: string, network = 'sepolia'): string => {
  const baseUrl = STARKNET_NETWORKS[network]?.explorerUrl || STARKNET_NETWORKS.sepolia.explorerUrl;
  return `${baseUrl}/tx/${txHash}`;
};

export const getExplorerAddressUrl = (address: string, network = 'sepolia'): string => {
  const baseUrl = STARKNET_NETWORKS[network]?.explorerUrl || STARKNET_NETWORKS.sepolia.explorerUrl;
  return `${baseUrl}/contract/${address}`;
};

export const VAULTX_ABI = [
  {
    "type": "impl",
    "name": "VaultXImpl",
    "interface_name": "vault_x::interface::IVaultX"
  },
  {
    "type": "struct",
    "name": "core::integer::u256",
    "members": [
      {
        "name": "low",
        "type": "core::integer::u128"
      },
      {
        "name": "high",
        "type": "core::integer::u128"
      }
    ]
  },
  {
    "type": "enum",
    "name": "vault_x::types::VaultStatus",
    "variants": [
      {
        "name": "Active",
        "type": "()"
      },
      {
        "name": "RecoveryPending",
        "type": "()"
      },
      {
        "name": "Closed",
        "type": "()"
      }
    ]
  },
  {
    "type": "struct",
    "name": "vault_x::types::Vault",
    "members": [
      {
        "name": "token",
        "type": "core::starknet::contract_address::ContractAddress"
      },
      {
        "name": "amount",
        "type": "core::integer::u256"
      },
      {
        "name": "owner_control_pubkey",
        "type": "core::felt252"
      },
      {
        "name": "beneficiary_commitment",
        "type": "core::felt252"
      },
      {
        "name": "beneficiary_pubkey",
        "type": "core::felt252"
      },
      {
        "name": "last_heartbeat",
        "type": "core::integer::u64"
      },
      {
        "name": "inactivity_period",
        "type": "core::integer::u64"
      },
      {
        "name": "challenge_period",
        "type": "core::integer::u64"
      },
      {
        "name": "recovery_started_at",
        "type": "core::integer::u64"
      },
      {
        "name": "owner_nonce",
        "type": "core::integer::u64"
      },
      {
        "name": "beneficiary_nonce",
        "type": "core::integer::u64"
      },
      {
        "name": "status",
        "type": "vault_x::types::VaultStatus"
      }
    ]
  },
  {
    "type": "enum",
    "name": "core::bool",
    "variants": [
      {
        "name": "False",
        "type": "()"
      },
      {
        "name": "True",
        "type": "()"
      }
    ]
  },
  {
    "type": "interface",
    "name": "vault_x::interface::IVaultX",
    "items": [
      {
        "type": "function",
        "name": "fund",
        "inputs": [
          {
            "name": "token",
            "type": "core::starknet::contract_address::ContractAddress"
          },
          {
            "name": "amount",
            "type": "core::integer::u256"
          },
          {
            "name": "owner_control_pubkey",
            "type": "core::felt252"
          },
          {
            "name": "beneficiary_commitment",
            "type": "core::felt252"
          },
          {
            "name": "inactivity_period",
            "type": "core::integer::u64"
          },
          {
            "name": "challenge_period",
            "type": "core::integer::u64"
          }
        ],
        "outputs": [
          {
            "type": "core::integer::u256"
          }
        ],
        "state_mutability": "external"
      },
      {
        "type": "function",
        "name": "heartbeat",
        "inputs": [
          {
            "name": "vault_id",
            "type": "core::integer::u256"
          },
          {
            "name": "nonce",
            "type": "core::integer::u64"
          },
          {
            "name": "deadline",
            "type": "core::integer::u64"
          },
          {
            "name": "signature_r",
            "type": "core::felt252"
          },
          {
            "name": "signature_s",
            "type": "core::felt252"
          }
        ],
        "outputs": [],
        "state_mutability": "external"
      },
      {
        "type": "function",
        "name": "initiate_recovery",
        "inputs": [
          {
            "name": "vault_id",
            "type": "core::integer::u256"
          },
          {
            "name": "beneficiary_pubkey",
            "type": "core::felt252"
          },
          {
            "name": "salt",
            "type": "core::felt252"
          },
          {
            "name": "signature_r",
            "type": "core::felt252"
          },
          {
            "name": "signature_s",
            "type": "core::felt252"
          }
        ],
        "outputs": [],
        "state_mutability": "external"
      },
      {
        "type": "function",
        "name": "recover",
        "inputs": [
          {
            "name": "vault_id",
            "type": "core::integer::u256"
          },
          {
            "name": "open_note_id",
            "type": "core::felt252"
          },
          {
            "name": "beneficiary_nonce",
            "type": "core::integer::u64"
          },
          {
            "name": "signature_r",
            "type": "core::felt252"
          },
          {
            "name": "signature_s",
            "type": "core::felt252"
          }
        ],
        "outputs": [],
        "state_mutability": "external"
      },
      {
        "type": "function",
        "name": "owner_exit",
        "inputs": [
          {
            "name": "vault_id",
            "type": "core::integer::u256"
          },
          {
            "name": "open_note_id",
            "type": "core::felt252"
          },
          {
            "name": "nonce",
            "type": "core::integer::u64"
          },
          {
            "name": "deadline",
            "type": "core::integer::u64"
          },
          {
            "name": "signature_r",
            "type": "core::felt252"
          },
          {
            "name": "signature_s",
            "type": "core::felt252"
          }
        ],
        "outputs": [],
        "state_mutability": "external"
      },
      {
        "type": "function",
        "name": "update_beneficiary",
        "inputs": [
          {
            "name": "vault_id",
            "type": "core::integer::u256"
          },
          {
            "name": "new_commitment",
            "type": "core::felt252"
          },
          {
            "name": "nonce",
            "type": "core::integer::u64"
          },
          {
            "name": "deadline",
            "type": "core::integer::u64"
          },
          {
            "name": "signature_r",
            "type": "core::felt252"
          },
          {
            "name": "signature_s",
            "type": "core::felt252"
          }
        ],
        "outputs": [],
        "state_mutability": "external"
      },
      {
        "type": "function",
        "name": "update_policy",
        "inputs": [
          {
            "name": "vault_id",
            "type": "core::integer::u256"
          },
          {
            "name": "new_inactivity_period",
            "type": "core::integer::u64"
          },
          {
            "name": "new_challenge_period",
            "type": "core::integer::u64"
          },
          {
            "name": "nonce",
            "type": "core::integer::u64"
          },
          {
            "name": "deadline",
            "type": "core::integer::u64"
          },
          {
            "name": "signature_r",
            "type": "core::felt252"
          },
          {
            "name": "signature_s",
            "type": "core::felt252"
          }
        ],
        "outputs": [],
        "state_mutability": "external"
      },
      {
        "type": "function",
        "name": "get_vault",
        "inputs": [
          {
            "name": "vault_id",
            "type": "core::integer::u256"
          }
        ],
        "outputs": [
          {
            "type": "vault_x::types::Vault"
          }
        ],
        "state_mutability": "view"
      },
      {
        "type": "function",
        "name": "get_owner_nonce",
        "inputs": [
          {
            "name": "vault_id",
            "type": "core::integer::u256"
          }
        ],
        "outputs": [
          {
            "type": "core::integer::u64"
          }
        ],
        "state_mutability": "view"
      },
      {
        "type": "function",
        "name": "get_beneficiary_nonce",
        "inputs": [
          {
            "name": "vault_id",
            "type": "core::integer::u256"
          }
        ],
        "outputs": [
          {
            "type": "core::integer::u64"
          }
        ],
        "state_mutability": "view"
      },
      {
        "type": "function",
        "name": "is_recovery_eligible",
        "inputs": [
          {
            "name": "vault_id",
            "type": "core::integer::u256"
          }
        ],
        "outputs": [
          {
            "type": "core::bool"
          }
        ],
        "state_mutability": "view"
      },
      {
        "type": "function",
        "name": "is_recoverable",
        "inputs": [
          {
            "name": "vault_id",
            "type": "core::integer::u256"
          }
        ],
        "outputs": [
          {
            "type": "core::bool"
          }
        ],
        "state_mutability": "view"
      },
      {
        "type": "function",
        "name": "get_vault_count",
        "inputs": [],
        "outputs": [
          {
            "type": "core::integer::u256"
          }
        ],
        "state_mutability": "view"
      },
      {
        "type": "function",
        "name": "get_pool_address",
        "inputs": [],
        "outputs": [
          {
            "type": "core::starknet::contract_address::ContractAddress"
          }
        ],
        "state_mutability": "view"
      }
    ]
  },
  {
    "type": "constructor",
    "name": "constructor",
    "inputs": [
      {
        "name": "strk20_pool",
        "type": "core::starknet::contract_address::ContractAddress"
      }
    ]
  },
  {
    "type": "event",
    "name": "vault_x::vault_x::VaultX::VaultFunded",
    "kind": "struct",
    "members": [
      {
        "name": "vault_id",
        "type": "core::integer::u256",
        "kind": "key"
      },
      {
        "name": "token",
        "type": "core::starknet::contract_address::ContractAddress",
        "kind": "data"
      },
      {
        "name": "amount",
        "type": "core::integer::u256",
        "kind": "data"
      },
      {
        "name": "owner_control_pubkey",
        "type": "core::felt252",
        "kind": "data"
      },
      {
        "name": "beneficiary_commitment",
        "type": "core::felt252",
        "kind": "data"
      },
      {
        "name": "inactivity_period",
        "type": "core::integer::u64",
        "kind": "data"
      },
      {
        "name": "challenge_period",
        "type": "core::integer::u64",
        "kind": "data"
      }
    ]
  },
  {
    "type": "event",
    "name": "vault_x::vault_x::VaultX::HeartbeatRecorded",
    "kind": "struct",
    "members": [
      {
        "name": "vault_id",
        "type": "core::integer::u256",
        "kind": "key"
      },
      {
        "name": "new_heartbeat",
        "type": "core::integer::u64",
        "kind": "data"
      },
      {
        "name": "owner_nonce",
        "type": "core::integer::u64",
        "kind": "data"
      }
    ]
  },
  {
    "type": "event",
    "name": "vault_x::vault_x::VaultX::RecoveryInitiated",
    "kind": "struct",
    "members": [
      {
        "name": "vault_id",
        "type": "core::integer::u256",
        "kind": "key"
      },
      {
        "name": "recovery_started_at",
        "type": "core::integer::u64",
        "kind": "data"
      },
      {
        "name": "challenge_ends_at",
        "type": "core::integer::u64",
        "kind": "data"
      }
    ]
  },
  {
    "type": "event",
    "name": "vault_x::vault_x::VaultX::RecoveryCancelled",
    "kind": "struct",
    "members": [
      {
        "name": "vault_id",
        "type": "core::integer::u256",
        "kind": "key"
      },
      {
        "name": "cancelled_at",
        "type": "core::integer::u64",
        "kind": "data"
      }
    ]
  },
  {
    "type": "event",
    "name": "vault_x::vault_x::VaultX::VaultRecovered",
    "kind": "struct",
    "members": [
      {
        "name": "vault_id",
        "type": "core::integer::u256",
        "kind": "key"
      },
      {
        "name": "amount",
        "type": "core::integer::u256",
        "kind": "data"
      },
      {
        "name": "open_note_id",
        "type": "core::felt252",
        "kind": "data"
      },
      {
        "name": "recovered_at",
        "type": "core::integer::u64",
        "kind": "data"
      }
    ]
  },
  {
    "type": "event",
    "name": "vault_x::vault_x::VaultX::OwnerExitCompleted",
    "kind": "struct",
    "members": [
      {
        "name": "vault_id",
        "type": "core::integer::u256",
        "kind": "key"
      },
      {
        "name": "amount",
        "type": "core::integer::u256",
        "kind": "data"
      },
      {
        "name": "open_note_id",
        "type": "core::felt252",
        "kind": "data"
      },
      {
        "name": "exited_at",
        "type": "core::integer::u64",
        "kind": "data"
      }
    ]
  },
  {
    "type": "event",
    "name": "vault_x::vault_x::VaultX::BeneficiaryUpdated",
    "kind": "struct",
    "members": [
      {
        "name": "vault_id",
        "type": "core::integer::u256",
        "kind": "key"
      },
      {
        "name": "new_commitment",
        "type": "core::felt252",
        "kind": "data"
      }
    ]
  },
  {
    "type": "event",
    "name": "vault_x::vault_x::VaultX::PolicyUpdated",
    "kind": "struct",
    "members": [
      {
        "name": "vault_id",
        "type": "core::integer::u256",
        "kind": "key"
      },
      {
        "name": "new_inactivity_period",
        "type": "core::integer::u64",
        "kind": "data"
      },
      {
        "name": "new_challenge_period",
        "type": "core::integer::u64",
        "kind": "data"
      }
    ]
  },
  {
    "type": "event",
    "name": "vault_x::vault_x::VaultX::Event",
    "kind": "enum",
    "variants": [
      {
        "name": "VaultFunded",
        "type": "vault_x::vault_x::VaultX::VaultFunded",
        "kind": "nested"
      },
      {
        "name": "HeartbeatRecorded",
        "type": "vault_x::vault_x::VaultX::HeartbeatRecorded",
        "kind": "nested"
      },
      {
        "name": "RecoveryInitiated",
        "type": "vault_x::vault_x::VaultX::RecoveryInitiated",
        "kind": "nested"
      },
      {
        "name": "RecoveryCancelled",
        "type": "vault_x::vault_x::VaultX::RecoveryCancelled",
        "kind": "nested"
      },
      {
        "name": "VaultRecovered",
        "type": "vault_x::vault_x::VaultX::VaultRecovered",
        "kind": "nested"
      },
      {
        "name": "OwnerExitCompleted",
        "type": "vault_x::vault_x::VaultX::OwnerExitCompleted",
        "kind": "nested"
      },
      {
        "name": "BeneficiaryUpdated",
        "type": "vault_x::vault_x::VaultX::BeneficiaryUpdated",
        "kind": "nested"
      },
      {
        "name": "PolicyUpdated",
        "type": "vault_x::vault_x::VaultX::PolicyUpdated",
        "kind": "nested"
      }
    ]
  }
];

export const ERC20_ABI = [
  {
    type: 'function',
    name: 'balance_of',
    inputs: [{ name: 'account', type: 'core::starknet::contract_address::ContractAddress' }],
    outputs: [{ name: 'balance', type: 'core::integer::u256' }],
    state_mutability: 'view'
  },
  {
    type: 'function',
    name: 'balanceOf',
    inputs: [{ name: 'account', type: 'core::starknet::contract_address::ContractAddress' }],
    outputs: [{ name: 'balance', type: 'core::integer::u256' }],
    state_mutability: 'view'
  },
  {
    type: 'function',
    name: 'transfer',
    inputs: [
      { name: 'recipient', type: 'core::starknet::contract_address::ContractAddress' },
      { name: 'amount', type: 'core::integer::u256' }
    ],
    outputs: [{ name: 'success', type: 'core::bool' }],
    state_mutability: 'external'
  },
  {
    type: 'function',
    name: 'approve',
    inputs: [
      { name: 'spender', type: 'core::starknet::contract_address::ContractAddress' },
      { name: 'amount', type: 'core::integer::u256' }
    ],
    outputs: [{ name: 'success', type: 'core::bool' }],
    state_mutability: 'external'
  }
];
