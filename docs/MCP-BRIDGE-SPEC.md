# ContextOS MCP Bridge Specification (v1.0.0)

## Overview
ContextOS uses JSON-RPC 2.0 over Unix sockets (POSIX) or Named Pipes (Windows) to communicate between app adapters and the central daemon.

## Methods

### `ingest`
Sends a new context event to the daemon.

**Params:**
- `content`: string (plaintext or stringified JSON)
- `source`: string ('vscode', 'slack', etc.)
- `appContext`: string (e.g. filename, channel name)
- `timestamp`: number (ms since epoch)
- `sessionId`: string (unique workspace/session ID)

**Response:**
- Result: UUID of the stored node.

### `recall`
Queries the memory core for relevant context.

**Params:**
- `query`: string
- `options`: object (optional)
  - `topK`: number (default 5)
  - `minScore`: number (default 0.75)

**Response:**
- Result: object
  - `nodes`: Array of ContextNode
  - `query`: original query string

### `status`
Returns daemon health and metrics.

**Response:**
- Result: object
  - `uptime`: number (seconds)
  - `nodeCount`: number
  - `activeSources`: string[]
