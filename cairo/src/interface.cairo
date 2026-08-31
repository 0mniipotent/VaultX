use starknet::ContractAddress;
use crate::types::Vault;

#[starknet::interface]
pub trait IVaultX<TContractState> {
    // Stateful Funding & Creation
    fn fund(
        ref self: TContractState,
        token: ContractAddress,
        amount: u256,
        owner_control_pubkey: felt252,
        beneficiary_commitment: felt252,
        inactivity_period: u64,
        challenge_period: u64,
    ) -> u256;

    // Owner Heartbeat (Relayable)
    fn heartbeat(
        ref self: TContractState,
        vault_id: u256,
        nonce: u64,
        deadline: u64,
        signature_r: felt252,
        signature_s: felt252,
    );

    // Successor Initiation (Stage 1)
    fn initiate_recovery(
        ref self: TContractState,
        vault_id: u256,
        beneficiary_pubkey: felt252,
        salt: felt252,
        signature_r: felt252,
        signature_s: felt252,
    );

    // Successor Destination-Bound Private Recovery (Stage 2)
    fn recover(
        ref self: TContractState,
        vault_id: u256,
        open_note_id: felt252,
        beneficiary_nonce: u64,
        signature_r: felt252,
        signature_s: felt252,
    );

    // Owner Private Exit (Direct Withdrawal)
    fn owner_exit(
        ref self: TContractState,
        vault_id: u256,
        open_note_id: felt252,
        nonce: u64,
        deadline: u64,
        signature_r: felt252,
        signature_s: felt252,
    );

    // Owner Policy Updates
    fn update_beneficiary(
        ref self: TContractState,
        vault_id: u256,
        new_commitment: felt252,
        nonce: u64,
        deadline: u64,
        signature_r: felt252,
        signature_s: felt252,
    );

    fn update_policy(
        ref self: TContractState,
        vault_id: u256,
        new_inactivity_period: u64,
        new_challenge_period: u64,
        nonce: u64,
        deadline: u64,
        signature_r: felt252,
        signature_s: felt252,
    );

    // View Functions
    fn get_vault(self: @TContractState, vault_id: u256) -> Vault;
    fn get_owner_nonce(self: @TContractState, vault_id: u256) -> u64;
    fn get_beneficiary_nonce(self: @TContractState, vault_id: u256) -> u64;
    fn is_recovery_eligible(self: @TContractState, vault_id: u256) -> bool;
    fn is_recoverable(self: @TContractState, vault_id: u256) -> bool;
    fn get_vault_count(self: @TContractState) -> u256;
    fn get_pool_address(self: @TContractState) -> ContractAddress;
}
