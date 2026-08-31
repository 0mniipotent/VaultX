import { 
  RpcProvider, 
  Contract, 
  cairo, 
  CallData, 
  num, 
  uint256, 
  constants,
  ec,
  hash
} from 'starknet';
import { 
  STARKNET_NETWORKS, 
  VAULTX_ABI, 
  ERC20_ABI, 
  GENESIS_VAULT,
  getExplorerTxUrl 
} from '../config/contracts';
import { 
  ConnectedWallet, 
  AvailableWalletInfo, 
  VaultData, 
  VaultStatus 
} from '../types';
import {
  hashInitiateRecoveryMessage,
  hashRecoverMessage,
  signMessageHash
} from '@vaultx/recovery-sdk';

export const VAULTX_CLASS_HASH = '0x036078334509b514626504edc9fb252328d1a240e4e948bef8d0c08dff45927f';
export const UDC_ADDRESS = '0x041a78e741e5af2fec34b695679bc6891742439f7afb84150e132fa079796213';

// Cache active RPC providers
const rpcProviders: Record<string, RpcProvider> = {};

export function getRpcProvider(network = 'sepolia'): RpcProvider {
  if (!rpcProviders[network]) {
    const rpcUrl = STARKNET_NETWORKS[network]?.rpcUrl || STARKNET_NETWORKS.sepolia.rpcUrl;
    rpcProviders[network] = new RpcProvider({ nodeUrl: rpcUrl });
  }
  return rpcProviders[network];
}

/**
 * Get active VaultX contract address (either custom fresh deployed or default)
 */
export function getActiveVaultXAddress(network = 'sepolia'): string {
  return process.env.NEXT_PUBLIC_VAULTX_ADDRESS || STARKNET_NETWORKS[network]?.vaultXAddress || '0x544aa7af47e136ef4efe246010ad74b690201d4bcf09fcca3fd00fa8ccb985c';
}

export function setActiveVaultXAddress(address: string) {
  if (typeof window !== 'undefined') {
    try {
      if (address && address.startsWith('0x')) {
        localStorage.setItem('vaultx_custom_contract', address);
      } else {
        localStorage.removeItem('vaultx_custom_contract');
      }
    } catch {}
  }
}

export interface StoredVaultKeys {
  vaultId: string;
  ownerControlPrivKey?: string;
  ownerControlPubKey?: string;
  beneficiaryPrivKey?: string;
  beneficiaryPubKey?: string;
  beneficiarySalt?: string;
  beneficiaryCommitment?: string;
}

/**
 * Persist vault cryptographic keys in browser storage
 */
export function saveVaultKeys(keys: StoredVaultKeys) {
  if (typeof window === 'undefined') return;
  try {
    const key = `vaultx_keys_${keys.vaultId}`;
    localStorage.setItem(key, JSON.stringify(keys));
    if (keys.ownerControlPubKey) {
      localStorage.setItem(`vaultx_pub_${keys.ownerControlPubKey.toLowerCase()}`, JSON.stringify(keys));
    }
    if (keys.beneficiaryCommitment) {
      localStorage.setItem(`vaultx_commit_${keys.beneficiaryCommitment.toLowerCase()}`, JSON.stringify(keys));
    }
    const known = JSON.parse(localStorage.getItem('vaultx_known_vaults') || '[]');
    if (!known.includes(keys.vaultId)) {
      known.push(keys.vaultId);
      localStorage.setItem('vaultx_known_vaults', JSON.stringify(known));
    }
  } catch (e) {
    console.warn('Could not save vault keys to localStorage:', e);
  }
}

/**
 * Clear all locally stored vault keys and session data
 */
export function clearAllStoredVaults() {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('vaultx_keys_') || k.startsWith('vaultx_known_vaults') || k.startsWith('vaultx_pub_') || k.startsWith('vaultx_commit_') || k.startsWith('vaultx_'))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
  } catch (e) {
    console.warn('Could not clear stored vaults:', e);
  }
}

/**
 * Load persisted cryptographic keys for a given vault with smart public-key & commitment fallback
 */
