#[cfg(test)]
mod tests {
    use crate::signing::{
        compute_beneficiary_commitment, hash_heartbeat_message,
        hash_recover_message, hash_owner_exit_message
    };
    use crate::types::VaultStatus;
    use starknet::contract_address_const;

    #[test]
    fn test_compute_beneficiary_commitment() {
        let beneficiary_pubkey: felt252 = 0x123456789abcdef;
        let salt: felt252 = 0x999888777666555;
        let commitment = compute_beneficiary_commitment(beneficiary_pubkey, salt);
        assert(commitment != 0, 'Commitment != 0');

        // Deterministic check
        let commitment_2 = compute_beneficiary_commitment(beneficiary_pubkey, salt);
        assert(commitment == commitment_2, 'Must be deterministic');

        // Different salt produces different commitment
        let commitment_diff_salt = compute_beneficiary_commitment(beneficiary_pubkey, salt + 1);
        assert(commitment != commitment_diff_salt, 'Salt must alter commitment');
    }

    #[test]
    fn test_heartbeat_hash_domain_separation() {
        let chain_id: felt252 = 0x534e5f5345504f4c4941;
        let contract_address = contract_address_const::<0x3c78bf9be148413f3bfc190f63e78e737f986e0cbb290e3045f2a07b8bcd102>();
        let vault_id: u256 = 1;
        let nonce: u64 = 0;
        let deadline: u64 = 1787872400;

        let hash_1 = hash_heartbeat_message(chain_id, contract_address, vault_id, nonce, deadline);
        assert(hash_1 == 0x27a921eedc4512feea6f2dc34a46ebad28ec05aa5cd2bee2160d43bfafed083, 'Hash mismatch');
    }

    #[test]
    fn test_destination_bound_recover_hash() {
        let chain_id: felt252 = 'SN_MAIN';
        let contract_address = contract_address_const::<0x483>();
        let vault_id: u256 = 1;
        let beneficiary_nonce: u64 = 0;
        let open_note_bob: felt252 = 0xb0b123;
        let open_note_eve: felt252 = 0xefe999;

        let hash_bob = hash_recover_message(chain_id, contract_address, vault_id, beneficiary_nonce, open_note_bob);
        let hash_eve = hash_recover_message(chain_id, contract_address, vault_id, beneficiary_nonce, open_note_eve);

        // Anti-Frontrunning Guarantee: Eve replacing the note ID alters the required signature!
        assert(hash_bob != hash_eve, 'Note ID must bind signature');
    }

    #[test]
    fn test_owner_exit_hash_binding() {
        let chain_id: felt252 = 0x534e5f5345504f4c4941;
        let contract_address = contract_address_const::<0x3c78bf9be148413f3bfc190f63e78e737f986e0cbb290e3045f2a07b8bcd102>();
        let vault_id: u256 = 15;
        let nonce: u64 = 0;
        let deadline: u64 = 1787872400;
        let open_note_id: felt252 = 0x04882e30d72910A30699B4913B61Bb756754f7193CA0dD01d32cf73957160542;

        let hash = hash_owner_exit_message(chain_id, contract_address, vault_id, nonce, deadline, open_note_id);
        assert(hash == 0x2c37cc513b4b625e82e59f46251b2acf69956e74ad9809ebad88d6b86a7c3ac, 'Exit hash mismatch');
    }

    #[test]
    fn test_vault_status_lifecycle_enums() {
        let active = VaultStatus::Active;
        let pending = VaultStatus::RecoveryPending;
        let closed = VaultStatus::Closed;

        assert(active != pending, 'Active != Pending');
        assert(pending != closed, 'Pending != Closed');
        assert(active != closed, 'Active != Closed');
    }
}
