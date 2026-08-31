#[starknet::contract]
pub mod VaultX {
    use core::num::traits::Zero;
    use starknet::{
        ContractAddress, get_block_timestamp, get_caller_address, get_contract_address,
        get_tx_info
    };
    use starknet::storage::{
        StoragePointerReadAccess, StoragePointerWriteAccess, StorageMapReadAccess,
        StorageMapWriteAccess, Map
    };

    use crate::interface::IVaultX;
    use crate::types::{Vault, VaultStatus};
    use crate::errors::Errors;
    use crate::signing::{
        compute_beneficiary_commitment, hash_heartbeat_message, hash_initiate_recovery_message,
        hash_recover_message, hash_owner_exit_message, hash_update_beneficiary_message,
        verify_stark_signature
    };

    #[starknet::interface]
    pub trait IERC20<TContractState> {
        fn transfer(ref self: TContractState, recipient: ContractAddress, amount: u256) -> bool;
        fn transfer_from(
            ref self: TContractState, sender: ContractAddress, recipient: ContractAddress, amount: u256
        ) -> bool;
        fn balance_of(self: @TContractState, account: ContractAddress) -> u256;
    }

    #[storage]
    struct Storage {
        vault_count: u256,
        vaults: Map<u256, Vault>,
        strk20_pool: ContractAddress,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    pub enum Event {
        VaultFunded: VaultFunded,
        HeartbeatRecorded: HeartbeatRecorded,
        RecoveryInitiated: RecoveryInitiated,
        RecoveryCancelled: RecoveryCancelled,
        VaultRecovered: VaultRecovered,
        OwnerExitCompleted: OwnerExitCompleted,
        BeneficiaryUpdated: BeneficiaryUpdated,
        PolicyUpdated: PolicyUpdated,
    }

    #[derive(Drop, starknet::Event)]
    pub struct VaultFunded {
        #[key]
        pub vault_id: u256,
        pub token: ContractAddress,
        pub amount: u256,
        pub owner_control_pubkey: felt252,
        pub beneficiary_commitment: felt252,
        pub inactivity_period: u64,
        pub challenge_period: u64,
    }

    #[derive(Drop, starknet::Event)]
    pub struct HeartbeatRecorded {
        #[key]
        pub vault_id: u256,
        pub new_heartbeat: u64,
        pub owner_nonce: u64,
    }

    #[derive(Drop, starknet::Event)]
    pub struct RecoveryInitiated {
        #[key]
        pub vault_id: u256,
        pub recovery_started_at: u64,
        pub challenge_ends_at: u64,
    }

    #[derive(Drop, starknet::Event)]
    pub struct RecoveryCancelled {
        #[key]
        pub vault_id: u256,
        pub cancelled_at: u64,
    }

    #[derive(Drop, starknet::Event)]
    pub struct VaultRecovered {
        #[key]
        pub vault_id: u256,
        pub amount: u256,
        pub open_note_id: felt252,
        pub recovered_at: u64,
    }

    #[derive(Drop, starknet::Event)]
    pub struct OwnerExitCompleted {
        #[key]
        pub vault_id: u256,
        pub amount: u256,
        pub open_note_id: felt252,
        pub exited_at: u64,
    }

    #[derive(Drop, starknet::Event)]
    pub struct BeneficiaryUpdated {
        #[key]
        pub vault_id: u256,
        pub new_commitment: felt252,
    }

    #[derive(Drop, starknet::Event)]
    pub struct PolicyUpdated {
        #[key]
        pub vault_id: u256,
        pub new_inactivity_period: u64,
        pub new_challenge_period: u64,
    }

    #[constructor]
    fn constructor(ref self: ContractState, strk20_pool: ContractAddress) {
        self.strk20_pool.write(strk20_pool);
        self.vault_count.write(0);
    }