export function loadVaultKeys(
  vaultId: string | number,
  expectedOwnerPubKey?: string,
  expectedCommitment?: string
): StoredVaultKeys | null {
  if (typeof window === 'undefined') return null;
  try {
    const strId = String(vaultId);
    const key = `vaultx_keys_${strId}`;
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed: StoredVaultKeys = JSON.parse(raw);
      if (!expectedOwnerPubKey || !parsed.ownerControlPubKey || BigInt(parsed.ownerControlPubKey) === BigInt(expectedOwnerPubKey)) {
        return parsed;
      }
    }

    // Fallback 1: Search by owner public key directly
    if (expectedOwnerPubKey) {
      const pubMatch = localStorage.getItem(`vaultx_pub_${expectedOwnerPubKey.toLowerCase()}`);
      if (pubMatch) return JSON.parse(pubMatch);
    }

    // Fallback 2: Search by beneficiary commitment directly
    if (expectedCommitment) {
      const commitMatch = localStorage.getItem(`vaultx_commit_${expectedCommitment.toLowerCase()}`);
      if (commitMatch) return JSON.parse(commitMatch);
    }

    // Fallback 3: Iterate all stored vault keys in localStorage to find matching cryptographic material
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('vaultx_keys_')) {
        try {
          const item: StoredVaultKeys = JSON.parse(localStorage.getItem(k) || '{}');
          if (expectedOwnerPubKey && item.ownerControlPubKey && BigInt(item.ownerControlPubKey) === BigInt(expectedOwnerPubKey)) {
            return item;
          }
          if (expectedCommitment && item.beneficiaryCommitment && BigInt(item.beneficiaryCommitment) === BigInt(expectedCommitment)) {
            return item;
          }
        } catch {}
      }
    }
    
    // Genesis test vault (#3) fallback
    if (strId === '3') {
      return {
        vaultId: '3',
        ownerControlPrivKey: GENESIS_VAULT.ownerControlPrivKey,
        ownerControlPubKey: GENESIS_VAULT.ownerControlPubKey,
        beneficiaryPrivKey: GENESIS_VAULT.beneficiaryPrivKey,
        beneficiaryPubKey: GENESIS_VAULT.beneficiaryPubKey,
        beneficiarySalt: GENESIS_VAULT.beneficiarySalt,
        beneficiaryCommitment: GENESIS_VAULT.beneficiaryCommitment
      };
    }
  } catch (e) {
    console.warn('Could not load vault keys from localStorage:', e);
  }
  return null;
}

/**
 * Discovers currently installed Starknet browser extensions and supported signers
 */
export function getAvailableWallets(): AvailableWalletInfo[] {
  const wallets: AvailableWalletInfo[] = [];

  if (typeof window !== 'undefined') {
    const win = window as any;

    // 1. Check for Braavos
    const isBraavos = !!(
      win['starknet-braavos'] || 
      win.starknet_braavos || 
      win.starknetBraavos ||
      (win.starknet && (win.starknet.id === 'braavos' || win.starknet.name?.toLowerCase().includes('braavos')))
    );

    // 2. Check for Argent X
    const isArgent = !!(
      win['starknet-argentX'] || 
      win.starknet_argentX || 
      win.starknetArgentX ||
      (win.starknet && (win.starknet.id === 'argentX' || win.starknet.id === 'argent' || win.starknet.name?.toLowerCase().includes('argent')))
    );

    // 3. Check for Cartridge Controller
    const isCartridge = !!(
      win['starknet-cartridge'] ||
      win.starknet_cartridge ||
      (win.starknet && (win.starknet.id === 'cartridge' || win.starknet.name?.toLowerCase().includes('cartridge')))
    );

    // Braavos item
    wallets.push({
      id: 'braavos',
      name: 'Braavos Wallet',
      desc: isBraavos ? 'Extension Detected (Ready)' : 'Starknet Smart Contract Wallet',
      icon: '🦁',
      downloadUrl: 'https://braavos.app/download/',
      isInstalled: isBraavos,
      installed: isBraavos
    });

    // Argent X item
    wallets.push({
      id: 'argentX',
      name: 'Argent X',
      desc: isArgent ? 'Extension Detected (Ready)' : 'Starknet Browser Extension',
      icon: '🛡️',
      downloadUrl: 'https://www.argent.xyz/argent-x/',
      isInstalled: isArgent,
      installed: isArgent
    });

    // Cartridge Passkey item
    wallets.push({
      id: 'cartridge',
      name: 'Cartridge Controller',
      desc: isCartridge ? 'Controller Detected' : 'Web Passkeys / Gasless Session',
      icon: '🎮',
      downloadUrl: 'https://controller.cartridge.gg/',
      isInstalled: isCartridge,
      installed: isCartridge,
      isWebCompatible: true
    });

    // Generic Injected Starknet Wallet
    if (win.starknet && !isBraavos && !isArgent && !isCartridge) {
      const genericId = win.starknet.id || 'starknet_injected';
      wallets.push({
        id: genericId,
        name: win.starknet.name || 'Injected Starknet Wallet',
        desc: 'Browser Extension Ready',
        icon: '⚡',
        downloadUrl: 'https://www.starknet.io/en/ecosystem/wallets',
        isInstalled: true,
        installed: true
      });
    }
  }

  return wallets;
}

/**
 * Connect to an injected Starknet wallet provider
 */
