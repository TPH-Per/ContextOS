# ContextOS Architecture
Version 2.0.0

## Data Flow
1. **App Adapters (VS Code, Slack):** Watch for user events, filter noise, and push `RawEvent` to Daemon.
2. **Daemon (JSON-RPC):** Receives events, encrypts them (AES-256-GCM), and stores them in Memory Core.
3. **Memory Core:** Hybrid storage using Vector DB (Semantic Similarity) and Graph DB (Temporal/Contextual adjacency).
4. **Agents (RecallAgent):** Periodically poll for new events, trigger recall queries, and surface proactive suggestions via Gemini Flash 2.0.
5. **UI (Webview):** Displays suggestions and context feed directly in the developer's IDE.

## Security Model
- **Local-first:** Data never leaves the machine.
- **Encrypted at rest:** Context nodes are encrypted before being written to disk.
- **Passphrase-derived keys:** Keys are derived from a user passphrase and never stored.
