use starknet::ContractAddress;

#[derive(Copy, Drop, Default, PartialEq, Serde, starknet::Store)]
pub enum VaultStatus {
    #[default]
    Active,
    RecoveryPending,
    Closed,
}

#[derive(Copy, Drop, Serde, starknet::Store)]
pub struct Vault {
    pub token: ContractAddress,
    pub amount: u256,
    pub owner_control_pubkey: felt252,
    pub beneficiary_commitment: felt252,
    pub beneficiary_pubkey: felt252,
    pub last_heartbeat: u64,
    pub inactivity_period: u64,
    pub challenge_period: u64,
    pub recovery_started_at: u64,
    pub owner_nonce: u64,
    pub beneficiary_nonce: u64,
    pub status: VaultStatus,
}