    #[abi(embed_v0)]
    impl VaultXImpl of IVaultX<ContractState> {
        fn fund(
            ref self: ContractState,
            token: ContractAddress,
            amount: u256,
            owner_control_pubkey: felt252,
            beneficiary_commitment: felt252,
            inactivity_period: u64,
            challenge_period: u64,
        ) -> u256 {
            assert(amount > 0, Errors::INVALID_AMOUNT);
            assert(!token.is_zero(), Errors::ZERO_ADDRESS);
            assert(owner_control_pubkey != 0, Errors::INVALID_SIGNATURE);
            assert(beneficiary_commitment != 0, Errors::INVALID_BENEFICIARY_SALT);

            let caller = get_caller_address();
            let this_contract = get_contract_address();

            // Pull tokens into VaultX contract
            let erc20 = IERC20Dispatcher { contract_address: token };
            let success = erc20.transfer_from(caller, this_contract, amount);
            assert(success, 'VaultX: token transfer failed');

            let current_time = get_block_timestamp();
            let new_vault_id = self.vault_count.read() + 1;
            self.vault_count.write(new_vault_id);

            let new_vault = Vault {
                token,
                amount,
                owner_control_pubkey,
                beneficiary_commitment,
                beneficiary_pubkey: 0,
                last_heartbeat: current_time,
                inactivity_period,
                challenge_period,
                recovery_started_at: 0,
                owner_nonce: 0,
                beneficiary_nonce: 0,
                status: VaultStatus::Active,
            };

            self.vaults.write(new_vault_id, new_vault);

            self.emit(
                VaultFunded {
                    vault_id: new_vault_id,
                    token,
                    amount,
                    owner_control_pubkey,
                    beneficiary_commitment,
                    inactivity_period,
                    challenge_period,
                }
            );

            new_vault_id
        }

        fn heartbeat(
            ref self: ContractState,
            vault_id: u256,
            nonce: u64,
            deadline: u64,
            signature_r: felt252,
            signature_s: felt252,
        ) {
            let mut vault = self.vaults.read(vault_id);
            assert(vault.status != VaultStatus::Closed, Errors::VAULT_CLOSED);

            let current_time = get_block_timestamp();
            assert(current_time <= deadline, Errors::INVALID_DEADLINE);
            assert(nonce == vault.owner_nonce, Errors::INVALID_NONCE);

            let chain_id = get_tx_info().unbox().chain_id;
            let contract_address = get_contract_address();

            let message_hash = hash_heartbeat_message(
                chain_id, contract_address, vault_id, nonce, deadline
            );

            let is_valid = verify_stark_signature(
                vault.owner_control_pubkey, message_hash, signature_r, signature_s
            );
            assert(is_valid, Errors::INVALID_SIGNATURE);

            // Fail-Safe Override: If recovery was pending, owner check-in cancels it instantly!
            if vault.status == VaultStatus::RecoveryPending {
                vault.status = VaultStatus::Active;
                vault.recovery_started_at = 0;
                vault.beneficiary_pubkey = 0;
                self.emit(RecoveryCancelled { vault_id, cancelled_at: current_time });
            }

            vault.last_heartbeat = current_time;
            vault.owner_nonce += 1;
            self.vaults.write(vault_id, vault);

            self.emit(
                HeartbeatRecorded {
                    vault_id, new_heartbeat: current_time, owner_nonce: vault.owner_nonce,
                }
            );
        }

        fn initiate_recovery(
            ref self: ContractState,
            vault_id: u256,
            beneficiary_pubkey: felt252,
            salt: felt252,
            signature_r: felt252,
            signature_s: felt252,
        ) {
            let mut vault = self.vaults.read(vault_id);
            assert(vault.status == VaultStatus::Active, Errors::VAULT_NOT_ACTIVE);

            let current_time = get_block_timestamp();
            // Inactivity precondition check
            assert(
                current_time >= vault.last_heartbeat + vault.inactivity_period,
                Errors::NOT_INACTIVE_YET
            );

            // Verify commitment: Poseidon(DOMAIN_BENEFICIARY, beneficiary_pubkey, salt) == stored
            let computed_commitment = compute_beneficiary_commitment(beneficiary_pubkey, salt);
            assert(
                computed_commitment == vault.beneficiary_commitment,
                Errors::INVALID_BENEFICIARY_SALT
            );

            // Verify beneficiary initiation signature
            let chain_id = get_tx_info().unbox().chain_id;
            let contract_address = get_contract_address();
            let message_hash = hash_initiate_recovery_message(
                chain_id, contract_address, vault_id, vault.beneficiary_nonce
            );

            let is_valid = verify_stark_signature(
                beneficiary_pubkey, message_hash, signature_r, signature_s
            );
            assert(is_valid, Errors::INVALID_SIGNATURE);

            vault.status = VaultStatus::RecoveryPending;
            vault.recovery_started_at = current_time;
            vault.beneficiary_pubkey = beneficiary_pubkey;
            vault.beneficiary_nonce += 1;
            self.vaults.write(vault_id, vault);

            self.emit(
                RecoveryInitiated {
                    vault_id,
                    recovery_started_at: current_time,
                    challenge_ends_at: current_time + vault.challenge_period,
                }
            );
        }

