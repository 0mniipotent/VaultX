import { ec, num } from 'starknet';

export interface KeyPair {
  privateKey: string;
  publicKey: string;
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Generate a random Stark curve keypair for ephemeral owner or successor keys.
 */
export function generateStarkKeyPair(): KeyPair {
  const privateKeyBytes = ec.starkCurve.utils.randomPrivateKey();
  const hexStr = '0x' + bytesToHex(privateKeyBytes);
  const privateKeyHex = num.toHex(hexStr);
  const publicKeyHex = ec.starkCurve.getStarkKey(privateKeyHex);
  return {
    privateKey: privateKeyHex,
    publicKey: publicKeyHex,
  };
}

/**
 * Derive deterministic owner control key from wallet signature or seed.
 */
export function deriveOwnerControlKey(seed: string): KeyPair {
  const privateKey = ec.starkCurve.grindKey(seed);
  const privateKeyHex = num.toHex(privateKey);
  const publicKeyHex = ec.starkCurve.getStarkKey(privateKeyHex);
  return {
    privateKey: privateKeyHex,
    publicKey: publicKeyHex,
  };
}
