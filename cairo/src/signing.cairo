use core::ecdsa::check_ecdsa_signature;
use core::poseidon::PoseidonTrait;
use core::hash::HashStateTrait;
use starknet::ContractAddress;

pub const DOMAIN_HEARTBEAT: felt252 = 'VAULT_X_HEARTBEAT';
pub const DOMAIN_BENEFICIARY: felt252 = 'VAULT_X_BENEFICIARY';
pub const DOMAIN_INITIATE_RECOVERY: felt252 = 'VAULT_X_INITIATE';
pub const DOMAIN_RECOVER: felt252 = 'VAULT_X_RECOVER';
pub const DOMAIN_OWNER_EXIT: felt252 = 'VAULT_X_OWNER_EXIT';
pub const DOMAIN_UPDATE_BENEFICIARY: felt252 = 'VAULT_X_UPDATE_BEN';
pub const DOMAIN_UPDATE_POLICY: felt252 = 'VAULT_X_UPDATE_POLICY';

pub fn compute_beneficiary_commitment(beneficiary_pubkey: felt252, salt: felt252) -> felt252 {
    let mut state = PoseidonTrait::new();
    state = state.update(DOMAIN_BENEFICIARY);
    state = state.update(beneficiary_pubkey);
    state = state.update(salt);
    state.finalize()
}

pub fn hash_heartbeat_message(
    chain_id: felt252,
    contract_address: ContractAddress,
    vault_id: u256,
    nonce: u64,
    deadline: u64,
) -> felt252 {
    let mut state = PoseidonTrait::new();
    state = state.update(DOMAIN_HEARTBEAT);
    state = state.update(chain_id);
    state = state.update(contract_address.into());
    state = state.update(vault_id.low.into());
    state = state.update(vault_id.high.into());
    state = state.update(nonce.into());
    state = state.update(deadline.into());
    state.finalize()
}

pub fn hash_initiate_recovery_message(
    chain_id: felt252,
    contract_address: ContractAddress,
    vault_id: u256,
    beneficiary_nonce: u64,
) -> felt252 {
    let mut state = PoseidonTrait::new();
    state = state.update(DOMAIN_INITIATE_RECOVERY);
    state = state.update(chain_id);
    state = state.update(contract_address.into());
    state = state.update(vault_id.low.into());
    state = state.update(vault_id.high.into());
    state = state.update(beneficiary_nonce.into());
    state.finalize()
}

pub fn hash_recover_message(
    chain_id: felt252,
    contract_address: ContractAddress,
    vault_id: u256,
    beneficiary_nonce: u64,
    open_note_id: felt252,
) -> felt252 {
    let mut state = PoseidonTrait::new();
    state = state.update(DOMAIN_RECOVER);
    state = state.update(chain_id);
    state = state.update(contract_address.into());
    state = state.update(vault_id.low.into());
    state = state.update(vault_id.high.into());
    state = state.update(beneficiary_nonce.into());
    state = state.update(open_note_id);
    state.finalize()
}

pub fn hash_owner_exit_message(
    chain_id: felt252,
    contract_address: ContractAddress,
    vault_id: u256,
    nonce: u64,
    deadline: u64,
    open_note_id: felt252,
) -> felt252 {
    let mut state = PoseidonTrait::new();
    state = state.update(DOMAIN_OWNER_EXIT);
    state = state.update(chain_id);
    state = state.update(contract_address.into());
    state = state.update(vault_id.low.into());
    state = state.update(vault_id.high.into());
    state = state.update(nonce.into());
    state = state.update(deadline.into());
    state = state.update(open_note_id);
    state.finalize()
}

pub fn hash_update_beneficiary_message(
    chain_id: felt252,
    contract_address: ContractAddress,
    vault_id: u256,
    nonce: u64,
    deadline: u64,
    new_commitment: felt252,
) -> felt252 {
    let mut state = PoseidonTrait::new();
    state = state.update(DOMAIN_UPDATE_BENEFICIARY);
    state = state.update(chain_id);
    state = state.update(contract_address.into());
    state = state.update(vault_id.low.into());
    state = state.update(vault_id.high.into());
    state = state.update(nonce.into());
    state = state.update(deadline.into());
    state = state.update(new_commitment);
    state.finalize()
}

pub fn verify_stark_signature(
    public_key: felt252,
    message_hash: felt252,
    signature_r: felt252,
    signature_s: felt252,
) -> bool {
    check_ecdsa_signature(message_hash, public_key, signature_r, signature_s)
}