export async function connectWallet(walletId: string, network = 'sepolia'): Promise<ConnectedWallet> {
  if (typeof window === 'undefined') {
    throw new Error('Browser window environment is required to connect wallet.');
  }

  const win = window as any;
  let provider: any = null;

  if (walletId === 'braavos') {
    provider = win['starknet-braavos'] || win.starknet_braavos || win.starknetBraavos;
    if (!provider && win.starknet && (win.starknet.id === 'braavos' || win.starknet.name?.toLowerCase().includes('braavos'))) {
      provider = win.starknet;
    }
  } else if (walletId === 'argentX' || walletId === 'argent') {
    provider = win['starknet-argentX'] || win.starknet_argentX || win.starknetArgentX;
    if (!provider && win.starknet && (win.starknet.id === 'argentX' || win.starknet.id === 'argent' || win.starknet.name?.toLowerCase().includes('argent'))) {
      provider = win.starknet;
    }
  } else if (walletId === 'cartridge') {
    provider = win['starknet-cartridge'] || win.starknet_cartridge;
    if (!provider && win.starknet && (win.starknet.id === 'cartridge' || win.starknet.name?.toLowerCase().includes('cartridge'))) {
      provider = win.starknet;
    }
  } else if (walletId === 'starknet' || walletId === 'starknet_injected') {
    provider = win.starknet;
  }

  if (!provider && win.starknet) {
    provider = win.starknet;
  }

  if (!provider) {
    const walletName = walletId === 'braavos' ? 'Braavos Wallet' : walletId === 'argentX' ? 'Argent X' : walletId;
    const downloadUrl = walletId === 'braavos' ? 'https://braavos.app/download/' : 'https://www.argent.xyz/argent-x/';
    const err = new Error(`Extension "${walletName}" was not found in your browser. Please install or ensure it is enabled.`) as any;
    err.isNotInstalled = true;
    err.walletId = walletId;
    err.walletName = walletName;
    err.downloadUrl = downloadUrl;
    throw err;
  }

  let selectedAddress = '';

  // Explicitly request accounts / enable provider to bind account instance
  if (typeof provider.request === 'function') {
    try {
      const reqAccounts = await provider.request({ type: 'wallet_requestAccounts' });
      if (Array.isArray(reqAccounts) && reqAccounts.length > 0) {
        selectedAddress = reqAccounts[0];
      }
    } catch (err: any) {
      if (err?.code === 4001 || err?.message?.toLowerCase().includes('reject') || err?.message?.toLowerCase().includes('cancel') || err?.message?.toLowerCase().includes('user abort')) {
        throw new Error('Connection request was cancelled by user.');
      }
    }
  }

  if (!selectedAddress && typeof provider.enable === 'function') {
    try {
      const enableAccounts = await provider.enable();
      if (Array.isArray(enableAccounts) && enableAccounts.length > 0) {
        selectedAddress = enableAccounts[0];
      }
    } catch (err: any) {
      if (err?.code === 4001 || err?.message?.toLowerCase().includes('reject') || err?.message?.toLowerCase().includes('cancel')) {
        throw new Error('Connection request was cancelled by user.');
      }
    }
  }

  if (!selectedAddress) {
    selectedAddress = provider.selectedAddress || provider.account?.address || provider.address || '';
  }

  if (!selectedAddress) {
    throw new Error('No active account detected in your connected wallet. Please unlock your wallet and approve connection.');
  }

  const chainId = provider.chainId || provider.provider?.chainId || STARKNET_NETWORKS[network]?.chainId || '0x534e5f5345504f4c4941';
  const effectiveAccount = provider.account || provider;

  return {
    address: selectedAddress,
    chainId,
    account: effectiveAccount,
    walletId,
    walletName: provider.name || (walletId === 'braavos' ? 'Braavos Wallet' : walletId === 'argentX' ? 'Argent X' : 'Starknet Wallet'),
    provider
  };
}

export const connectStarknetWallet = connectWallet;
export const getAccountTokenBalance = fetchTokenBalance;

/**
 * Universal Multi-Standard Starknet Wallet Call Dispatcher
 */
