'use client';

import React, { useState } from 'react';
import { 
  Shield, Activity, Lock, Key, AlertTriangle, CheckCircle2, 
  Terminal, RefreshCw, Cpu, Database, Eye, EyeOff, ArrowRight, Zap, ExternalLink,
  Clock, ShieldAlert, ArrowDownLeft, XCircle, Copy, Check, QrCode, FileJson,
  Layers, Send, HelpCircle, Wallet, ArrowUpRight, UserCheck, Upload, ChevronDown, ChevronUp
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { 
  hashHeartbeatMessage,
  hashRecoverMessage,
  signMessageHash,
  isValidStarknetAddress,
  formatStarknetAddress
} from '@vaultx/recovery-sdk';
import { VaultData, PersonaMode, NetworkConfig, SignatureState } from '../types';

export interface TemplateObsidianProps {
  vaultData: VaultData;
  persona: PersonaMode;
  networkMode?: string;
  networkConfig?: NetworkConfig | any;
  isAmountVisible?: boolean;
  onToggleAmountVisibility?: () => void;
  onHeartbeat: () => void;
  onInitiateRecovery?: () => void;
  onSimulateClaim: (destinationAddress?: string) => void;
  onOwnerExit?: () => void;
  onOpenCreateVault?: () => void;
  onOpenUpdateBeneficiary?: () => void;
  onOpenWalletModal?: () => void;
  onImportRecoveryKit?: (rawKit: string) => boolean;
  walletConnected?: boolean;
  walletAddress?: string;
  walletAddressFull?: string;
}

export function TemplateObsidian({ 
  vaultData, 
  persona, 
  networkMode = 'sepolia',
  networkConfig = {},
  isAmountVisible = false,
  onToggleAmountVisibility,
  onHeartbeat, 
  onInitiateRecovery, 
  onSimulateClaim, 
  onOwnerExit,
  onOpenCreateVault,
  onOpenUpdateBeneficiary,
  onOpenWalletModal,
  onImportRecoveryKit,
  walletConnected = false,
  walletAddress = '0x0488...0542',
  walletAddressFull = '0x04882e30d72910A30699B4913B61Bb756754f7193CA0dD01d32cf73957160542'
}: TemplateObsidianProps) {

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [claimMode, setClaimMode] = useState<'connect' | 'paste'>('connect');
  const [manualAddress, setManualAddress] = useState('0x04882e30d72910A30699B4913B61Bb756754f7193CA0dD01d32cf73957160542');
  const [pastedKitJson, setPastedKitJson] = useState('');
  const [showImportCard, setShowImportCard] = useState(false);
  const [kitImportSuccess, setKitImportSuccess] = useState(false);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handlePasteAddress = async () => {
    try {
      const text = await navigator.clipboard?.readText();
      if (text) {
        setManualAddress(text.trim());
      }
    } catch {}
  };

  const handleTriggerImport = () => {
    if (!pastedKitJson.trim()) return;
    if (onImportRecoveryKit) {
      const success = onImportRecoveryKit(pastedKitJson.trim());
      if (success) {
        setKitImportSuccess(true);
        setShowImportCard(false);
        setPastedKitJson('');
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
        setTimeout(() => setKitImportSuccess(false), 5000);
      }
    }
  };

  const effectiveClaimAddress = claimMode === 'connect' 
    ? (walletConnected ? walletAddressFull : '')
    : manualAddress.trim();

  const isManualAddressValid = isValidStarknetAddress(manualAddress);
  const isClaimReady = claimMode === 'connect' 
    ? (walletConnected && isValidStarknetAddress(walletAddressFull))
    : isManualAddressValid;

  const hasBeneficiaryKeys = !!(vaultData.beneficiaryPrivKey && vaultData.beneficiaryPrivKey !== '0x0');

  return (
    <div style={{ backgroundColor: '#07090e', color: '#f1f5f9', minHeight: '100vh', padding: '1.5rem 2rem', fontFamily: 'var(--font-space)' }}>
      
      {/* Top Banner / Breadcrumb */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ 
            fontSize: '0.75rem', 
            fontFamily: 'var(--font-mono)', 
            backgroundColor: 'rgba(255,255,255,0.06)', 
            padding: '0.2rem 0.6rem', 
            borderRadius: '4px',
            color: '#94a3b8'
          }}>
            ON-CHAIN VAULT #{vaultData.vaultId || '1'}
          </span>
          <span style={{ fontSize: '0.85rem', color: '#64748b' }}>/</span>
          <span style={{ fontSize: '0.85rem', color: persona === 'owner' ? '#34d399' : '#38bdf8', fontWeight: '600' }}>
            {persona === 'owner' ? 'Owner Control Terminal' : 'Successor Recovery Interface'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {persona === 'owner' && (
            <button
              onClick={onOpenCreateVault}
              style={{
                backgroundColor: '#f93b3b',
                color: '#fff',
                border: 'none',
                padding: '0.45rem 1rem',
                borderRadius: '8px',
                fontSize: '0.82rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                boxShadow: '0 2px 10px rgba(249,59,59,0.3)'
              }}
            >
              + Create & Fund Vault On-Chain
            </button>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.8rem', color: '#94a3b8' }}>
            <span>Network: <strong style={{ color: '#38bdf8' }}>Starknet Sepolia</strong></span>
            <span>·</span>
            <span>STRK20 Contract: <strong style={{ color: '#10b981' }}>ONLINE</strong></span>
          </div>
        </div>
      </div>

      {persona === 'owner' ? (
        /* ================= OWNER DASHBOARD ================= */
        <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1.65fr', gap: '1.5rem' }}>
          
          {/* Left Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Vault Status Card */}
            <div className={vaultData.status === 'ACTIVE' ? "glass-panel-glow-emerald" : "glass-panel-glow-crimson"} style={{
              borderRadius: '16px',
              padding: '1.75rem',
              position: 'relative'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#94a3b8' }}>
                    AUTONOMOUS ON-CHAIN HEARTBEAT MONITOR
                  </span>
                  <h2 style={{ fontSize: '1.6rem', fontWeight: '700', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span className={vaultData.status === 'ACTIVE' ? "pulse-dot" : ""} style={{
                      width: '12px', height: '12px', borderRadius: '50%',
                      backgroundColor: vaultData.status === 'ACTIVE' ? '#10b981' : '#f93b3b',
                      display: 'inline-block'
                    }}></span>
                    {vaultData.status === 'ACTIVE' ? 'PROTECTION ACTIVE' : 'INACTIVITY ELAPSED'}
                  </h2>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Vault Asset Balance</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'flex-end', marginTop: '0.2rem' }}>
                    <span style={{ fontSize: '1.4rem', fontWeight: '800', fontFamily: 'var(--font-mono)' }}>
                      {isAmountVisible ? `${vaultData.amount} ${vaultData.token}` : '•••••••• STRK'}
                    </span>
                    <button 
                      onClick={onToggleAmountVisibility}
                      style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.2rem' }}
                    >
                      {isAmountVisible ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Heartbeat Status Box */}
              <div style={{ 
                backgroundColor: 'rgba(0,0,0,0.3)', 
                borderRadius: '12px', 
                padding: '1.25rem', 
                border: '1px solid rgba(255,255,255,0.06)',
                display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem',
                marginBottom: '1.25rem'
              }}>
                <div>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block' }}>Last On-Chain Heartbeat</span>
                  <span style={{ fontSize: '0.95rem', fontWeight: '600', color: '#e2e8f0', marginTop: '0.2rem', display: 'block' }}>
                    {vaultData.lastHeartbeatDate || 'Sepolia Block'}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block' }}>Autonomous Inactivity Clock</span>
                  <span style={{ fontSize: '0.95rem', fontWeight: '700', color: vaultData.daysRemaining <= 1 ? '#f93b3b' : '#34d399', fontFamily: 'var(--font-mono)', marginTop: '0.2rem', display: 'block' }}>
                    {vaultData.timeRemainingDisplay || `${vaultData.daysRemaining} Days Remaining`}
                  </span>
                </div>
              </div>

              {/* Owner Actions */}
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  onClick={onHeartbeat}
                  style={{
                    flex: 1,
                    backgroundColor: '#10b981',
                    color: '#064e3b',
                    border: 'none',
                    padding: '0.75rem 1rem',
                    borderRadius: '10px',
                    fontSize: '0.88rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)'
                  }}
                >
                  <Activity size={16} /> Broadcast On-Chain Heartbeat
                </button>

                <button
                  onClick={onOwnerExit}
                  style={{
                    backgroundColor: 'rgba(239, 68, 68, 0.12)',
                    color: '#f87171',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    padding: '0.75rem 1rem',
                    borderRadius: '10px',
                    fontSize: '0.85rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem'
                  }}
                >
                  <ShieldAlert size={16} /> Emergency Owner Exit
                </button>
              </div>
            </div>

            {/* Inactivity & Succession Policy Card */}
            <div className="glass-panel" style={{ borderRadius: '16px', padding: '1.5rem', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: '700', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Clock size={16} color="#38bdf8" /> Succession Policy & Parameters
                </h3>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div style={{ backgroundColor: 'rgba(0,0,0,0.25)', padding: '0.85rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.04)' }}>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Inactivity Threshold</span>
                  <div style={{ fontSize: '0.95rem', fontWeight: '700', color: '#fff', marginTop: '0.2rem', fontFamily: 'var(--font-mono)' }}>
                    {vaultData.inactivityPeriodSecs ? `${vaultData.inactivityPeriodSecs} Seconds` : `${vaultData.inactivityPeriodDays} Days`}
                  </div>
                </div>
                <div style={{ backgroundColor: 'rgba(0,0,0,0.25)', padding: '0.85rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.04)' }}>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Challenge Grace Period</span>
                  <div style={{ fontSize: '0.95rem', fontWeight: '700', color: '#fff', marginTop: '0.2rem', fontFamily: 'var(--font-mono)' }}>
                    {vaultData.challengePeriodSecs ? `${vaultData.challengePeriodSecs} Seconds` : `${vaultData.challengePeriodDays} Days`}
                  </div>
                </div>
              </div>

              <p style={{ fontSize: '0.78rem', color: '#64748b', margin: 0, lineHeight: 1.4 }}>
                If you do not broadcast a heartbeat for {vaultData.inactivityPeriodSecs ? `${vaultData.inactivityPeriodSecs}s` : `${vaultData.inactivityPeriodDays}d`}, your successor can initiate an on-chain recovery challenge.
              </p>
            </div>

          </div>

          {/* Right Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Beneficiary Zero-Knowledge Commitment Card */}
            <div className="glass-panel" style={{ borderRadius: '16px', padding: '1.5rem', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: '700', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Key size={16} color="#f93b3b" /> Zero-Knowledge Beneficiary Commitment
                </h3>
                <button
                  onClick={onOpenUpdateBeneficiary}
                  style={{
                    backgroundColor: 'rgba(56, 189, 248, 0.1)',
                    color: '#38bdf8',
                    border: '1px solid rgba(56, 189, 248, 0.25)',
                    padding: '0.35rem 0.75rem',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  Rotate Beneficiary
                </button>
              </div>

              <div style={{ backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: '10px', padding: '1rem', border: '1px solid rgba(255,255,255,0.04)', marginBottom: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>On-Chain Poseidon Commitment:</span>
                  <button 
                    onClick={() => copyToClipboard(vaultData.beneficiaryCommitment, 'commit')}
                    style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '0.72rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                  >
                    {copiedKey === 'commit' ? <Check size={12} /> : <Copy size={12} />} Copy
                  </button>
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#38bdf8', wordBreak: 'break-all' }}>
                  {vaultData.beneficiaryCommitment}
                </div>
              </div>

              <p style={{ fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.4, margin: 0 }}>
                🔒 <strong>Zero Linkability:</strong> Starknet smart contract only knows this Poseidon hash. The beneficiary's public key and identity are cryptographically concealed until succession.
              </p>
            </div>

            {/* Smart Contract Technical Registry */}
            <div className="glass-panel" style={{ borderRadius: '16px', padding: '1.5rem', border: '1px solid rgba(255,255,255,0.06)' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Terminal size={16} color="#34d399" /> Smart Contract Technical Registry
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.78rem', fontFamily: 'var(--font-mono)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: '0.5rem' }}>
                  <span style={{ color: '#94a3b8' }}>Contract Address:</span>
                  <span style={{ color: '#fff' }}>{formatStarknetAddress(networkConfig?.vaultXAddress || '0x544aa7af47e136ef4efe246010ad74b690201d4bcf09fcca3fd00fa8ccb985c', 8, 6)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: '0.5rem' }}>
                  <span style={{ color: '#94a3b8' }}>STRK Token Address:</span>
                  <span style={{ color: '#fff' }}>{formatStarknetAddress(networkConfig?.tokens?.STRK?.address || '0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d', 8, 6)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: '0.5rem' }}>
                  <span style={{ color: '#94a3b8' }}>Owner Nonce (Anti-Replay):</span>
                  <span style={{ color: '#38bdf8' }}>{vaultData.ownerNonce || 0}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>Beneficiary Nonce:</span>
                  <span style={{ color: '#38bdf8' }}>{vaultData.beneficiaryNonce || 0}</span>
                </div>
              </div>
            </div>

          </div>

        </div>
      ) : (
        /* ================= SUCCESSOR RECOVERY FLOW ================= */
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          
          <div className="glass-panel" style={{ borderRadius: '20px', padding: '2.5rem', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
            
            {/* Header */}
            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
              <span style={{ fontSize: '0.75rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: '#38bdf8', fontWeight: '700' }}>
                STRK20 ON-CHAIN SUCCESSION RECOVERY
              </span>
              <h2 style={{ fontSize: '2rem', fontWeight: '800', marginTop: '0.35rem' }}>
                {vaultData.status === 'ACTIVE' && 'Vault Status: NOT YET ELIGIBLE'}
                {vaultData.status === 'ELIGIBLE' && 'Vault Status: RECOVERY READY ON-CHAIN'}
                {vaultData.status === 'PENDING_CHALLENGE' && 'Vault Status: RECOVERY PENDING (Challenge Window)'}
                {vaultData.status === 'RECOVERABLE' && 'Vault Status: READY TO CLAIM'}
                {vaultData.status === 'CLAIMED' && 'Vault Status: CLAIMED INTO PRIVATE WALLET'}
              </h2>
              <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginTop: '0.5rem' }}>
                On-Chain Vault ID #{vaultData.vaultId || '1'} · Asset: <strong>{vaultData.amount} {vaultData.token}</strong>
              </p>
            </div>

            {/* Recovery Kit Verification & Import Bar */}
            <div style={{ 
              backgroundColor: 'rgba(0,0,0,0.4)', 
              borderRadius: '12px', 
              padding: '1rem 1.25rem', 
              border: hasBeneficiaryKeys ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(245, 158, 11, 0.3)',
              marginBottom: '1.75rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <Key size={18} color={hasBeneficiaryKeys ? '#10b981' : '#f59e0b'} />
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: '700', color: hasBeneficiaryKeys ? '#6ee7b7' : '#fcd34d' }}>
                      {hasBeneficiaryKeys 
                        ? `Recovery Credentials Active for Vault #${vaultData.vaultId}` 
                        : `No Recovery Kit Loaded for Vault #${vaultData.vaultId}`}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                      {hasBeneficiaryKeys 
                        ? 'Your secret salt and key are loaded and ready for on-chain proof generation.' 
                        : 'Import your Recovery Kit JSON to claim this vault.'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setShowImportCard(!showImportCard)}
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.06)',
                    color: '#38bdf8',
                    border: '1px solid rgba(56, 189, 248, 0.25)',
                    padding: '0.4rem 0.8rem',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <Upload size={13} />
                  <span>{showImportCard ? 'Hide Importer' : 'Import Recovery Kit JSON'}</span>
                  {showImportCard ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
              </div>

              {kitImportSuccess && (
                <div style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#34d399', padding: '0.5rem 0.75rem', borderRadius: '6px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <CheckCircle2 size={14} /> Recovery Kit successfully verified and loaded for Vault #{vaultData.vaultId}!
                </div>
              )}

              {/* Collapsible Importer Textarea */}
              {showImportCard && (
                <div style={{ marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                  <textarea
                    rows={4}
                    value={pastedKitJson}
                    onChange={(e) => setPastedKitJson(e.target.value)}
                    placeholder='Paste Recovery Kit JSON or base64 payload here (e.g. {"vaultId": "3", "beneficiaryPrivateKey": "0x...", "salt": "0x..."})'
                    style={{
                      width: '100%',
                      backgroundColor: 'rgba(0,0,0,0.6)',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '8px',
                      padding: '0.75rem',
                      color: '#38bdf8',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.75rem',
                      outline: 'none',
                      resize: 'vertical',
                      boxSizing: 'border-box'
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                    <button
                      onClick={handleTriggerImport}
                      disabled={!pastedKitJson.trim()}
                      style={{
                        backgroundColor: '#38bdf8',
                        color: '#082f49',
                        border: 'none',
                        padding: '0.5rem 1rem',
                        borderRadius: '8px',
                        fontSize: '0.8rem',
                        fontWeight: '700',
                        cursor: pastedKitJson.trim() ? 'pointer' : 'not-allowed',
                        opacity: pastedKitJson.trim() ? 1 : 0.5
                      }}
                    >
                      Verify & Load Recovery Kit
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* State-specific UI */}
            {vaultData.status === 'ACTIVE' && (
              <div style={{ textAlign: 'center', padding: '2.5rem', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.06)' }}>
                <Clock size={44} color="#38bdf8" style={{ marginBottom: '1rem' }} />
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '0.5rem' }}>The vault owner is actively checking in on Starknet</h3>
                <p style={{ fontSize: '0.88rem', color: '#94a3b8', maxWidth: '520px', margin: '0 auto 1.5rem', lineHeight: 1.6 }}>
                  Last on-chain check-in: <strong>{vaultData.lastHeartbeatDate || 'Sepolia'}</strong>. Inactivity threshold will be unlocked automatically on Starknet Sepolia in <strong>{vaultData.timeRemainingDisplay || `${vaultData.daysRemaining} days`}</strong>.
                </p>
                <div style={{ 
                  display: 'inline-flex', 
                  alignItems: 'center', 
                  gap: '0.5rem', 
                  backgroundColor: 'rgba(56, 189, 248, 0.1)', 
                  border: '1px solid rgba(56, 189, 248, 0.25)', 
                  padding: '0.5rem 1rem', 
                  borderRadius: '8px', 
                  fontSize: '0.8rem', 
                  color: '#38bdf8', 
                  fontFamily: 'var(--font-mono)' 
                }}>
                  <span>Autonomous Contract Clock:</span>
                  <strong>{vaultData.timeRemainingDisplay || `${vaultData.daysRemaining} days remaining`}</strong>
                </div>
              </div>
            )}

            {(vaultData.status === 'ELIGIBLE' || vaultData.status === 'PENDING_CHALLENGE' || vaultData.status === 'RECOVERABLE') && (
              <div style={{ padding: '2rem', backgroundColor: 'rgba(16, 185, 129, 0.06)', borderRadius: '16px', border: '1px solid rgba(16, 185, 129, 0.35)', boxShadow: '0 10px 40px rgba(0,0,0,0.5)' }}>
                
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#10b981' }}>
                    <CheckCircle2 size={24} />
                    <div>
                      <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#fff', margin: 0 }}>
                        Inactivity Threshold Met · Ready to Claim Instantly
                      </h3>
                      <p style={{ fontSize: '0.78rem', color: '#a1a1aa', margin: '0.15rem 0 0 0' }}>
                        Specify the Starknet wallet where your <strong>{vaultData.amount} {vaultData.token}</strong> will be deposited on Sepolia.
                      </p>
                    </div>
                  </div>
                  <div style={{ 
                    backgroundColor: 'rgba(16, 185, 129, 0.15)', 
                    border: '1px solid rgba(16, 185, 129, 0.3)', 
                    color: '#34d399', 
                    padding: '0.3rem 0.75rem', 
                    borderRadius: '6px', 
                    fontSize: '0.75rem', 
                    fontFamily: 'var(--font-mono)',
                    fontWeight: '700'
                  }}>
                    {vaultData.amount} {vaultData.token}
                  </div>
                </div>

                {/* Claim Destination Selection Card */}
                <div style={{ backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.08)', padding: '1.25rem', marginBottom: '1.5rem' }}>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <label style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#94a3b8', fontWeight: '700' }}>
                      Step 1: Choose Claim Destination Wallet
                    </label>
                    
                    {/* Dual Mode Switcher */}
                    <div style={{ display: 'flex', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '8px', padding: '0.2rem', border: '1px solid rgba(255,255,255,0.08)' }}>
                      <button
                        type="button"
                        onClick={() => setClaimMode('connect')}
                        style={{
                          backgroundColor: claimMode === 'connect' ? 'rgba(56, 189, 248, 0.25)' : 'transparent',
                          color: claimMode === 'connect' ? '#38bdf8' : '#94a3b8',
                          border: claimMode === 'connect' ? '1px solid rgba(56, 189, 248, 0.4)' : 'none',
                          padding: '0.3rem 0.75rem',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <Wallet size={12} /> Connect Browser Wallet
                      </button>
                      <button
                        type="button"
                        onClick={() => setClaimMode('paste')}
                        style={{
                          backgroundColor: claimMode === 'paste' ? 'rgba(56, 189, 248, 0.25)' : 'transparent',
                          color: claimMode === 'paste' ? '#38bdf8' : '#94a3b8',
                          border: claimMode === 'paste' ? '1px solid rgba(56, 189, 248, 0.4)' : 'none',
                          padding: '0.3rem 0.75rem',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <Copy size={12} /> Custom / Paste Address
                      </button>
                    </div>
                  </div>

                  {/* Mode A: Connect Wallet */}
                  {claimMode === 'connect' && (
                    <div>
                      {walletConnected ? (
                        <div style={{ 
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          backgroundColor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)',
                          borderRadius: '10px', padding: '0.75rem 1rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981' }}></div>
                            <span style={{ fontSize: '0.85rem', fontFamily: 'var(--font-mono)', color: '#34d399' }}>
                              {walletAddressFull}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: '700' }}>CONNECTED</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenWalletModal}
                          style={{
                            width: '100%', backgroundColor: '#38bdf8', color: '#082f49', border: 'none',
                            padding: '0.85rem', borderRadius: '10px', fontSize: '0.9rem', fontWeight: '800',
                            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem'
                          }}
                        >
                          <Wallet size={16} /> Connect Starknet Wallet (Argent X / Braavos)
                        </button>
                      )}
                    </div>
                  )}

                  {/* Mode B: Paste Address */}
                  {claimMode === 'paste' && (
                    <div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input
                          type="text"
                          value={manualAddress}
                          onChange={(e) => setManualAddress(e.target.value)}
                          placeholder="0x..."
                          style={{
                            flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', border: `1px solid ${isManualAddressValid ? 'rgba(56, 189, 248, 0.4)' : 'rgba(239, 68, 68, 0.5)'}`,
                            borderRadius: '10px', padding: '0.75rem 1rem', color: '#fff', fontSize: '0.85rem',
                            fontFamily: 'var(--font-mono)', outline: 'none'
                          }}
                        />
                        <button
                          type="button"
                          onClick={handlePasteAddress}
                          style={{
                            backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
                            borderRadius: '10px', padding: '0 1rem', color: '#94a3b8', fontSize: '0.75rem',
                            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem'
                          }}
                        >
                          <Copy size={12} /> Paste
                        </button>
                      </div>
                    </div>
                  )}

                </div>

                {/* Submit Claim Button */}
                <button
                  onClick={() => onSimulateClaim(effectiveClaimAddress)}
                  disabled={!isClaimReady || (vaultData.status === 'PENDING_CHALLENGE' && (vaultData.challengeDaysRemaining || 0) > 0 && !vaultData.challengeTimeRemainingDisplay?.includes('Elapsed'))}
                  style={{
                    width: '100%',
                    backgroundColor: isClaimReady ? '#10b981' : 'rgba(255,255,255,0.08)',
                    color: isClaimReady ? '#064e3b' : '#64748b',
                    border: 'none',
                    padding: '1rem',
                    borderRadius: '12px',
                    fontSize: '1rem',
                    fontWeight: '800',
                    cursor: isClaimReady ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    boxShadow: isClaimReady ? '0 4px 20px rgba(16, 185, 129, 0.4)' : 'none'
                  }}
                >
                  <Zap size={18} />
                  <span>
                    {vaultData.status === 'PENDING_CHALLENGE' && (vaultData.challengeDaysRemaining || 0) > 0 && !vaultData.challengeTimeRemainingDisplay?.includes('Elapsed')
                      ? `Challenge Window Active (${vaultData.challengeTimeRemainingDisplay})`
                      : `⚡ Settle & Claim ${vaultData.amount} ${vaultData.token} Instantly`}
                  </span>
                </button>

              </div>
            )}

            {vaultData.status === 'CLAIMED' && (
              <div style={{ textAlign: 'center', padding: '2.5rem', backgroundColor: 'rgba(16, 185, 129, 0.05)', borderRadius: '16px', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                <CheckCircle2 size={48} color="#10b981" style={{ marginBottom: '1rem' }} />
                <h3 style={{ fontSize: '1.4rem', fontWeight: '800', color: '#fff', marginBottom: '0.5rem' }}>
                  Vault Succession Completed On-Chain!
                </h3>
                <p style={{ fontSize: '0.88rem', color: '#94a3b8', maxWidth: '480px', margin: '0 auto', lineHeight: 1.5 }}>
                  The tokens from Vault #{vaultData.vaultId} have been transferred into the beneficiary destination wallet on Starknet Sepolia.
                </p>
              </div>
            )}

          </div>

        </div>
      )}

    </div>
  );
}
