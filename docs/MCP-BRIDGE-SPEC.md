# ContextOS MCP Bridge Specification (JSON-RPC 2.0)
Version 2.0.0 | Pitch-Ready Spec

## Protocol Overview
ContextOS uses JSON-RPC 2.0 over Unix sockets (POSIX) or TCP Port 49152 (Windows) for inter-process communication.

## Methods

### `daemon.ping`
Health check and latency measurement.
- **Params:** `{}`
- **Result:** `{ "pong": true, "latencyMs": number, "uptime": number }`

### `daemon.status`
Returns system metrics and health.
- **Params:** `{}`
- **Result:** `{ "nodeCount": number, "activeSources": string[], "uptimeSeconds": number, "memoryMB": number, "modelLoaded": boolean }`

### `daemon.ingest`
Writes a context event to memory.
- **Params:** 
  - `content`: string
  - `source`: "vscode" | "slack"
  - `appContext`: string
  - `timestamp`: number
  - `sessionId`: string
- **Result:** `{ "nodeId": string, "deduplicated": boolean }`

### `daemon.recall`
Hybrid vector + graph query.
- **Params:**
  - `query`: string
  - `topK`: number (default 5)
  - `minScore`: number (default 0.75)
  - `sinceTimestamp`: number (optional)
- **Result:** `{ "nodes": ContextNode[], "queryTimeMs": number }`

### `daemon.suggest`
Pushes an agent suggestion to the client.
- **Params:**
  - `summary`: string
  - `sourceNodes`: string[]
  - `triggeredBy`: "vscode" | "slack"
  - `bridgeLabel`: string
  - `actions`: { label: string, command: string, args: any[] }[]
- **Result:** `{ "displayed": true }`

## Error Codes
| Code | Name | Description |
|---|---|---|
| -32000 | EncryptionError | AES key missing or decryption failed |
| -32001 | MemoryStoreError | VectorDB or GraphDB write/read failed |
| -32002 | AgentTimeoutError | Agent inference exceeded 3s limit |
| -32003 | DuplicateEvent | SHA-256 dedup rejected this event |
| -32004 | FilterRejected | Event did not pass adapter filter rules |
| -32005 | DaemonNotReady | Memory engine still initializing |