export async function executeCallsOnWallet(accountOrProvider: any, calls: any[] | any): Promise<{ transaction_hash: string }> {
  if (!accountOrProvider) {
    throw new Error('Please connect your Starknet wallet (Argent X or Braavos) first.');
  }

  const rawCalls = Array.isArray(calls) ? calls : [calls];

  // 1. Check account.execute (Standard starknet.js Account / Argent X account)
  if (accountOrProvider.account && typeof accountOrProvider.account.execute === 'function') {
    try {
      return await accountOrProvider.account.execute(rawCalls);
    } catch (err: any) {
      if (err?.code === 4001 || err?.message?.toLowerCase().includes('reject') || err?.message?.toLowerCase().includes('cancel')) {
        throw new Error('Transaction was cancelled in wallet.');
      }
      throw err;
    }
  }

  if (typeof accountOrProvider.execute === 'function') {
    try {
      return await accountOrProvider.execute(rawCalls);
    } catch (err: any) {
      if (err?.code === 4001 || err?.message?.toLowerCase().includes('reject') || err?.message?.toLowerCase().includes('cancel')) {
        throw new Error('Transaction was cancelled in wallet.');
      }
      throw err;
    }
  }

  // 2. Modern Standard SNIP-8 wallet_addInvokeTransaction
  if (typeof accountOrProvider.request === 'function') {
    try {
      const res = await accountOrProvider.request({
        type: 'wallet_addInvokeTransaction',
        params: {
          calls: rawCalls.map(c => ({
            contract_address: c.contractAddress || c.contract_address,
            entry_point: c.entrypoint || c.entry_point,
            calldata: c.calldata || []
          }))
        }
      });
      if (res && res.transaction_hash) {
        return res;
      }
    } catch (reqErr: any) {
      if (reqErr?.code === 4001 || reqErr?.message?.toLowerCase().includes('reject') || reqErr?.message?.toLowerCase().includes('cancel')) {
        throw new Error('Transaction was cancelled in wallet.');
      }
      throw reqErr;
    }
  }

  // 3. Window fallback if provider is injected globally
  if (typeof window !== 'undefined') {
    const win = window as any;
    const globalProvider = win['starknet-argentX'] || win['starknet-braavos'] || win.starknet;
    if (globalProvider?.account && typeof globalProvider.account.execute === 'function') {
      return await globalProvider.account.execute(rawCalls);
    }
    if (globalProvider && typeof globalProvider.execute === 'function') {
      return await globalProvider.execute(rawCalls);
    }
    if (globalProvider && typeof globalProvider.request === 'function') {
      const res = await globalProvider.request({
        type: 'wallet_addInvokeTransaction',
        params: {
          calls: rawCalls.map(c => ({
            contract_address: c.contractAddress || c.contract_address,
            entry_point: c.entrypoint || c.entry_point,
            calldata: c.calldata || []
          }))
        }
      });
      if (res && res.transaction_hash) return res;
    }
  }

  throw new Error('Could not dispatch transaction to wallet. Please ensure your wallet is unlocked and approved.');
}

/**
 * 1-Click Deploy Fresh Clean VaultX Smart Contract on Starknet Sepolia
 */
export async function dispatchDeployFreshContractTx({
  account,
  network = 'sepolia'
}: {
  account: any;
  network?: string;
}): Promise<{ transactionHash: string; deployedAddress: string; explorerUrl: string }> {
  const strkPool = STARKNET_NETWORKS[network]?.tokens?.STRK?.address || STARKNET_NETWORKS.sepolia.tokens.STRK.address;
  const salt = num.toHex(Math.floor(Date.now() + Math.random() * 1000000));

  const calldata = CallData.compile({
    classHash: VAULTX_CLASS_HASH,
    salt: salt,
    unique: '0',
    calldata: [strkPool]
  });

  const deployCall = {
    contractAddress: UDC_ADDRESS,
    entrypoint: 'deployContract',
    calldata: calldata
  };

  const calculatedAddress = hash.calculateContractAddressFromHash(
    salt,
    VAULTX_CLASS_HASH,
    [strkPool],
    UDC_ADDRESS
  );

  const response = await executeCallsOnWallet(account, deployCall);
  
  // Set as active custom contract
  setActiveVaultXAddress(calculatedAddress);
  clearAllStoredVaults();

  return {
    transactionHash: response.transaction_hash,
    deployedAddress: calculatedAddress,
    explorerUrl: getExplorerTxUrl(response.transaction_hash, network)
  };
}

/**
 * Fetch on-chain ERC20 token balance for a wallet with automatic multi-RPC direct JSON-RPC & fallback
 */
export async function fetchTokenBalance(accountAddress: string, tokenSymbol = 'STRK', network = 'sepolia'): Promise<string> {
  if (!accountAddress) return '0.00';
  try {
    const netConfig = STARKNET_NETWORKS[network] || STARKNET_NETWORKS.sepolia;
    const tokenConfig = netConfig?.tokens[tokenSymbol];
    if (!tokenConfig) return '0.00';

    const normalizedAddress = accountAddress.trim();
    const rpcUrls = [
      netConfig.rpcUrl,
      ...(netConfig.fallbackRpcUrls || []),
      'https://api.cartridge.gg/x/starknet/sepolia',
      'https://starknet-sepolia.drpc.org'
    ].filter((v, i, a) => v && a.indexOf(v) === i);

    for (const rpcUrl of rpcUrls) {
      try {
        const response = await fetch(rpcUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: Date.now(),
            method: 'starknet_call',
            params: {
              request: {
                contract_address: tokenConfig.address,
                entry_point_selector: '0x2e4263afad30923c891518314c3c95dbe830a16874e8abc5777a9a20b54c76e', // balanceOf
                calldata: [normalizedAddress]
              },
              block_id: 'latest'
            }
          })
        });
        const data = await response.json();
        if (data?.result && Array.isArray(data.result) && data.result.length > 0) {
          const low = BigInt(data.result[0]);
          const high = data.result[1] ? BigInt(data.result[1]) : 0n;
          const rawBal = (high << 128n) + low;
          const decimals = BigInt(tokenConfig.decimals || 18);
          const divisor = 10n ** decimals;
          const whole = rawBal / divisor;
          const fraction = ((rawBal % divisor) * 100n) / divisor;
          return `${whole}.${fraction.toString().padStart(2, '0')}`;
        }
      } catch (e) {
        // Fallback to next RPC
      }
    }

    return '0.00';
  } catch (err) {
    console.warn(`Could not fetch ${tokenSymbol} balance on ${network}:`, err);
    return '0.00';
  }
}

