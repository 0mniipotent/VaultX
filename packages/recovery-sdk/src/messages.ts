import { hash, ec, num } from 'starknet';

// Domain Separators as hex felt252
export const DOMAIN_HEARTBEAT = '0x5641554c545f585f484541525442454154';           // 'VAULT_X_HEARTBEAT'
export const DOMAIN_INITIATE_RECOVERY = '0x5641554c545f585f494e495449415445';       // 'VAULT_X_INITIATE'
export const DOMAIN_RECOVER = '0x5641554c545f585f5245434f564552';               // 'VAULT_X_RECOVER'
export const DOMAIN_OWNER_EXIT = '0x5641554c545f585f4f574e45525f45584954';       // 'VAULT_X_OWNER_EXIT'
export const DOMAIN_UPDATE_BENEFICIARY = '0x5641554c545f585f5550444154455f42454e'; // 'VAULT_X_UPDATE_BEN'


export interface Signature {
  r: string;
  s: string;
}

export function parseVaultIdToBigInt(vaultId: bigint | number | string): bigint {
  if (typeof vaultId === 'bigint') return vaultId;
  if (typeof vaultId === 'number') return BigInt(vaultId);
  if (typeof vaultId === 'string') {
    if (vaultId.startsWith('0x') || vaultId.startsWith('0X')) {
      try {
        return BigInt(vaultId);
      } catch {}
    }
    const digits = vaultId.replace(/\D/g, '');
    if (digits.length > 0) return BigInt(digits);
    return 1n;
  }
  return 1n;
}

export function safeHexFelt(val: string | number | bigint): string {
  if (typeof val === 'bigint' || typeof val === 'number') {
    return num.toHex(val);
  }
  if (typeof val === 'string') {
    if (/^0x[0-9a-fA-F]+$/.test(val)) {
      return num.toHex(val);
    }
    // If it's a non-hex string, compute a deterministic felt252 hash
    let h = 0n;
    for (let i = 0; i < val.length; i++) {
      h = (h * 31n + BigInt(val.charCodeAt(i))) % BigInt('0x800000000000011000000000000000000000000000000000000000000000001');
    }
    return num.toHex(h || 0x1234n);
  }
  return '0x1';
}

export function isValidStarknetAddress(address: string): boolean {
  if (!address || typeof address !== 'string') return false;
  const trimmed = address.trim();
  if (!/^0x[0-9a-fA-F]{1,64}$/.test(trimmed)) return false;
  try {
    const val = BigInt(trimmed);
    const starknetPrime = BigInt('0x800000000000011000000000000000000000000000000000000000000000001');
    return val > 0n && val < starknetPrime;
  } catch {
    return false;
  }
}

export function formatStarknetAddress(address: string, leadChars = 6, tailChars = 4): string {
  if (!address) return '';
  const trimmed = address.trim();
  if (trimmed.length <= leadChars + tailChars) return trimmed;
  return `${trimmed.slice(0, leadChars)}...${trimmed.slice(-tailChars)}`;
}



export function hashHeartbeatMessage(
  chainId: string,
  contractAddress: string,
  vaultId: bigint | number | string,
  nonce: number | bigint,
  deadline: number | bigint
): string {
  const vId = parseVaultIdToBigInt(vaultId);
  const low = num.toHex(vId & BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF'));
  const high = num.toHex(vId >> BigInt(128));

  const h = hash.computePoseidonHashOnElements([
    DOMAIN_HEARTBEAT,
    safeHexFelt(chainId),
    safeHexFelt(contractAddress),
    low,
    high,
    num.toHex(nonce),
    num.toHex(deadline),
  ]);
  return num.toHex(h);
}

export function hashInitiateRecoveryMessage(
  chainId: string,
  contractAddress: string,
  vaultId: bigint | number | string,
  beneficiaryNonce: number | bigint
): string {
  const vId = parseVaultIdToBigInt(vaultId);
  const low = num.toHex(vId & BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF'));
  const high = num.toHex(vId >> BigInt(128));

  const h = hash.computePoseidonHashOnElements([
    DOMAIN_INITIATE_RECOVERY,
    safeHexFelt(chainId),
    safeHexFelt(contractAddress),
    low,
    high,
    num.toHex(beneficiaryNonce),
  ]);
  return num.toHex(h);
}

export function hashRecoverMessage(
  chainId: string,
  contractAddress: string,
  vaultId: bigint | number | string,
  beneficiaryNonce: number | bigint,
  openNoteId: string
): string {
  const vId = parseVaultIdToBigInt(vaultId);
  const low = num.toHex(vId & BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF'));
  const high = num.toHex(vId >> BigInt(128));

  const h = hash.computePoseidonHashOnElements([
    DOMAIN_RECOVER,
    safeHexFelt(chainId),
    safeHexFelt(contractAddress),
    low,
    high,
    num.toHex(beneficiaryNonce),
    safeHexFelt(openNoteId),
  ]);
  return num.toHex(h);
}

export function hashOwnerExitMessage(
  chainId: string,
  contractAddress: string,
  vaultId: bigint | number | string,
  nonce: number | bigint,
  deadline: number | bigint,
  openNoteId: string
): string {
  const vId = parseVaultIdToBigInt(vaultId);
  const low = num.toHex(vId & BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF'));
  const high = num.toHex(vId >> BigInt(128));

  const h = hash.computePoseidonHashOnElements([
    DOMAIN_OWNER_EXIT,
    safeHexFelt(chainId),
    safeHexFelt(contractAddress),
    low,
    high,
    num.toHex(nonce),
    num.toHex(deadline),
    safeHexFelt(openNoteId),
  ]);
  return num.toHex(h);
}

export function hashUpdateBeneficiaryMessage(

  chainId: string,
  contractAddress: string,
  vaultId: bigint | number | string,
  nonce: number | bigint,
  deadline: number | bigint,
  newCommitment: string
): string {
  const vId = parseVaultIdToBigInt(vaultId);
  const low = num.toHex(vId & BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF'));
  const high = num.toHex(vId >> BigInt(128));

  const h = hash.computePoseidonHashOnElements([
    DOMAIN_UPDATE_BENEFICIARY,
    safeHexFelt(chainId),
    safeHexFelt(contractAddress),
    low,
    high,
    num.toHex(nonce),
    num.toHex(deadline),
    safeHexFelt(newCommitment),
  ]);
  return num.toHex(h);
}

export function signMessageHash(privateKey: string, messageHash: string): Signature {

  const sig = ec.starkCurve.sign(messageHash, privateKey);
  return {
    r: num.toHex(sig.r),
    s: num.toHex(sig.s),
  };
}

export function verifyStarkSignature(
  fullPublicKeyOrBytes: string | Uint8Array,
  messageHash: string,
  signature: Signature
): boolean {
  const sigObj = new ec.starkCurve.Signature(BigInt(signature.r), BigInt(signature.s));
  return ec.starkCurve.verify(sigObj, messageHash, fullPublicKeyOrBytes);
}