        fn recover(
            ref self: ContractState,
            vault_id: u256,
            open_note_id: felt252,
            beneficiary_nonce: u64,
            signature_r: felt252,
            signature_s: felt252,
        ) {
            let mut vault = self.vaults.read(vault_id);
            assert(vault.status == VaultStatus::RecoveryPending, Errors::NOT_RECOVERY_PENDING);

            let current_time = get_block_timestamp();
            // Challenge period must have elapsed
            assert(
                current_time >= vault.recovery_started_at + vault.challenge_period,
                Errors::CHALLENGE_PERIOD_ACTIVE
            );

            assert(beneficiary_nonce == vault.beneficiary_nonce, Errors::INVALID_NONCE);

            // Destination-bound claim check: Signature commits to the STRK20 open_note_id
            let chain_id = get_tx_info().unbox().chain_id;
            let contract_address = get_contract_address();
            let message_hash = hash_recover_message(
                chain_id, contract_address, vault_id, beneficiary_nonce, open_note_id
            );

            // Beneficiary destination signature verification against proven public key
            let is_valid = verify_stark_signature(
                vault.beneficiary_pubkey, message_hash, signature_r, signature_s
            );
            assert(is_valid, Errors::INVALID_SIGNATURE);

            let caller = get_caller_address();
            let recovery_amount = vault.amount;
            assert(recovery_amount > 0, Errors::INVALID_AMOUNT);

            // Close vault and clear balance
            vault.status = VaultStatus::Closed;
            vault.amount = 0;
            vault.beneficiary_nonce += 1;
            self.vaults.write(vault_id, vault);

            // Transfer assets to destination / caller note
            let erc20 = IERC20Dispatcher { contract_address: vault.token };
            let success = erc20.transfer(caller, recovery_amount);
            assert(success, 'VaultX: transfer failed');

            self.emit(
                VaultRecovered {
                    vault_id, amount: recovery_amount, open_note_id, recovered_at: current_time,
                }
            );
        }

        fn owner_exit(
            ref self: ContractState,
            vault_id: u256,
            open_note_id: felt252,
            nonce: u64,
            deadline: u64,
            signature_r: felt252,
            signature_s: felt252,
        ) {
            let mut vault = self.vaults.read(vault_id);
            assert(vault.status != VaultStatus::Closed, Errors::VAULT_CLOSED);

            let current_time = get_block_timestamp();
            assert(current_time <= deadline, Errors::INVALID_DEADLINE);
            assert(nonce == vault.owner_nonce, Errors::INVALID_NONCE);

            let chain_id = get_tx_info().unbox().chain_id;
            let contract_address = get_contract_address();
            let message_hash = hash_owner_exit_message(
                chain_id, contract_address, vault_id, nonce, deadline, open_note_id
            );

            let is_valid = verify_stark_signature(
                vault.owner_control_pubkey, message_hash, signature_r, signature_s
            );
            assert(is_valid, Errors::INVALID_SIGNATURE);

            let exit_amount = vault.amount;
            assert(exit_amount > 0, Errors::INVALID_AMOUNT);

            let caller = get_caller_address();

            vault.status = VaultStatus::Closed;
            vault.amount = 0;
            vault.owner_nonce += 1;
            self.vaults.write(vault_id, vault);

            let erc20 = IERC20Dispatcher { contract_address: vault.token };
            let success = erc20.transfer(caller, exit_amount);
            assert(success, 'VaultX: transfer failed');

            self.emit(
                OwnerExitCompleted {
                    vault_id, amount: exit_amount, open_note_id, exited_at: current_time,
                }
            );
        }