export function sanitizeVaultId(vaultId: string | number | bigint): bigint {
  if (typeof vaultId === 'bigint') return vaultId;
  if (typeof vaultId === 'number') return BigInt(vaultId);
  if (typeof vaultId === 'string') {
    const digits = vaultId.replace(/\D/g, '');
    if (digits.length > 0) return BigInt(digits);
  }
  return 1n;
}

/**
 * Format remaining duration in human readable seconds, minutes, hours, or days
 */
export function formatTimeRemaining(secondsRemaining: number): { display: string; days: number; isImminent: boolean } {
  if (secondsRemaining <= 0) {
    return { display: 'Elapsed (Eligible)', days: 0, isImminent: true };
  }
  if (secondsRemaining < 60) {
    return { display: `${secondsRemaining}s remaining`, days: 0, isImminent: true };
  }
  if (secondsRemaining < 3600) {
    const mins = Math.floor(secondsRemaining / 60);
    const secs = secondsRemaining % 60;
    return { display: `${mins}m ${secs}s remaining`, days: 0, isImminent: true };
  }
  if (secondsRemaining < 86400) {
    const hours = Math.floor(secondsRemaining / 3600);
    const mins = Math.floor((secondsRemaining % 3600) / 60);
    return { display: `${hours}h ${mins}m remaining`, days: 0, isImminent: false };
  }
  const days = Math.ceil(secondsRemaining / 86400);
  return { display: `In ${days} Days`, days, isImminent: false };
}

/**
 * Query on-chain Vault state directly from Starknet Sepolia RPC
 */
export async function fetchOnChainVault(vaultId: string | number | bigint, network = 'sepolia'): Promise<VaultData | null> {
  try {
    const vaultAddress = getActiveVaultXAddress(network);
    const provider = getRpcProvider(network);
    const contract = new Contract({ 
      abi: VAULTX_ABI, 
      address: vaultAddress, 
      providerOrAccount: provider 
    });
    const numVaultId = sanitizeVaultId(vaultId);

    const v: any = await contract.get_vault(cairo.uint256(numVaultId));
    if (!v) return null;

    const rawAmount = v.amount !== undefined ? (v.amount.low !== undefined ? (BigInt(v.amount.high) << 128n) + BigInt(v.amount.low) : BigInt(v.amount)) : 0n;
    const rawBalNum = Number(rawAmount) / 1e18;
    const formattedAmount = rawBalNum % 1 === 0 ? rawBalNum.toFixed(2) : (rawBalNum < 0.01 ? rawBalNum.toFixed(4) : rawBalNum.toFixed(2));

    // Map on-chain enum
    let statusStr: VaultStatus = 'ACTIVE';
    const activeVariant = typeof v.status?.activeVariant === 'function' 
      ? v.status.activeVariant() 
      : (v.status?.variant ? Object.keys(v.status.variant).find(k => v.status.variant[k] !== undefined) : String(v.status));

    const currentTimestamp = Math.floor(Date.now() / 1000);
    const lastHeartbeat = Number(v.last_heartbeat || 0);
    const inactivityPeriod = Number(v.inactivity_period || 0);
    const recoveryStartedAt = Number(v.recovery_started_at || 0);
    const challengePeriod = Number(v.challenge_period || 0);

    if (activeVariant === 'RecoveryPending' || String(v.status).includes('RecoveryPending')) {
      if (recoveryStartedAt > 0 && currentTimestamp >= recoveryStartedAt + challengePeriod) {
        statusStr = 'RECOVERABLE';
      } else {
        statusStr = 'PENDING_CHALLENGE';
      }
    } else if (activeVariant === 'Closed' || String(v.status).includes('Closed') || activeVariant === 'Recovered') {
      statusStr = 'CLAIMED';
    } else if (activeVariant === 'Active' || String(v.status).includes('Active')) {
      if (lastHeartbeat > 0 && currentTimestamp >= lastHeartbeat + inactivityPeriod) {
        statusStr = 'ELIGIBLE';
      } else {
        statusStr = 'ACTIVE';
      }
    }

    const inactivitySecondsRemaining = Math.max(0, (lastHeartbeat + inactivityPeriod) - currentTimestamp);
    const challengeSecondsRemaining = Math.max(0, (recoveryStartedAt + challengePeriod) - currentTimestamp);

    const inactivityTiming = formatTimeRemaining(inactivitySecondsRemaining);
    const challengeTiming = formatTimeRemaining(challengeSecondsRemaining);

    // Format readable heartbeat date
    let lastHeartbeatFormatted = 'Sepolia On-Chain';
    if (lastHeartbeat > 0) {
      const d = new Date(lastHeartbeat * 1000);
      lastHeartbeatFormatted = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }

    return {
      vaultId: String(numVaultId),
      token: 'STRK',
      amount: formattedAmount,
      ownerControlKey: '0x' + (BigInt(v.owner_control_pubkey || 0)).toString(16),
      ownerControlPubKey: '0x' + (BigInt(v.owner_control_pubkey || 0)).toString(16),
      beneficiaryCommitment: '0x' + (BigInt(v.beneficiary_commitment || 0)).toString(16),
      beneficiarySalt: '0x0',
      beneficiaryPubKey: '0x' + (BigInt(v.beneficiary_pubkey || 0)).toString(16),
      beneficiaryPrivKey: '0x0',
      lastHeartbeat: lastHeartbeat,
      lastHeartbeatDate: lastHeartbeatFormatted,
      inactivityPeriodSecs: inactivityPeriod,
      challengePeriodSecs: challengePeriod,
      nextHeartbeatDue: inactivityTiming.display,
      recoveryStartedAt: recoveryStartedAt,
      ownerNonce: Number(v.owner_nonce || 0),
      beneficiaryNonce: Number(v.beneficiary_nonce || 0),
      daysRemaining: inactivityTiming.days,
      challengeDaysRemaining: challengeTiming.days,
      timeRemainingDisplay: inactivityTiming.display,
      challengeTimeRemainingDisplay: challengeTiming.display,
      status: statusStr,
      isOnChain: true
    };
  } catch (err) {
    console.warn(`Could not read on-chain vault #${vaultId}:`, err);
    return null;
  }
}

