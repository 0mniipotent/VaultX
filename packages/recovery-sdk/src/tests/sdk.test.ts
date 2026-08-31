import test from 'node:test';
import assert from 'node:assert/strict';
import { generateStarkKeyPair } from '../keys.js';
import { 
  computeBeneficiaryCommitment, 
  generateBeneficiarySalt 
} from '../commitments.js';
import { 
  hashHeartbeatMessage, 
  hashRecoverMessage, 
  hashUpdateBeneficiaryMessage,
  signMessageHash,
  verifyStarkSignature,
  isValidStarknetAddress,
  formatStarknetAddress
} from '../messages.js';

import { generateRecoveryKit, decodeRecoveryKit } from '../kit.js';
import { ec } from 'starknet';


test('generateStarkKeyPair generates valid Stark curve keys', () => {
  const keys = generateStarkKeyPair();
  assert.ok(keys.privateKey.startsWith('0x'));
  assert.ok(keys.publicKey.startsWith('0x'));
  const derivedPub = ec.starkCurve.getStarkKey(keys.privateKey);
  assert.equal(derivedPub, keys.publicKey);
});

test('computeBeneficiaryCommitment is deterministic and changes with salt', () => {
  const keys = generateStarkKeyPair();
  const salt = generateBeneficiarySalt();

  const c1 = computeBeneficiaryCommitment(keys.publicKey, salt);
  const c2 = computeBeneficiaryCommitment(keys.publicKey, salt);
  assert.equal(c1, c2, 'Must be deterministic');

  const salt2 = generateBeneficiarySalt();
  const c3 = computeBeneficiaryCommitment(keys.publicKey, salt2);
  assert.notEqual(c1, c3, 'Different salt must change commitment');
});

test('Recovery Kit encode and decode roundtrip', () => {
  const { kit, urlFragment } = generateRecoveryKit({
    vaultId: '483',
    contractAddress: '0x0483c12',
    network: 'mainnet',
    token: 'STRK',
    amount: '100',
    inactivityDays: 90,
    challengeDays: 14
  });

  assert.ok(urlFragment.includes('#kit='));
  const decoded = decodeRecoveryKit(urlFragment);
  assert.equal(decoded.vaultId, '483');
  assert.equal(decoded.amount, '100');
  assert.equal(decoded.token, 'STRK');
  assert.equal(decoded.beneficiaryPublicKey, kit.beneficiaryPublicKey);
  assert.equal(decoded.commitment, kit.commitment);
});

test('hashRecoverMessage binds to destination open note ID', () => {
  const h1 = hashRecoverMessage('0x534e5f4d41494e', '0x123', 1, 0, '0xb0b123');
  const h2 = hashRecoverMessage('0x534e5f4d41494e', '0x123', 1, 0, '0xefe999');
  assert.notEqual(h1, h2, 'Eve cannot reuse Bob signature with a different note ID');
});

test('isValidStarknetAddress and formatStarknetAddress work correctly', () => {
  assert.equal(isValidStarknetAddress('0x0483c12a89df4091a1828cb019842189a812'), true);
  assert.equal(isValidStarknetAddress('0x1'), true);
  assert.equal(isValidStarknetAddress('0x0'), false);
  assert.equal(isValidStarknetAddress('not_an_address'), false);
  assert.equal(isValidStarknetAddress(''), false);

  const formatted = formatStarknetAddress('0x0483c12a89df4091a1828cb019842189a812', 6, 4);
  assert.equal(formatted, '0x0483...a812');
});

test('hashRecoverMessage binds to beneficiary Starknet wallet address', () => {
  const beneficiaryWallet1 = '0x0483c12a89df4091a1828cb019842189a812';
  const beneficiaryWallet2 = '0x072b841a89df4091a1828cb019842189a8ff';
  const h1 = hashRecoverMessage('0x534e5f4d41494e', '0x123', 1, 0, beneficiaryWallet1);
  const h2 = hashRecoverMessage('0x534e5f4d41494e', '0x123', 1, 0, beneficiaryWallet2);
  assert.notEqual(h1, h2, 'Signature hash must bind to specific beneficiary destination wallet');
});

test('hashUpdateBeneficiaryMessage generates valid domain-separated hash', () => {
  const h1 = hashUpdateBeneficiaryMessage('0x534e5f4d41494e', '0x123', 1, 0, 1787872400, '0xnewcomm1');
  const h2 = hashUpdateBeneficiaryMessage('0x534e5f4d41494e', '0x123', 1, 0, 1787872400, '0xnewcomm2');
  assert.notEqual(h1, h2, 'Different commitments must generate different update hashes');
  assert.ok(h1.startsWith('0x'), 'Must be hex string');
});

test('Stark signature verification succeeds on message hash', () => {
  const keys = generateStarkKeyPair();
  const fullPub = ec.starkCurve.getPublicKey(keys.privateKey);
  const msgHash = hashHeartbeatMessage('0x534e5f4d41494e', '0x123', 1, 0, 1787872400);
  const sig = signMessageHash(keys.privateKey, msgHash);

  const isValid = verifyStarkSignature(fullPub, msgHash, sig);
  assert.equal(isValid, true, 'Signature must be valid on Stark curve');
});




