# Recovery Vault

Private inactivity-based crypto recovery on Starknet, built with [STRK20](https://strk20.starknet.io).

Recovery Vault lets users park assets in a self-custodied vault and privately designate a successor. While the owner stays active (heartbeats), they keep full control. If they stop checking in for a chosen period, the successor can initiate recovery and — after a challenge window — claim the assets directly into a private STRK20 balance.

> An **inactivity-triggered asset succession protocol**. Not a will, not death detection, not social recovery.

## How it works

```
Owner funds vault (privately, via STRK20)
        │
   heartbeats keep it ACTIVE
        │
   owner inactive > inactivity period
        ▼
 successor initiates recovery
        │
   challenge window (owner can still cancel by checking in)
        ▼
 destination-bound private claim
        │
        ▼
 STRK20 pool → encrypted note → successor's private balance
```

## Privacy model

| Information | Visibility |
| --- | --- |
| Vault exists / token / amount | Public |
| Inactivity & challenge periods, status | Public |
| Owner wallet linkage | Hidden |
| Successor identity & wallet | Private (commitment only) |
| Owner → successor relationship | Private |
| Claim destination | Private note |

## Status

Under active development for the [STRK20 Private Sprint](https://strk20.starknet.io/hackathon) (Aug 14–31, 2026).

## License

[MIT](./LICENSE)
