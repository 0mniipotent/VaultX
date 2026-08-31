import { hash, num } from 'starknet';

export const DOMAIN_BENEFICIARY = '0x5641554c545f585f42454e4546494349415259'; // 'VAULT_X_BENEFICIARY'

/**
 * Generates a cryptographically secure random salt for beneficiary commitment.
 */
export function generateBeneficiarySalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(31));
  let hex = '0x';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return num.toHex(hex);
}

/**
 * Computes Poseidon(DOMAIN_BENEFICIARY, beneficiary_pubkey, salt)
 * Exactly matching `cairo/src/signing.cairo::compute_beneficiary_commitment`
 */
export function computeBeneficiaryCommitment(beneficiaryPubKey: string, salt: string): string {
  const h = hash.computePoseidonHashOnElements([
    DOMAIN_BENEFICIARY,
    beneficiaryPubKey,
    salt,
  ]);
  return num.toHex(h);
}