/**
 * Fetch total number of created vaults from on-chain VaultX contract
 */
export async function fetchVaultCount(network = 'sepolia'): Promise<number> {
  try {
    const vaultAddress = getActiveVaultXAddress(network);
    const provider = getRpcProvider(network);
    const contract = new Contract({ 
      abi: VAULTX_ABI, 
      address: vaultAddress, 
      providerOrAccount: provider 
    });
    const count: any = await contract.get_vault_count();
    return Number(count);
  } catch (err) {
    console.warn('Could not read on-chain vault count:', err);
    return 0;
  }
}

/**
 * Dispatch Multicall Fund Vault Transaction on Starknet
 */
export async function dispatchFundVaultTx({
  account,
  tokenAddress,
  amountStr = '1.0',
  ownerPubkey,
  beneficiaryCommitment,
  inactivityPeriodSecs = 120,
  challengePeriodSecs = 0,
  network = 'sepolia'
}: {
  account: any;
  tokenAddress?: string;
  amountStr?: string;
  ownerPubkey: string;
  beneficiaryCommitment: string;
  inactivityPeriodSecs?: number;
  challengePeriodSecs?: number;
  network?: string;
}): Promise<{ transactionHash: string; explorerUrl: string }> {
  const vaultAddress = getActiveVaultXAddress(network);
  const rawToken = tokenAddress || STARKNET_NETWORKS.sepolia.tokens.STRK.address;
  const rawAmount = BigInt(Math.floor(parseFloat(amountStr) * 1e18));
  const uint256Amount = cairo.uint256(rawAmount);

  const approveCall = {
    contractAddress: rawToken,
    entrypoint: 'approve',
    calldata: CallData.compile({
      spender: vaultAddress,
      amount: uint256Amount
    })
  };

  const fundCall = {
    contractAddress: vaultAddress,
    entrypoint: 'fund',
    calldata: CallData.compile({
      token: rawToken,
      amount: uint256Amount,
      owner_control_pubkey: ownerPubkey,
      beneficiary_commitment: beneficiaryCommitment,
      inactivity_period: inactivityPeriodSecs,
      challenge_period: challengePeriodSecs
    })
  };

  const response = await executeCallsOnWallet(account, [approveCall, fundCall]);
  return {
    transactionHash: response.transaction_hash,
    explorerUrl: getExplorerTxUrl(response.transaction_hash, network)
  };
}

/**
 * Dispatch Heartbeat Transaction on Starknet
 */