        fn update_beneficiary(
            ref self: ContractState,
            vault_id: u256,
            new_commitment: felt252,
            nonce: u64,
            deadline: u64,
            signature_r: felt252,
            signature_s: felt252,
        ) {
            let mut vault = self.vaults.read(vault_id);
            assert(vault.status != VaultStatus::Closed, Errors::VAULT_CLOSED);
            assert(new_commitment != 0, Errors::INVALID_BENEFICIARY_SALT);

            let current_time = get_block_timestamp();
            assert(current_time <= deadline, Errors::INVALID_DEADLINE);
            assert(nonce == vault.owner_nonce, Errors::INVALID_NONCE);

            let chain_id = get_tx_info().unbox().chain_id;
            let contract_address = get_contract_address();
            let message_hash = hash_update_beneficiary_message(
                chain_id, contract_address, vault_id, nonce, deadline, new_commitment
            );

            let is_valid = verify_stark_signature(
                vault.owner_control_pubkey, message_hash, signature_r, signature_s
            );
            assert(is_valid, Errors::INVALID_SIGNATURE);

            // Cancels any pending recovery and updates commitment
            if vault.status == VaultStatus::RecoveryPending {
                vault.status = VaultStatus::Active;
                vault.recovery_started_at = 0;
                vault.beneficiary_pubkey = 0;
                self.emit(RecoveryCancelled { vault_id, cancelled_at: current_time });
            }

            vault.beneficiary_commitment = new_commitment;
            vault.last_heartbeat = current_time;
            vault.owner_nonce += 1;
            self.vaults.write(vault_id, vault);

            self.emit(BeneficiaryUpdated { vault_id, new_commitment });
        }

        fn update_policy(
            ref self: ContractState,
            vault_id: u256,
            new_inactivity_period: u64,
            new_challenge_period: u64,
            nonce: u64,
            deadline: u64,
            signature_r: felt252,
            signature_s: felt252,
        ) {
            let mut vault = self.vaults.read(vault_id);
            assert(vault.status != VaultStatus::Closed, Errors::VAULT_CLOSED);

            let current_time = get_block_timestamp();
            assert(current_time <= deadline, Errors::INVALID_DEADLINE);
            assert(nonce == vault.owner_nonce, Errors::INVALID_NONCE);

            let chain_id = get_tx_info().unbox().chain_id;
            let contract_address = get_contract_address();
            let message_hash = hash_heartbeat_message(
                chain_id, contract_address, vault_id, nonce, deadline
            );

            let is_valid = verify_stark_signature(
                vault.owner_control_pubkey, message_hash, signature_r, signature_s
            );
            assert(is_valid, Errors::INVALID_SIGNATURE);

            vault.inactivity_period = new_inactivity_period;
            vault.challenge_period = new_challenge_period;
            vault.last_heartbeat = current_time;
            vault.owner_nonce += 1;
            self.vaults.write(vault_id, vault);

            self.emit(PolicyUpdated { vault_id, new_inactivity_period, new_challenge_period });
        }

        fn get_vault(self: @ContractState, vault_id: u256) -> Vault {
            self.vaults.read(vault_id)
        }

        fn get_owner_nonce(self: @ContractState, vault_id: u256) -> u64 {
            let vault = self.vaults.read(vault_id);
            vault.owner_nonce
        }

        fn get_beneficiary_nonce(self: @ContractState, vault_id: u256) -> u64 {
            let vault = self.vaults.read(vault_id);
            vault.beneficiary_nonce
        }

        fn is_recovery_eligible(self: @ContractState, vault_id: u256) -> bool {
            let vault = self.vaults.read(vault_id);
            if vault.status != VaultStatus::Active {
                return false;
            }
            let current_time = get_block_timestamp();
            current_time >= vault.last_heartbeat + vault.inactivity_period
        }

        fn is_recoverable(self: @ContractState, vault_id: u256) -> bool {
            let vault = self.vaults.read(vault_id);
            if vault.status != VaultStatus::RecoveryPending {
                return false;
            }
            let current_time = get_block_timestamp();
            current_time >= vault.recovery_started_at + vault.challenge_period
        }

        fn get_vault_count(self: @ContractState) -> u256 {
            self.vault_count.read()
        }

        fn get_pool_address(self: @ContractState) -> ContractAddress {
            self.strk20_pool.read()
        }
    }
}
