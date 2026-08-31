import { computeBeneficiaryCommitment, generateBeneficiarySalt } from './commitments.js';
import { generateStarkKeyPair, KeyPair } from './keys.js';

export interface RecoveryKitPayload {
  vaultId: string;
  contractAddress: string;
  network: 'mainnet' | 'sepolia';
  token: string;
  amount: string;
  beneficiaryPrivateKey: string;
  beneficiaryPublicKey: string;
  salt: string;
  commitment: string;
  inactivityDays: number;
  challengeDays: number;
  createdAt: string;
}

/**
 * Universal, browser-safe base64url encoding without Buffer dependency
 */
export function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Universal, browser-safe base64url decoding without Buffer dependency
 */
export function fromBase64Url(base64url: string): string {
  let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Generate a complete, self-contained Successor Recovery Kit package for an owner.
 */
export function generateRecoveryKit(params: {
  vaultId: string;
  contractAddress: string;
  network?: 'mainnet' | 'sepolia';
  token: string;
  amount: string;
  inactivityDays: number;
  challengeDays: number;
}): { kit: RecoveryKitPayload; urlFragment: string } {
  const beneficiaryKeys: KeyPair = generateStarkKeyPair();
  const salt = generateBeneficiarySalt();
  const commitment = computeBeneficiaryCommitment(beneficiaryKeys.publicKey, salt);

  const kit: RecoveryKitPayload = {
    vaultId: params.vaultId,
    contractAddress: params.contractAddress,
    network: params.network || 'mainnet',
    token: params.token,
    amount: params.amount,
    beneficiaryPrivateKey: beneficiaryKeys.privateKey,
    beneficiaryPublicKey: beneficiaryKeys.publicKey,
    salt,
    commitment,
    inactivityDays: params.inactivityDays,
    challengeDays: params.challengeDays,
    createdAt: new Date().toISOString(),
  };

  const jsonStr = JSON.stringify(kit);
  const base64 = toBase64Url(jsonStr);
  const urlFragment = `/recover#kit=${base64}`;

  return { kit, urlFragment };
}

/**
 * Decode a recovery kit from a URL fragment or base64 string.
 */
export function decodeRecoveryKit(fragmentOrBase64: string): RecoveryKitPayload {
  let base64 = fragmentOrBase64;
  if (base64.includes('#kit=')) {
    base64 = base64.split('#kit=')[1];
  }
  const jsonStr = fromBase64Url(base64);
  return JSON.parse(jsonStr) as RecoveryKitPayload;
}