export async function dispatchHeartbeatTx({
  account,
  vaultId,
  nonce = 0,
  deadline,
  signature,
  network = 'sepolia'
}: {
  account: any;
  vaultId: string | number | bigint;
  nonce?: number;
  deadline: number;
  signature: { r: string; s: string };
  network?: string;
}): Promise<{ transactionHash: string; explorerUrl: string }> {
  const vaultAddress = getActiveVaultXAddress(network);
  const numVaultId = sanitizeVaultId(vaultId);

  const call = {
    contractAddress: vaultAddress,
    entrypoint: 'heartbeat',
    calldata: CallData.compile({
      vault_id: cairo.uint256(numVaultId),
      nonce: nonce,
      deadline: deadline,
      signature_r: signature.r,
      signature_s: signature.s
    })
  };

  const response = await executeCallsOnWallet(account, call);
  return {
    transactionHash: response.transaction_hash,
    explorerUrl: getExplorerTxUrl(response.transaction_hash, network)
  };
}

/**
 * Dispatch Initiate Recovery Transaction on Starknet
 */
export async function dispatchInitiateRecoveryTx({
  account,
  vaultId,
  beneficiaryPubKey,
  salt,
  signature,
  network = 'sepolia'
}: {
  account: any;
  vaultId: string | number | bigint;
  beneficiaryPubKey: string;
  salt: string;
  signature: { r: string; s: string };
  network?: string;
}): Promise<{ transactionHash: string; explorerUrl: string }> {
  const vaultAddress = getActiveVaultXAddress(network);
  const numVaultId = sanitizeVaultId(vaultId);

  const call = {
    contractAddress: vaultAddress,
    entrypoint: 'initiate_recovery',
    calldata: CallData.compile({
      vault_id: cairo.uint256(numVaultId),
      beneficiary_pubkey: beneficiaryPubKey,
      salt: salt,
      signature_r: signature.r,
      signature_s: signature.s
    })
  };

  const response = await executeCallsOnWallet(account, call);
  return {
    transactionHash: response.transaction_hash,
    explorerUrl: getExplorerTxUrl(response.transaction_hash, network)
  };
}

/**
 * Dispatch Update Beneficiary Transaction on Starknet
 */
export async function dispatchUpdateBeneficiaryTx({
  account,
  vaultId,
  newCommitment,
  nonce = 0,
  deadline,
  signature,
  network = 'sepolia'
}: {
  account: any;
  vaultId: string | number | bigint;
  newCommitment: string;
  nonce?: number;
  deadline: number;
  signature: { r: string; s: string };
  network?: string;
}): Promise<{ transactionHash: string; explorerUrl: string }> {
  const vaultAddress = getActiveVaultXAddress(network);
  const numVaultId = sanitizeVaultId(vaultId);

  const call = {
    contractAddress: vaultAddress,
    entrypoint: 'update_beneficiary',
    calldata: CallData.compile({
      vault_id: cairo.uint256(numVaultId),
      new_commitment: newCommitment,
      nonce: nonce,
      deadline: deadline,
      signature_r: signature.r,
      signature_s: signature.s
    })
  };

  const response = await executeCallsOnWallet(account, call);
  return {
    transactionHash: response.transaction_hash,
    explorerUrl: getExplorerTxUrl(response.transaction_hash, network)
  };
}

/**
 * Dispatch Recover Claim Transaction on Starknet
 */
export async function dispatchRecoverClaimTx({
  account,
  vaultId,
  openNoteId,
  beneficiaryNonce = 0,
  signature,
  network = 'sepolia'
}: {
  account: any;
  vaultId: string | number | bigint;
  openNoteId: string;
  beneficiaryNonce?: number;
  signature: { r: string; s: string };
  network?: string;
}): Promise<{ transactionHash: string; explorerUrl: string }> {
  const vaultAddress = getActiveVaultXAddress(network);
  const numVaultId = sanitizeVaultId(vaultId);

  const call = {
    contractAddress: vaultAddress,
    entrypoint: 'recover',
    calldata: CallData.compile({
      vault_id: cairo.uint256(numVaultId),
      open_note_id: openNoteId,
      beneficiary_nonce: beneficiaryNonce,
      signature_r: signature.r,
      signature_s: signature.s
    })
  };

  const response = await executeCallsOnWallet(account, call);
  return {
    transactionHash: response.transaction_hash,
    explorerUrl: getExplorerTxUrl(response.transaction_hash, network)
  };
}

/**
 * Dispatch Owner Exit Transaction on Starknet
 */
