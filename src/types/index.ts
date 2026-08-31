export type VaultStatus = 
  | 'ACTIVE' 
  | 'PENDING_CHALLENGE' 
  | 'RECOVERABLE' 
  | 'ELIGIBLE' 
  | 'CLAIMED';

export type PersonaMode = 'owner' | 'successor' | 'relayer';

export type NetworkMode = 'sepolia' | 'mainnet';

export type TokenSymbol = 'STRK' | 'ETH' | 'USDC';

export interface TokenConfig {
  address: string;
  decimals: number;
  symbol: string;
  name: string;
}

export interface NetworkConfig {
  chainId: string;
  name: string;
  rpcUrl: string;
  fallbackRpcUrls?: string[];
  explorerUrl: string;
  voyagerUrl?: string;
  tokens: Record<string, TokenConfig>;
  vaultXAddress: string;
}

export interface VaultData {
  vaultId: string;
  token: string;
  amount: number | string;
  inactivityPeriodDays?: number;
  challengePeriodDays?: number;
  inactivityPeriodSecs?: number;
  challengePeriodSecs?: number;
  lastHeartbeatDate?: string;
  lastHeartbeat?: number;
  nextHeartbeatDue?: string;
  daysRemaining?: number;
  challengeDaysRemaining?: number;
  timeRemainingDisplay?: string;
  challengeTimeRemainingDisplay?: string;
  status: VaultStatus;
  ownerControlKey?: string;
  ownerControlPubKey?: string;
  ownerControlPrivKey?: string;
  beneficiaryCommitment: string;
  beneficiarySalt: string;
  beneficiaryPubKey: string;
  beneficiaryPrivKey: string;
  ownerNonce?: number;
  beneficiaryNonce?: number;
  claimedDestination?: string;
  claimedAmount?: number | string;
  recoveryStartedAt?: number;
  isOnChain?: boolean;
}

export interface ConnectedWallet {
  address: string;
  chainId: string;
  account: any;
  walletId: string;
  walletName: string;
  provider: any;
}

export interface AvailableWalletInfo {
  id: string;
  name: string;
  desc: string;
  icon: string;
  downloadUrl: string;
  isInstalled: boolean;
  installed: boolean;
  isWebCompatible?: boolean;
  address?: string;
}

export interface SignatureState {
  type: 'HEARTBEAT' | 'RECOVER' | 'OWNER_EXIT' | 'UPDATE_BENEFICIARY';
  msgHash: string;
  r: string;
  s: string;
  deadline?: number;
  relayerStatus?: string;
}

export interface LiveTxToast {
  hash: string;
  status: 'SUBMITTED' | 'CONFIRMED' | 'FAILED' | 'PENDING';
  title: string;
  desc?: string;
  explorerUrl: string;
}

export interface RecoveryKitPayload {
  vaultId: string;
  token: string;
  amount: string;
  inactivityDays: number;
  challengeDays: number;
  commitment: string;
  salt: string;
  beneficiaryPublicKey: string;
  beneficiaryPrivateKey: string;
}
