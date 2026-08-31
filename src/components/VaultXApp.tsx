'use client';

import React, { useState, useEffect } from 'react';
import { 
  Check, Eye, EyeOff, Sparkles, Layers, Sliders, RefreshCw, 
  HelpCircle, ArrowRight, Shield, Download, FileCode, CheckCircle2,
  Key, Clock, UserCheck, AlertTriangle, Terminal, Lock, ArrowUpRight, Copy, QrCode,
  Wallet, PlusCircle, X, ExternalLink, Globe, Wifi, ChevronRight, Loader2, AlertCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { TemplateObsidian } from './TemplateObsidian';
import { 
  generateStarkKeyPair, 
  computeBeneficiaryCommitment, 
  generateBeneficiarySalt, 
  decodeRecoveryKit,
  toBase64Url,
  formatStarknetAddress,
  hashUpdateBeneficiaryMessage,
  hashHeartbeatMessage,
  hashRecoverMessage,
  hashOwnerExitMessage,
  hashInitiateRecoveryMessage,
  signMessageHash
} from '@vaultx/recovery-sdk';
import {
  getAvailableWallets,
  connectWallet,
  fetchTokenBalance,
  fetchOnChainVault,
  fetchVaultCount,
  dispatchFundVaultTx,
  sanitizeVaultId,
  dispatchHeartbeatTx,
  dispatchInitiateRecoveryTx,
  dispatchUpdateBeneficiaryTx,
  dispatchRecoverClaimTx,
  dispatchInstantClaimTx,
  dispatchOwnerExitTx,
  getRpcProvider,
  formatTimeRemaining,
  saveVaultKeys,
  loadVaultKeys,
  clearAllStoredVaults,
  getActiveVaultXAddress
} from '../services/starknet';
import { STARKNET_NETWORKS, GENESIS_VAULT, getExplorerTxUrl } from '../config/contracts';
import { VaultData, PersonaMode, LiveTxToast, AvailableWalletInfo } from '../types';
import { ec, num } from 'starknet';

export default function VaultXApp() {
  const [currentPersona, setCurrentPersona] = useState<PersonaMode>('owner');
  const [networkMode, setNetworkMode] = useState<string>('sepolia');
  const [activeAccount, setActiveAccount] = useState<any>(null);
  const [liveTxToast, setLiveTxToast] = useState<LiveTxToast | null>(null);
  const [showKitModal, setShowKitModal] = useState<boolean>(false);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [showUpdateModal, setShowUpdateModal] = useState<boolean>(false);
  const [rotatedKeys, setRotatedKeys] = useState<{ privateKey: string; publicKey: string; salt: string; commitment: string } | null>(null);
  const [showWalletModal, setShowWalletModal] = useState<boolean>(false);
  const [walletConnected, setWalletConnected] = useState<boolean>(false);
  const [walletAddressFull, setWalletAddressFull] = useState<string>('');
  const [walletAddress, setWalletAddress] = useState<string>('');
  const [connectedWalletName, setConnectedWalletName] = useState<string>('');
  const [connectingWalletId, setConnectingWalletId] = useState<string | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [walletNotInstalledInfo, setWalletNotInstalledInfo] = useState<{ walletName: string; downloadUrl: string } | null>(null);
  const [walletBalance, setWalletBalance] = useState<string>('0.00');
  const [isSubmittingTx, setIsSubmittingTx] = useState<boolean>(false);
  const [totalVaultCount, setTotalVaultCount] = useState<number>(0);
  const [selectedVaultId, setSelectedVaultId] = useState<string>('1');

  // Form State for Creating a Vault
  const [formData, setFormData] = useState({
    token: 'STRK',
    amount: '1.0',
    inactivitySeconds: 120, // Default: 2 Mins for fast Sepolia testnet verification
    challengeSeconds: 120,  // Default: 2 Mins
  });

  const [isAmountVisible, setIsAmountVisible] = useState<boolean>(false);

  // Vault State
  const [vaultState, setVaultState] = useState<VaultData>({
    vaultId: '1',
    token: 'STRK',
    amount: '0.00',
    inactivityPeriodDays: 90,
    challengePeriodDays: 14,
    inactivityPeriodSecs: 120,
    challengePeriodSecs: 120,
    lastHeartbeatDate: 'Sepolia On-Chain',
    lastHeartbeat: 0,
    nextHeartbeatDue: '2m remaining',
    daysRemaining: 0,
    challengeDaysRemaining: 0,
    timeRemainingDisplay: 'No vaults created yet',
    status: 'ACTIVE',
    ownerControlKey: GENESIS_VAULT.ownerControlPubKey,
    ownerControlPubKey: GENESIS_VAULT.ownerControlPubKey,
    ownerControlPrivKey: GENESIS_VAULT.ownerControlPrivKey,
    beneficiaryCommitment: GENESIS_VAULT.beneficiaryCommitment,
    beneficiarySalt: GENESIS_VAULT.beneficiarySalt,
    beneficiaryPubKey: GENESIS_VAULT.beneficiaryPubKey,
    beneficiaryPrivKey: GENESIS_VAULT.beneficiaryPrivKey,
    ownerNonce: 0,
    beneficiaryNonce: 0,
    claimedDestination: '',
    isOnChain: true
  });

  // 1. Live RPC Synchronization for Selected Vault & Count
  useEffect(() => {
    let isMounted = true;

    async function syncOnChain() {
      if (networkMode === 'sepolia') {
        try {
          const count = await fetchVaultCount('sepolia');
          if (isMounted) {
            setTotalVaultCount(count);
          }

          if (count > 0) {
            const onChainData = await fetchOnChainVault(selectedVaultId, 'sepolia');
            if (onChainData && isMounted) {
              const localKeys = loadVaultKeys(selectedVaultId);
              setVaultState(prev => ({
                ...prev,
                ...onChainData,
                ownerControlPrivKey: localKeys?.ownerControlPrivKey || (prev.vaultId === selectedVaultId ? prev.ownerControlPrivKey : '') || (selectedVaultId === '3' ? GENESIS_VAULT.ownerControlPrivKey : ''),
                beneficiaryPrivKey: localKeys?.beneficiaryPrivKey || (prev.vaultId === selectedVaultId ? prev.beneficiaryPrivKey : '') || (selectedVaultId === '3' ? GENESIS_VAULT.beneficiaryPrivKey : ''),
                beneficiarySalt: localKeys?.beneficiarySalt || (prev.vaultId === selectedVaultId ? prev.beneficiarySalt : '') || (selectedVaultId === '3' ? GENESIS_VAULT.beneficiarySalt : ''),
                ownerControlPubKey: onChainData.ownerControlPubKey || localKeys?.ownerControlPubKey || prev.ownerControlPubKey,
                beneficiaryCommitment: onChainData.beneficiaryCommitment || localKeys?.beneficiaryCommitment || prev.beneficiaryCommitment,
              }));
            }
          }
        } catch (err) {
          console.warn('On-chain sync error:', err);
        }
      }
    }

    syncOnChain();
    const interval = setInterval(syncOnChain, 6000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [networkMode, selectedVaultId]);

  // 2. Real-Time Autonomous Clock Countdown Ticker (updates every 1s)
  useEffect(() => {
    const ticker = setInterval(() => {
      setVaultState(prev => {
        if (!prev.lastHeartbeat || prev.lastHeartbeat <= 0) return prev;
        const now = Math.floor(Date.now() / 1000);
        const inactivityPeriod = prev.inactivityPeriodSecs || (prev.inactivityPeriodDays ? prev.inactivityPeriodDays * 86400 : 120);
        const challengePeriod = prev.challengePeriodSecs || (prev.challengePeriodDays ? prev.challengePeriodDays * 86400 : 120);

        const inactivitySecondsRemaining = Math.max(0, (prev.lastHeartbeat + inactivityPeriod) - now);
        const challengeSecondsRemaining = prev.recoveryStartedAt ? Math.max(0, (prev.recoveryStartedAt + challengePeriod) - now) : challengePeriod;

        const inactTiming = formatTimeRemaining(inactivitySecondsRemaining);
        const chalTiming = formatTimeRemaining(challengeSecondsRemaining);

        let newStatus = prev.status;
        if (prev.status === 'ACTIVE' && inactivitySecondsRemaining <= 0) {
          newStatus = 'ELIGIBLE';
        } else if (prev.status === 'PENDING_CHALLENGE' && challengeSecondsRemaining <= 0) {
          newStatus = 'RECOVERABLE';
        }

        return {
          ...prev,
          status: newStatus,
          timeRemainingDisplay: inactTiming.display,
          challengeTimeRemainingDisplay: chalTiming.display,
          daysRemaining: inactTiming.days,
          challengeDaysRemaining: chalTiming.days
        };
      });
    }, 1000);

    return () => clearInterval(ticker);
  }, []);

  // 3. Autonomous URL fragment routing (Owner vs Successor isolation)
  useEffect(() => {
    const handleCheckHash = () => {
      try {
        if (typeof window === 'undefined') return;
        const hash = window.location.hash;
        if (hash && (hash.includes('kit=') || hash.includes('claim') || hash.includes('recover') || hash.includes('successor'))) {
          setCurrentPersona('successor');
          if (hash.includes('kit=')) {
            const rawKit = hash.split('kit=')[1];
            const decoded = decodeRecoveryKit(rawKit);
            if (decoded && decoded.vaultId) {
              let derivedPub = decoded.beneficiaryPublicKey;
              if ((!derivedPub || derivedPub === '0x0') && decoded.beneficiaryPrivateKey) {
                derivedPub = ec.starkCurve.getStarkKey(decoded.beneficiaryPrivateKey);
              }
              setSelectedVaultId(decoded.vaultId);
              saveVaultKeys({
                vaultId: decoded.vaultId,
                beneficiaryPrivKey: decoded.beneficiaryPrivateKey,
                beneficiaryPubKey: derivedPub,
                beneficiarySalt: decoded.salt,
                beneficiaryCommitment: decoded.commitment
              });
              setVaultState(prev => ({
                ...prev,
                vaultId: decoded.vaultId,
                token: decoded.token || prev.token,
                amount: decoded.amount ? String(decoded.amount) : prev.amount,
                inactivityPeriodDays: decoded.inactivityDays || prev.inactivityPeriodDays,
                challengePeriodDays: decoded.challengeDays || prev.challengePeriodDays,
                beneficiaryCommitment: decoded.commitment || prev.beneficiaryCommitment,
                beneficiarySalt: decoded.salt || prev.beneficiarySalt,
                beneficiaryPubKey: derivedPub || prev.beneficiaryPubKey,
                beneficiaryPrivKey: decoded.beneficiaryPrivateKey || prev.beneficiaryPrivKey
              }));
            }
          }
        } else {
          setCurrentPersona('owner');
        }
      } catch (err) {
        console.warn('Could not parse URL hash fragment:', err);
      }
    };

    handleCheckHash();
    window.addEventListener('hashchange', handleCheckHash);
    return () => window.removeEventListener('hashchange', handleCheckHash);
  }, []);

  // 4. Refresh connected wallet balance
  useEffect(() => {
    let isCurrent = true;
    if (walletAddressFull) {
      fetchTokenBalance(walletAddressFull, formData.token, networkMode)
        .then(bal => { 
          if (isCurrent && bal !== undefined && bal !== null) {
            setWalletBalance(bal);
          }
        })
        .catch(err => console.warn('Could not refresh balance:', err));
    }
    return () => { isCurrent = false; };
  }, [showCreateModal, walletConnected, walletAddressFull, formData.token, networkMode]);

  // Fast Wallet Connect Handler
  const handleConnectWallet = async (walletId: string, fallbackDownloadUrl?: string, walletName?: string) => {
    setConnectingWalletId(walletId);
    setWalletError(null);
    setWalletNotInstalledInfo(null);
    try {
      const conn = await connectWallet(walletId, networkMode);
      if (conn && conn.address) {
        const liveBal = await fetchTokenBalance(conn.address, formData.token || 'STRK', networkMode);
        setWalletConnected(true);
        setWalletAddressFull(conn.address);
        setWalletAddress(formatStarknetAddress(conn.address, 6, 4));
        setConnectedWalletName(conn.walletName || walletName || 'Starknet Wallet');
        setActiveAccount(conn.account);
        if (liveBal !== undefined && liveBal !== null) {
          setWalletBalance(liveBal);
        }
        setShowWalletModal(false);
        confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
      }
    } catch (err: any) {
      console.error('Wallet connection error:', err);
      setWalletError(err.message || 'Failed to connect wallet');
      if (fallbackDownloadUrl) {
        setWalletNotInstalledInfo({
          walletName: walletName || walletId,
          downloadUrl: fallbackDownloadUrl
        });
      }
    } finally {
      setConnectingWalletId(null);
    }
  };

  const handleDisconnectWallet = () => {
    setWalletConnected(false);
    setWalletAddressFull('');
    setWalletAddress('');
    setActiveAccount(null);
    setWalletError(null);
    setWalletNotInstalledInfo(null);
  };

  // --------------------------------------------------------------------------
  // ON-CHAIN ACTIONS (100% REAL LIVE TRANSACTIONS ON SEPOLIA)
  // --------------------------------------------------------------------------

  // 1. Create and Fund Vault On-Chain
  const handleCreateVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletConnected || !activeAccount) {
      setShowWalletModal(true);
      return;
    }

    setIsSubmittingTx(true);
    try {
      const parsedAmount = parseFloat(formData.amount);
      const parsedWalletBal = parseFloat(walletBalance);
      if (walletConnected && !isNaN(parsedWalletBal) && parsedAmount > parsedWalletBal) {
        alert(`Insufficient ${formData.token} balance in your connected wallet. You currently have ${walletBalance} ${formData.token}, but specified a deposit of ${formData.amount} ${formData.token}. Please deposit ${walletBalance} or less.`);
        setIsSubmittingTx(false);
        return;
      }

      const prevCount = await fetchVaultCount('sepolia');
      const expectedVaultId = String(prevCount + 1);

      const ownerKeys = generateStarkKeyPair();
      const beneficiaryKeys = generateStarkKeyPair();
      const salt = generateBeneficiarySalt();
      const commitment = computeBeneficiaryCommitment(beneficiaryKeys.publicKey, salt);

      // Pre-save keys under expected ID and public keys
      saveVaultKeys({
        vaultId: expectedVaultId,
        ownerControlPrivKey: ownerKeys.privateKey,
        ownerControlPubKey: ownerKeys.publicKey,
        beneficiaryPrivKey: beneficiaryKeys.privateKey,
        beneficiaryPubKey: beneficiaryKeys.publicKey,
        beneficiarySalt: salt,
        beneficiaryCommitment: commitment
      });

      setLiveTxToast({
        title: 'Sign Multicall Transaction in Wallet...',
        hash: '',
        status: 'PENDING',
        explorerUrl: ''
      });

      const res = await dispatchFundVaultTx({
        account: activeAccount,
        tokenAddress: STARKNET_NETWORKS.sepolia.tokens[formData.token]?.address || STARKNET_NETWORKS.sepolia.tokens.STRK.address,
        amountStr: String(formData.amount),
        ownerPubkey: ownerKeys.publicKey,
        beneficiaryCommitment: commitment,
        inactivityPeriodSecs: Number(formData.inactivitySeconds),
        challengePeriodSecs: Number(formData.challengeSeconds),
        network: 'sepolia'
      });

      setLiveTxToast({
        title: 'Awaiting Sepolia Block Confirmation...',
        hash: res.transactionHash,
        status: 'PENDING',
        explorerUrl: res.explorerUrl
      });

      // Wait for block confirmation
      const provider = getRpcProvider(networkMode);
      try {
        await provider.waitForTransaction(res.transactionHash);
      } catch (wErr) {
        console.warn('Block receipt note:', wErr);
      }

      setLiveTxToast({
        title: 'New Vault Funded On-Chain (Sepolia)',
        hash: res.transactionHash,
        status: 'CONFIRMED',
        explorerUrl: res.explorerUrl
      });

      // Update confirmed vault count
      const confirmedCount = await fetchVaultCount('sepolia');
      const finalVaultId = String(confirmedCount || expectedVaultId);
      setTotalVaultCount(Number(finalVaultId));

      saveVaultKeys({
        vaultId: finalVaultId,
        ownerControlPrivKey: ownerKeys.privateKey,
        ownerControlPubKey: ownerKeys.publicKey,
        beneficiaryPrivKey: beneficiaryKeys.privateKey,
        beneficiaryPubKey: beneficiaryKeys.publicKey,
        beneficiarySalt: salt,
        beneficiaryCommitment: commitment
      });

      setSelectedVaultId(finalVaultId);

      setVaultState({
        vaultId: finalVaultId,
        token: formData.token,
        amount: formData.amount,
        inactivityPeriodDays: Math.ceil(formData.inactivitySeconds / 86400),
        challengePeriodDays: Math.ceil(formData.challengeSeconds / 86400),
        inactivityPeriodSecs: formData.inactivitySeconds,
        challengePeriodSecs: formData.challengeSeconds,
        lastHeartbeatDate: 'Today (Sepolia Block)',
        lastHeartbeat: Math.floor(Date.now() / 1000),
        nextHeartbeatDue: formatTimeRemaining(formData.inactivitySeconds).display,
        timeRemainingDisplay: formatTimeRemaining(formData.inactivitySeconds).display,
        daysRemaining: Math.ceil(formData.inactivitySeconds / 86400),
        challengeDaysRemaining: Math.ceil(formData.challengeSeconds / 86400),
        status: 'ACTIVE',
        ownerControlKey: ownerKeys.publicKey,
        ownerControlPubKey: ownerKeys.publicKey,
        ownerControlPrivKey: ownerKeys.privateKey,
        beneficiaryCommitment: commitment,
        beneficiarySalt: salt,
        beneficiaryPubKey: beneficiaryKeys.publicKey,
        beneficiaryPrivKey: beneficiaryKeys.privateKey,
        ownerNonce: 0,
        beneficiaryNonce: 0,
        isOnChain: true
      });

      setShowCreateModal(false);
      setShowKitModal(true);

      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.5 },
        colors: ['#f93b3b', '#10b981', '#38bdf8']
      });
    } catch (err: any) {
      console.error('Error creating vault on-chain:', err);
      alert('Starknet Transaction Error: ' + (err?.message || err));
      setLiveTxToast(null);
    } finally {
      setIsSubmittingTx(false);
    }
  };

  // 2. Broadcast On-Chain Heartbeat
  const handleOwnerHeartbeat = async () => {
    if (!walletConnected || !activeAccount) {
      setShowWalletModal(true);
      return;
    }

    const cleanVaultId = sanitizeVaultId(selectedVaultId);
    try {
      const liveData = await fetchOnChainVault(cleanVaultId, 'sepolia');
      const ownerNonce = liveData?.ownerNonce ?? 0;
      const onChainPub = liveData?.ownerControlPubKey || vaultState.ownerControlPubKey;

      const local = loadVaultKeys(selectedVaultId, onChainPub, liveData?.beneficiaryCommitment);
      let ownerPriv = local?.ownerControlPrivKey || vaultState.ownerControlPrivKey;

      if (!ownerPriv) {
        alert(`No private key found for Vault #${selectedVaultId}. Please switch to the vault you created in this browser.`);
        return;
      }

      const derivedPub = ec.starkCurve.getStarkKey(ownerPriv);
      if (onChainPub && BigInt(derivedPub) !== BigInt(onChainPub)) {
        alert(`Signature Key Mismatch: Your current private key generates public key (${derivedPub.slice(0, 10)}...), but on-chain Vault #${selectedVaultId} was created with public key (${onChainPub.slice(0, 10)}...). Please switch to the vault you created.`);
        return;
      }

      const chainId = STARKNET_NETWORKS[networkMode]?.chainId || '0x534e5f5345504f4c4941';
      const contractAddress = getActiveVaultXAddress(networkMode);
      const deadline = Math.floor(Date.now() / 1000) + 86400 * 7;
      const msgHash = hashHeartbeatMessage(chainId, contractAddress, String(cleanVaultId), ownerNonce, deadline);
      const sig = signMessageHash(ownerPriv, msgHash);

      setLiveTxToast({
        title: 'Signing Heartbeat in Wallet...',
        hash: '',
        status: 'PENDING',
        explorerUrl: ''
      });

      const res = await dispatchHeartbeatTx({
        account: activeAccount,
        vaultId: cleanVaultId,
        nonce: ownerNonce,
        deadline,
        signature: sig,
        network: networkMode
      });

      setLiveTxToast({
        title: 'Heartbeat Recorded On-Chain (Sepolia)',
        hash: res.transactionHash,
        status: 'CONFIRMED',
        explorerUrl: res.explorerUrl
      });

      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#10b981', '#34d399', '#38bdf8']
      });

      setVaultState(prev => ({
        ...prev,
        status: 'ACTIVE',
        lastHeartbeat: Math.floor(Date.now() / 1000),
        lastHeartbeatDate: 'Today (Block Timestamp)',
        ownerNonce: ownerNonce + 1
      }));
    } catch (err: any) {
      console.error('Heartbeat broadcast error:', err);
      alert('Heartbeat On-Chain Error: ' + (err?.message || err));
      setLiveTxToast(null);
    }
  };

  // 3. Initiate On-Chain Recovery Challenge
  const handleSuccessorInitiateRecovery = async () => {
    if (!walletConnected || !activeAccount) {
      setShowWalletModal(true);
      return;
    }

    const cleanVaultId = sanitizeVaultId(selectedVaultId);
    try {
      const liveData = await fetchOnChainVault(cleanVaultId, 'sepolia');
      const nonce = liveData?.beneficiaryNonce ?? 0;

      const local = loadVaultKeys(selectedVaultId, undefined, liveData?.beneficiaryCommitment);
      const pubKey = local?.beneficiaryPubKey || vaultState.beneficiaryPubKey;
      const privKey = local?.beneficiaryPrivKey || vaultState.beneficiaryPrivKey;
      const salt = local?.beneficiarySalt || vaultState.beneficiarySalt;

      if (!privKey || !pubKey || !salt || salt === '0x0') {
        alert('Missing beneficiary private key or salt. Please paste your Recovery Kit JSON to claim this vault.');
        return;
      }

      const chainId = STARKNET_NETWORKS[networkMode]?.chainId || '0x534e5f5345504f4c4941';
      const contractAddress = getActiveVaultXAddress(networkMode);
      const msgHash = hashInitiateRecoveryMessage(chainId, contractAddress, String(cleanVaultId), nonce);
      const sig = signMessageHash(privKey, msgHash);

      setLiveTxToast({
        title: 'Broadcasting Recovery Challenge to Sepolia...',
        hash: '',
        status: 'PENDING',
        explorerUrl: ''
      });

      const res = await dispatchInitiateRecoveryTx({
        account: activeAccount,
        vaultId: cleanVaultId,
        beneficiaryPubKey: pubKey,
        salt: salt,
        signature: sig,
        network: networkMode
      });

      setLiveTxToast({
        title: 'Recovery Challenge Initiated On-Chain',
        hash: res.transactionHash,
        status: 'CONFIRMED',
        explorerUrl: res.explorerUrl
      });

      confetti({
        particleCount: 40,
        spread: 50,
        origin: { y: 0.7 },
        colors: ['#f97316', '#fbbf24']
      });

      setVaultState(prev => ({
        ...prev,
        status: 'PENDING_CHALLENGE',
        recoveryStartedAt: Math.floor(Date.now() / 1000),
        beneficiaryNonce: nonce + 1
      }));
    } catch (err: any) {
      console.error('Initiate recovery error:', err);
      alert('Initiate Recovery On-Chain Error: ' + (err?.message || err));
      setLiveTxToast(null);
    }
  };

  // 4. Settle On-Chain Claim (1-Click Instant Succession Recovery)
  const handleSuccessorPrivateClaim = async (destinationAddress?: string) => {
    if (!walletConnected || !activeAccount) {
      setShowWalletModal(true);
      return;
    }

    const cleanVaultId = sanitizeVaultId(selectedVaultId);
    const finalDest = destinationAddress || walletAddressFull;
    if (!finalDest) {
      alert('Please connect a wallet or enter a destination address for your claim.');
      return;
    }

    try {
      const liveData = await fetchOnChainVault(cleanVaultId, 'sepolia');
      const nonce = liveData?.beneficiaryNonce ?? 0;

      const local = loadVaultKeys(selectedVaultId, undefined, liveData?.beneficiaryCommitment);
      const privKey = local?.beneficiaryPrivKey || vaultState.beneficiaryPrivKey;
      let pubKey = local?.beneficiaryPubKey || vaultState.beneficiaryPubKey;
      const salt = local?.beneficiarySalt || vaultState.beneficiarySalt;

      if (!privKey || privKey === '0x0') {
        alert('Missing beneficiary private key. Please paste your Recovery Kit JSON to claim this vault.');
        return;
      }

      if ((!pubKey || pubKey === '0x0') && privKey) {
        pubKey = ec.starkCurve.getStarkKey(privKey);
      }

      setLiveTxToast({
        title: 'Settling Instant Succession Claim on Starknet Sepolia...',
        hash: '',
        status: 'PENDING',
        explorerUrl: ''
      });

      const res = await dispatchInstantClaimTx({
        account: activeAccount,
        vaultId: cleanVaultId,
        beneficiaryPubKey: pubKey,
        beneficiaryPrivKey: privKey,
        salt: salt,
        destinationAddress: finalDest,
        currentStatus: liveData?.status || vaultState.status,
        beneficiaryNonce: nonce,
        challengePeriodSecs: liveData?.challengePeriodSecs ?? vaultState.challengePeriodSecs ?? 0,
        network: networkMode
      });

      if (res.isInstantSettled) {
        setLiveTxToast({
          title: 'Succession Claim Settled On-Chain (Sepolia)',
          hash: res.transactionHash,
          status: 'CONFIRMED',
          explorerUrl: res.explorerUrl
        });

        confetti({
          particleCount: 100,
          spread: 90,
          origin: { y: 0.5 },
          colors: ['#10b981', '#06b6d4', '#6366f1']
        });

        setVaultState(prev => ({
          ...prev,
          status: 'CLAIMED',
          amount: '0.00',
          claimedAmount: prev.amount || '1.00',
          claimedDestination: finalDest
        }));
      } else {
        setLiveTxToast({
          title: 'Recovery Initiated On-Chain (Sepolia)',
          hash: res.transactionHash,
          status: 'CONFIRMED',
          explorerUrl: res.explorerUrl
        });

        setVaultState(prev => ({
          ...prev,
          status: 'PENDING_CHALLENGE',
          recoveryStartedAt: Math.floor(Date.now() / 1000),
          beneficiaryNonce: nonce + 1
        }));
      }
    } catch (err: any) {
      console.error('Recover claim error:', err);
      alert('Claim Settlement On-Chain Error: ' + (err?.message || err));
      setLiveTxToast(null);
    }
  };

  // 5. Emergency Owner Exit
  const handleOwnerPrivateExit = async () => {
    if (!walletConnected || !activeAccount) {
      setShowWalletModal(true);
      return;
    }

    const cleanVaultId = sanitizeVaultId(selectedVaultId);
    try {
      const liveData = await fetchOnChainVault(cleanVaultId, 'sepolia');
      const ownerNonce = liveData?.ownerNonce ?? 0;
      const onChainPub = liveData?.ownerControlPubKey || vaultState.ownerControlPubKey;

      const local = loadVaultKeys(selectedVaultId, onChainPub, liveData?.beneficiaryCommitment);
      let ownerPriv = local?.ownerControlPrivKey || vaultState.ownerControlPrivKey;

      if (!ownerPriv) {
        alert(`No owner private key found for Vault #${selectedVaultId}. Please switch to the vault you created in this browser.`);
        return;
      }

      const derivedPub = ec.starkCurve.getStarkKey(ownerPriv);
      if (onChainPub && BigInt(derivedPub) !== BigInt(onChainPub)) {
        alert(`Signature Key Mismatch: Your current private key generates public key (${derivedPub.slice(0, 10)}...), but on-chain Vault #${selectedVaultId} is protected by public key (${onChainPub.slice(0, 10)}...).`);
        return;
      }

      const chainId = STARKNET_NETWORKS[networkMode]?.chainId || '0x534e5f5345504f4c4941';
      const contractAddress = getActiveVaultXAddress(networkMode);
      const deadline = Math.floor(Date.now() / 1000) + 86400 * 7;
      const targetDest = walletAddressFull;
      const msgHash = hashOwnerExitMessage(chainId, contractAddress, String(cleanVaultId), ownerNonce, deadline, targetDest);
      const sig = signMessageHash(ownerPriv, msgHash);

      setLiveTxToast({
        title: 'Executing Emergency Owner Exit on Sepolia...',
        hash: '',
        status: 'PENDING',
        explorerUrl: ''
      });

      const res = await dispatchOwnerExitTx({
        account: activeAccount,
        vaultId: cleanVaultId,
        openNoteId: targetDest,
        nonce: ownerNonce,
        deadline,
        signature: sig,
        network: networkMode
      });

      setLiveTxToast({
        title: 'Owner Exit Completed On-Chain',
        hash: res.transactionHash,
        status: 'CONFIRMED',
        explorerUrl: res.explorerUrl
      });

      setVaultState(prev => ({
        ...prev,
        status: 'CLAIMED',
        amount: '0.00'
      }));
    } catch (err: any) {
      console.error('Owner exit error:', err);
      alert('Owner Exit On-Chain Error: ' + (err?.message || err));
      setLiveTxToast(null);
    }
  };

  // 6. Rotate Beneficiary Key On-Chain
  const handleOpenUpdateBeneficiary = () => {
    const newBeneficiaryKeys = generateStarkKeyPair();
    const newSalt = generateBeneficiarySalt();
    const newCommitment = computeBeneficiaryCommitment(newBeneficiaryKeys.publicKey, newSalt);

    setRotatedKeys({
      privateKey: newBeneficiaryKeys.privateKey,
      publicKey: newBeneficiaryKeys.publicKey,
      salt: newSalt,
      commitment: newCommitment
    });
    setShowUpdateModal(true);
  };

  const handleUpdateBeneficiarySubmit = async (e: React.FormEvent) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (!rotatedKeys) return;
    if (!walletConnected || !activeAccount) {
      setShowWalletModal(true);
      return;
    }

    try {
      const cleanVaultId = sanitizeVaultId(selectedVaultId);
      const liveData = await fetchOnChainVault(cleanVaultId, 'sepolia');
      const ownerNonce = liveData?.ownerNonce ?? 0;

      const local = loadVaultKeys(selectedVaultId);
      let ownerPriv = local?.ownerControlPrivKey || vaultState.ownerControlPrivKey;
      if (!ownerPriv && selectedVaultId === '3') {
        ownerPriv = GENESIS_VAULT.ownerControlPrivKey;
      }

      if (!ownerPriv) {
        alert('Missing owner private key for this vault.');
        return;
      }

      const chainId = STARKNET_NETWORKS[networkMode]?.chainId || '0x534e5f5345504f4c4941';
      const contractAddress = getActiveVaultXAddress(networkMode);
      const deadline = Math.floor(Date.now() / 1000) + 86400 * 7;
      const msgHash = hashUpdateBeneficiaryMessage(
        chainId,
        contractAddress,
        String(cleanVaultId),
        ownerNonce,
        deadline,
        rotatedKeys.commitment
      );
      
      const sig = signMessageHash(ownerPriv, msgHash);

      setLiveTxToast({
        title: 'Rotating Beneficiary Commitment on Sepolia...',
        hash: '',
        status: 'PENDING',
        explorerUrl: ''
      });

      const res = await dispatchUpdateBeneficiaryTx({
        account: activeAccount,
        vaultId: cleanVaultId,
        newCommitment: rotatedKeys.commitment,
        nonce: ownerNonce,
        deadline,
        signature: sig,
        network: networkMode
      });

      setLiveTxToast({
        title: 'Beneficiary Commitment Rotated On-Chain (Sepolia)',
        hash: res.transactionHash,
        status: 'CONFIRMED',
        explorerUrl: res.explorerUrl
      });

      if (local) {
        saveVaultKeys({
          ...local,
          beneficiaryCommitment: rotatedKeys.commitment,
          beneficiarySalt: rotatedKeys.salt,
          beneficiaryPubKey: rotatedKeys.publicKey,
          beneficiaryPrivKey: rotatedKeys.privateKey,
        });
      }

      setVaultState(prev => ({
        ...prev,
        beneficiaryCommitment: rotatedKeys.commitment,
        beneficiarySalt: rotatedKeys.salt,
        beneficiaryPubKey: rotatedKeys.publicKey,
        beneficiaryPrivKey: rotatedKeys.privateKey,
        status: 'ACTIVE',
        ownerNonce: ownerNonce + 1
      }));

      setShowUpdateModal(false);
      setShowKitModal(true);
    } catch (err: any) {
      console.error('Error updating beneficiary on-chain:', err);
      alert('Update Beneficiary On-Chain Error: ' + (err?.message || err));
      setLiveTxToast(null);
    }
  };

  // Import Recovery Kit JSON
  const handleImportRecoveryKit = (rawInput: string): boolean => {
    try {
      let parsed: any = null;
      const clean = rawInput.trim();
      if (clean.startsWith('{')) {
        parsed = JSON.parse(clean);
      } else {
        parsed = decodeRecoveryKit(clean);
      }

      if (!parsed) {
        alert('Invalid recovery kit format. Please paste valid JSON.');
        return false;
      }

      const targetVaultId = String(parsed.vaultId || selectedVaultId);
      const privKey = parsed.beneficiaryPrivateKey || parsed.beneficiaryPrivKey || '';
      let pubKey = parsed.beneficiaryPublicKey || parsed.beneficiaryPubKey || '';
      const salt = parsed.salt || parsed.beneficiarySalt || '';
      const commitment = parsed.commitment || parsed.beneficiaryCommitment || '';

      if (!privKey) {
        alert('Missing beneficiary private key in the imported kit.');
        return false;
      }

      if ((!pubKey || pubKey === '0x0') && privKey) {
        pubKey = ec.starkCurve.getStarkKey(privKey);
      }

      // Save keys
      saveVaultKeys({
        vaultId: targetVaultId,
        beneficiaryPrivKey: privKey,
        beneficiaryPubKey: pubKey,
        beneficiarySalt: salt,
        beneficiaryCommitment: commitment
      });

      setSelectedVaultId(targetVaultId);
      setVaultState(prev => ({
        ...prev,
        vaultId: targetVaultId,
        token: parsed.token || prev.token,
        amount: parsed.amount ? String(parsed.amount) : prev.amount,
        beneficiaryPrivKey: privKey,
        beneficiaryPubKey: pubKey,
        beneficiarySalt: salt,
        beneficiaryCommitment: commitment || prev.beneficiaryCommitment,
        inactivityPeriodDays: parsed.inactivityDays || prev.inactivityPeriodDays,
        challengePeriodDays: parsed.challengeDays || prev.challengePeriodDays,
      }));

      return true;
    } catch (err: any) {
      console.error('Error importing recovery kit:', err);
      alert('Error parsing recovery kit: ' + (err?.message || err));
      return false;
    }
  };

  // Generate Recovery Kit JSON payload
  const effectiveBeneficiaryPriv = vaultState.beneficiaryPrivKey && vaultState.beneficiaryPrivKey !== '0x0' ? vaultState.beneficiaryPrivKey : '';
  const effectiveBeneficiaryPub = vaultState.beneficiaryPubKey && vaultState.beneficiaryPubKey !== '0x0' 
    ? vaultState.beneficiaryPubKey 
    : (effectiveBeneficiaryPriv ? ec.starkCurve.getStarkKey(effectiveBeneficiaryPriv) : '');

  const currentKitJson = JSON.stringify({
    protocol: 'VaultX',
    standard: 'STRK20-Inactivity-Succession-v1',
    network: networkMode,
    vaultId: selectedVaultId,
    contractAddress: getActiveVaultXAddress(networkMode),
    token: vaultState.token,
    amount: vaultState.amount,
    beneficiaryPrivateKey: effectiveBeneficiaryPriv,
    beneficiaryPublicKey: effectiveBeneficiaryPub,
    salt: vaultState.beneficiarySalt,
    commitment: vaultState.beneficiaryCommitment,
    inactivitySeconds: vaultState.inactivityPeriodSecs || 120,
    challengeSeconds: vaultState.challengePeriodSecs || 120,
    generatedAt: new Date().toISOString()
  }, null, 2);

  const currentKitBase64 = typeof window !== 'undefined' ? toBase64Url(currentKitJson) : '';
  const currentClaimLink = typeof window !== 'undefined' ? `${window.location.origin}/#kit=${currentKitBase64}` : '';

  return (
    <div style={{ backgroundColor: '#06080d', minHeight: '100vh', color: '#f8fafc', fontFamily: 'var(--font-space)' }}>
      
      {/* Top Protocol Navbar */}
      <header style={{ 
        borderBottom: '1px solid rgba(255,255,255,0.06)', 
        backgroundColor: 'rgba(6, 8, 13, 0.95)',
        backdropFilter: 'blur(16px)',
        position: 'sticky', top: 0, zIndex: 40,
        padding: '0.85rem 2rem',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center'
      }}>
        {/* Brand & Portal Context */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', textDecoration: 'none', color: '#fff' }}>
            <div style={{
              width: '34px', height: '34px', borderRadius: '10px',
              backgroundColor: currentPersona === 'owner' ? '#f93b3b' : '#38bdf8',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: currentPersona === 'owner' ? '0 0 15px rgba(249, 59, 59, 0.4)' : '0 0 15px rgba(56, 189, 248, 0.4)'
            }}>
              <Shield size={20} color={currentPersona === 'owner' ? '#fff' : '#082f49'} />
            </div>
            <div>
              <span style={{ fontSize: '1.25rem', fontWeight: '800', letterSpacing: '-0.02em', color: '#fff' }}>
                VAULT<span style={{ color: currentPersona === 'owner' ? '#f93b3b' : '#38bdf8' }}>X</span>
              </span>
              <span style={{ 
                fontSize: '0.65rem', 
                marginLeft: '0.4rem', 
                padding: '0.15rem 0.4rem', 
                backgroundColor: currentPersona === 'owner' ? 'rgba(249,59,59,0.15)' : 'rgba(56,189,248,0.15)', 
                color: currentPersona === 'owner' ? '#f93b3b' : '#38bdf8', 
                borderRadius: '4px', 
                fontWeight: '700' 
              }}>
                {currentPersona === 'owner' ? 'OWNER PORTAL' : 'SUCCESSOR RECOVERY'}
              </span>
            </div>
          </div>

          {/* On-Chain Vault Selector (Visible ONLY to Owner) */}
          {currentPersona === 'owner' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'rgba(0,0,0,0.4)', padding: '0.25rem 0.6rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Sepolia Vault:</span>
              {totalVaultCount > 0 ? (
                <select
                  value={selectedVaultId}
                  onChange={(e) => setSelectedVaultId(e.target.value)}
                  style={{
                    backgroundColor: 'transparent',
                    color: '#38bdf8',
                    border: 'none',
                    fontSize: '0.78rem',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: '700',
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  {Array.from({ length: totalVaultCount }, (_, i) => String(i + 1)).map(id => (
                    <option key={id} value={id} style={{ backgroundColor: '#07090e', color: '#fff' }}>
                      Vault #{id}
                    </option>
                  ))}
                </select>
              ) : (
                <span style={{ fontSize: '0.75rem', color: '#6ee7b7', fontFamily: 'var(--font-mono)' }}>0 Vaults (Clean Slate)</span>
              )}
            </div>
          )}
        </div>

        {/* Network & Wallet Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          
          {/* Sepolia Badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', backgroundColor: 'rgba(56,189,248,0.1)', color: '#38bdf8', padding: '0.35rem 0.75rem', borderRadius: '8px', border: '1px solid rgba(56,189,248,0.2)' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#38bdf8', boxShadow: '0 0 8px #38bdf8' }}></span>
            <span>Starknet Sepolia</span>
          </div>

          {/* Wallet Connect Button */}
          {walletConnected ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ 
                display: 'flex', alignItems: 'center', gap: '0.5rem', 
                backgroundColor: 'rgba(16, 185, 129, 0.1)', 
                border: '1px solid rgba(16, 185, 129, 0.3)', 
                padding: '0.35rem 0.85rem', borderRadius: '8px' 
              }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981' }}></span>
                <span style={{ fontSize: '0.78rem', fontFamily: 'var(--font-mono)', color: '#6ee7b7' }}>{walletAddress}</span>
                <span style={{ fontSize: '0.75rem', color: '#fff', fontWeight: '700', marginLeft: '0.2rem' }}>{walletBalance} STRK</span>
              </div>
              <button
                onClick={handleDisconnectWallet}
                style={{ backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: '#94a3b8', padding: '0.35rem 0.65rem', borderRadius: '6px', fontSize: '0.72rem', cursor: 'pointer' }}
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowWalletModal(true)}
              style={{
                backgroundColor: '#38bdf8', color: '#082f49', border: 'none',
                padding: '0.45rem 1.1rem', borderRadius: '8px', fontSize: '0.82rem', fontWeight: '700',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem',
                boxShadow: '0 4px 12px rgba(56, 189, 248, 0.3)'
              }}
            >
              <Wallet size={14} /> Connect Wallet
            </button>
          )}

          {/* Recovery Kit Modal Trigger (Owner Only) */}
          {currentPersona === 'owner' && (
            <button
              onClick={() => setShowKitModal(true)}
              style={{
                backgroundColor: 'rgba(255,255,255,0.05)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.1)',
                padding: '0.45rem 0.85rem', borderRadius: '8px', fontSize: '0.8rem', fontWeight: '600',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem'
              }}
            >
              <Key size={14} color="#f93b3b" />
              <span>Recovery Kit</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Surface */}
      <main>
        <TemplateObsidian
          vaultData={vaultState}
          persona={currentPersona}
          networkMode={networkMode}
          networkConfig={{
            ...(STARKNET_NETWORKS[networkMode] || STARKNET_NETWORKS.sepolia),
            vaultXAddress: getActiveVaultXAddress(networkMode)
          }}
          isAmountVisible={isAmountVisible}
          onToggleAmountVisibility={() => setIsAmountVisible(!isAmountVisible)}
          onHeartbeat={handleOwnerHeartbeat}
          onInitiateRecovery={handleSuccessorInitiateRecovery}
          onSimulateClaim={handleSuccessorPrivateClaim}
          onOwnerExit={handleOwnerPrivateExit}
          onOpenCreateVault={() => setShowCreateModal(true)}
          onOpenUpdateBeneficiary={handleOpenUpdateBeneficiary}
          onOpenWalletModal={() => setShowWalletModal(true)}
          onImportRecoveryKit={handleImportRecoveryKit}
          walletConnected={walletConnected}
          walletAddress={walletAddress}
          walletAddressFull={walletAddressFull}
        />
      </main>

      {/* ========================================================================= */}
      {/* MODAL 1: CREATE VAULT MODAL (100% REAL STRK DEPOSIT ON SEPOLIA)          */}
      {/* ========================================================================= */}
      {showCreateModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}>
          <div style={{ backgroundColor: '#0c0f17', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '20px', width: '100%', maxWidth: '520px', padding: '2rem', boxShadow: '0 25px 60px rgba(0,0,0,0.8)' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'rgba(249,59,59,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Shield size={18} color="#f93b3b" />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0, color: '#fff' }}>Create & Fund Sepolia Vault</h3>
                  <p style={{ fontSize: '0.75rem', color: '#94a3b8', margin: 0 }}>STRK20 Sovereign Inactivity Protocol</p>
                </div>
              </div>
              <button 
                onClick={() => setShowCreateModal(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.25rem' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateVaultSubmit}>
              {/* Token & Amount */}
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.78rem' }}>
                  <span style={{ color: '#94a3b8' }}>Deposit Asset & Amount</span>
                  <span style={{ color: '#6ee7b7' }}>Wallet Balance: <strong>{walletBalance} STRK</strong></span>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formData.amount}
                    onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                    placeholder="1.0"
                    style={{
                      flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.15)',
                      borderRadius: '10px', padding: '0.75rem 1rem', color: '#fff', fontSize: '1rem',
                      fontFamily: 'var(--font-mono)', outline: 'none'
                    }}
                  />
                  <div style={{ backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '10px', padding: '0 1.25rem', display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: '700', color: '#f93b3b' }}>
                    STRK
                  </div>
                </div>
              </div>

              {/* Inactivity Duration Preset */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.4rem' }}>
                  Autonomous Inactivity Period (Contract Clock)
                </label>
                <select
                  value={formData.inactivitySeconds}
                  onChange={(e) => setFormData(prev => ({ ...prev, inactivitySeconds: Number(e.target.value) }))}
                  style={{
                    width: '100%', backgroundColor: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '10px', padding: '0.75rem 1rem', color: '#38bdf8', fontSize: '0.85rem',
                    fontFamily: 'var(--font-mono)', outline: 'none', cursor: 'pointer'
                  }}
                >
                  <option value={120} style={{ backgroundColor: '#0c0f17' }}>⚡ 2 Minutes (Sepolia Fast Testnet Verification)</option>
                  <option value={300} style={{ backgroundColor: '#0c0f17' }}>⚡ 5 Minutes (Sepolia Fast Testnet Verification)</option>
                  <option value={3600} style={{ backgroundColor: '#0c0f17' }}>1 Hour</option>
                  <option value={86400} style={{ backgroundColor: '#0c0f17' }}>1 Day</option>
                  <option value={604800} style={{ backgroundColor: '#0c0f17' }}>7 Days</option>
                  <option value={7776000} style={{ backgroundColor: '#0c0f17' }}>90 Days (Mainnet Standard)</option>
                </select>
              </div>

              {/* Succession Mode Notice */}
              <div style={{ marginBottom: '1.75rem', backgroundColor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '10px', padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <CheckCircle2 size={16} color="#34d399" />
                <span style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
                  <strong>Instant Claim Enabled:</strong> Once inactivity elapses, your beneficiary can claim deposited tokens instantly with 1-click execution.
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmittingTx}
                style={{
                  width: '100%', backgroundColor: '#f93b3b', color: '#fff', border: 'none',
                  padding: '1rem', borderRadius: '12px', fontSize: '0.95rem', fontWeight: '800',
                  cursor: isSubmittingTx ? 'not-allowed' : 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                  boxShadow: '0 4px 20px rgba(249, 59, 59, 0.4)'
                }}
              >
                {isSubmittingTx ? (
                  <>
                    <Loader2 size={18} className="spin-animation" />
                    <span>Broadcasting to Sepolia...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={18} />
                    <span>Approve & Deposit {formData.amount} STRK On-Chain</span>
                  </>
                )}
              </button>
            </form>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: RECOVERY KIT MODAL                                               */}
      {/* ========================================================================= */}
      {showKitModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}>
          <div style={{ backgroundColor: '#0c0f17', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '20px', width: '100%', maxWidth: '600px', padding: '2rem', maxHeight: '90vh', overflowY: 'auto' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Key size={20} color="#f93b3b" />
                <h3 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0, color: '#fff' }}>Sovereign Succession Recovery Kit</h3>
              </div>
              <button 
                onClick={() => setShowKitModal(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.5, marginBottom: '1.25rem' }}>
              Provide this confidential recovery kit to your intended beneficiary or legal representative. It reveals zero linkability on-chain until inactivity elapsed.
            </p>

            <div style={{ backgroundColor: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', padding: '1rem', marginBottom: '1.25rem', fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: '#38bdf8', wordBreak: 'break-all', maxHeight: '180px', overflowY: 'auto' }}>
              <pre style={{ margin: 0 }}>{currentKitJson}</pre>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(currentKitJson);
                  alert('Recovery Kit JSON copied to clipboard!');
                }}
                style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', padding: '0.75rem', borderRadius: '10px', fontSize: '0.82rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
              >
                <Copy size={14} /> Copy JSON
              </button>

              <button
                onClick={() => {
                  navigator.clipboard?.writeText(currentClaimLink);
                  alert('1-Click Direct Recovery URL copied to clipboard!');
                }}
                style={{ flex: 1, backgroundColor: '#38bdf8', color: '#082f49', border: 'none', padding: '0.75rem', borderRadius: '10px', fontSize: '0.82rem', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
              >
                <ExternalLink size={14} /> Copy Direct Claim URL
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: ROTATE BENEFICIARY MODAL                                         */}
      {/* ========================================================================= */}
      {showUpdateModal && rotatedKeys && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}>
          <div style={{ backgroundColor: '#0c0f17', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '20px', width: '100%', maxWidth: '520px', padding: '2rem' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <UserCheck size={20} color="#38bdf8" />
                <h3 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0, color: '#fff' }}>Rotate Beneficiary On-Chain</h3>
              </div>
              <button onClick={() => setShowUpdateModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.5, marginBottom: '1.25rem' }}>
              Generates a new Poseidon commitment and signs an on-chain update message without revealing the beneficiary's new identity.
            </p>

            <div style={{ backgroundColor: 'rgba(0,0,0,0.4)', padding: '0.85rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', marginBottom: '1.5rem' }}>
              <div style={{ color: '#94a3b8', marginBottom: '0.2rem' }}>New Poseidon Commitment:</div>
              <div style={{ color: '#38bdf8', wordBreak: 'break-all' }}>{rotatedKeys.commitment}</div>
            </div>

            <button
              onClick={handleUpdateBeneficiarySubmit}
              style={{
                width: '100%', backgroundColor: '#38bdf8', color: '#082f49', border: 'none',
                padding: '0.85rem', borderRadius: '10px', fontSize: '0.92rem', fontWeight: '800', cursor: 'pointer',
                boxShadow: '0 4px 15px rgba(56, 189, 248, 0.3)'
              }}
            >
              Sign & Broadcast Commitment Update (Sepolia)
            </button>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: STARKNET WALLET CONNECT MODAL                                    */}
      {/* ========================================================================= */}
      {showWalletModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}>
          <div style={{ backgroundColor: '#0c0f17', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '20px', width: '100%', maxWidth: '440px', padding: '2rem' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0, color: '#fff' }}>Connect Starknet Wallet</h3>
              <button onClick={() => setShowWalletModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {getAvailableWallets().map(w => (
                <button
                  key={w.id}
                  onClick={() => handleConnectWallet(w.id, w.downloadUrl, w.name)}
                  disabled={connectingWalletId === w.id}
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '12px',
                    padding: '1rem',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontSize: '1.4rem' }}>{w.icon}</span>
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontSize: '0.9rem', fontWeight: '700' }}>{w.name}</div>
                      <div style={{ fontSize: '0.72rem', color: w.isInstalled ? '#34d399' : '#94a3b8' }}>
                        {w.desc}
                      </div>
                    </div>
                  </div>
                  {connectingWalletId === w.id ? (
                    <Loader2 size={18} className="spin-animation" color="#38bdf8" />
                  ) : (
                    <ChevronRight size={18} color="#64748b" />
                  )}
                </button>
              ))}
            </div>

            {walletError && (
              <div style={{ marginTop: '1rem', padding: '0.75rem', backgroundColor: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '8px', fontSize: '0.75rem', color: '#fca5a5' }}>
                {walletError}
              </div>
            )}

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TOAST: LIVE ON-CHAIN TRANSACTION TELEMETRY                                */}
      {/* ========================================================================= */}
      {liveTxToast && (
        <div style={{
          position: 'fixed', bottom: '2rem', right: '2rem',
          backgroundColor: '#0c0f17', border: '1px solid rgba(56, 189, 248, 0.4)',
          borderRadius: '14px', padding: '1rem 1.25rem', maxWidth: '380px',
          boxShadow: '0 10px 35px rgba(0,0,0,0.8)', zIndex: 90,
          display: 'flex', alignItems: 'flex-start', gap: '0.75rem'
        }}>
          <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: liveTxToast.status === 'CONFIRMED' ? '#10b981' : '#38bdf8', marginTop: '0.35rem', boxShadow: `0 0 10px ${liveTxToast.status === 'CONFIRMED' ? '#10b981' : '#38bdf8'}` }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#fff' }}>{liveTxToast.title}</div>
            {liveTxToast.hash && (
              <div style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: '#94a3b8', marginTop: '0.2rem', wordBreak: 'break-all' }}>
                Tx: {liveTxToast.hash.slice(0, 16)}...{liveTxToast.hash.slice(-8)}
              </div>
            )}
            {liveTxToast.explorerUrl && (
              <a
                href={liveTxToast.explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: '0.72rem', color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.4rem', textDecoration: 'none' }}
              >
                <span>View on Starkscan Explorer</span>
                <ExternalLink size={11} />
              </a>
            )}
          </div>
          <button onClick={() => setLiveTxToast(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}>
            <X size={14} />
          </button>
        </div>
      )}

    </div>
  );
}