export async function dispatchOwnerExitTx({
  account,
  vaultId,
  openNoteId,
  nonce = 0,
  deadline,
  signature,
  network = 'sepolia'
}: {
  account: any;
  vaultId: string | number | bigint;
  openNoteId: string;
  nonce?: number;
  deadline: number;
  signature: { r: string; s: string };
  network?: string;
}): Promise<{ transactionHash: string; explorerUrl: string }> {
  const vaultAddress = getActiveVaultXAddress(network);
  const numVaultId = sanitizeVaultId(vaultId);

  const call = {
    contractAddress: vaultAddress,
    entrypoint: 'owner_exit',
    calldata: CallData.compile({
      vault_id: cairo.uint256(numVaultId),
      open_note_id: openNoteId,
      nonce: nonce,
      deadline: deadline,
      signature_r: signature.r,
      signature_s: signature.s
    })
  };

  const response = await executeCallsOnWallet(account, call);
  return {
    transactionHash: response.transaction_hash,
    explorerUrl: getExplorerTxUrl(response.transaction_hash, network)
  };
}

/**
 * Dispatch 1-Click Instant Succession Claim on Starknet (Handles both 0s Instant claims and legacy challenge vaults)
 */
export async function dispatchInstantClaimTx({
  account,
  vaultId,
  beneficiaryPubKey,
  beneficiaryPrivKey,
  salt,
  destinationAddress,
  currentStatus,
  beneficiaryNonce = 0,
  challengePeriodSecs = 0,
  network = 'sepolia'
}: {
  account: any;
  vaultId: string | number | bigint;
  beneficiaryPubKey: string;
  beneficiaryPrivKey: string;
  salt: string;
  destinationAddress: string;
  currentStatus?: string;
  beneficiaryNonce?: number;
  challengePeriodSecs?: number;
  network?: string;
}): Promise<{ transactionHash: string; explorerUrl: string; isInstantSettled: boolean }> {
  const vaultAddress = getActiveVaultXAddress(network);
  const numVaultId = sanitizeVaultId(vaultId);
  const chainId = STARKNET_NETWORKS[network]?.chainId || '0x534e5f5345504f4c4941';

  const calls: any[] = [];
  let isInstantSettled = false;

  if (currentStatus === 'ACTIVE' || currentStatus === 'ELIGIBLE' || currentStatus === undefined) {
    if (challengePeriodSecs > 0) {
      // Vault has a challenge grace period: initiate recovery first
      const initiateHash = hashInitiateRecoveryMessage(chainId, vaultAddress, String(numVaultId), beneficiaryNonce);
      const sigInitiate = signMessageHash(beneficiaryPrivKey, initiateHash);

      calls.push({
        contractAddress: vaultAddress,
        entrypoint: 'initiate_recovery',
        calldata: CallData.compile({
          vault_id: cairo.uint256(numVaultId),
          beneficiary_pubkey: beneficiaryPubKey,
          salt: salt,
          signature_r: sigInitiate.r,
          signature_s: sigInitiate.s
        })
      });
      isInstantSettled = false;
    } else {
      // 0s Instant Vault: initiate and claim atomically in 1 transaction!
      const initiateHash = hashInitiateRecoveryMessage(chainId, vaultAddress, String(numVaultId), beneficiaryNonce);
      const sigInitiate = signMessageHash(beneficiaryPrivKey, initiateHash);

      calls.push({
        contractAddress: vaultAddress,
        entrypoint: 'initiate_recovery',
        calldata: CallData.compile({
          vault_id: cairo.uint256(numVaultId),
          beneficiary_pubkey: beneficiaryPubKey,
          salt: salt,
          signature_r: sigInitiate.r,
          signature_s: sigInitiate.s
        })
      });

      const recoverNonce = beneficiaryNonce + 1;
      const recoverHash = hashRecoverMessage(chainId, vaultAddress, String(numVaultId), recoverNonce, destinationAddress);
      const sigRecover = signMessageHash(beneficiaryPrivKey, recoverHash);

      calls.push({
        contractAddress: vaultAddress,
        entrypoint: 'recover',
        calldata: CallData.compile({
          vault_id: cairo.uint256(numVaultId),
          open_note_id: destinationAddress,
          beneficiary_nonce: recoverNonce,
          signature_r: sigRecover.r,
          signature_s: sigRecover.s
        })
      });
      isInstantSettled = true;
    }
  } else {
    // Already in RecoveryPending -> call recover
    const recoverHash = hashRecoverMessage(chainId, vaultAddress, String(numVaultId), beneficiaryNonce, destinationAddress);
    const sigRecover = signMessageHash(beneficiaryPrivKey, recoverHash);

    calls.push({
      contractAddress: vaultAddress,
      entrypoint: 'recover',
      calldata: CallData.compile({
        vault_id: cairo.uint256(numVaultId),
        open_note_id: destinationAddress,
        beneficiary_nonce: beneficiaryNonce,
        signature_r: sigRecover.r,
        signature_s: sigRecover.s
      })
    });
    isInstantSettled = true;
  }

  const response = await executeCallsOnWallet(account, calls);
  return {
    transactionHash: response.transaction_hash,
    explorerUrl: getExplorerTxUrl(response.transaction_hash, network),
    isInstantSettled
  };
}
