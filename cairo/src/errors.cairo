pub mod Errors {
    pub const VAULT_NOT_FOUND: felt252 = 'VaultX: vault not found';
    pub const VAULT_NOT_ACTIVE: felt252 = 'VaultX: vault not active';
    pub const VAULT_CLOSED: felt252 = 'VaultX: vault is closed';
    pub const INVALID_AMOUNT: felt252 = 'VaultX: invalid amount';
    pub const INVALID_DEADLINE: felt252 = 'VaultX: deadline expired';
    pub const INVALID_NONCE: felt252 = 'VaultX: invalid nonce';
    pub const INVALID_SIGNATURE: felt252 = 'VaultX: invalid signature';
    pub const NOT_INACTIVE_YET: felt252 = 'VaultX: owner still active';
    pub const NOT_RECOVERY_PENDING: felt252 = 'VaultX: not recovery pending';
    pub const CHALLENGE_PERIOD_ACTIVE: felt252 = 'VaultX: challenge ongoing';
    pub const INVALID_BENEFICIARY_SALT: felt252 = 'VaultX: invalid salt/pubkey';
    pub const UNAUTHORIZED_CALLER: felt252 = 'VaultX: unauthorized caller';
    pub const ZERO_ADDRESS: felt252 = 'VaultX: zero address';
}
