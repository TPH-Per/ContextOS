# ContextOS Adapter Quality Standards
Version 1.0.0 | Derived from VS Code & Slack Reference Implementations

## 1. Payload Requirements
Every event sent to the daemon via `daemon.ingest` MUST contain:
- `content`: (String) Truncated content (max 2000 chars for VS Code, 1000 for Slack).
- `source`: (String) One of `vscode`, `slack`, `gmail`, `notion`, `github`.
- `appContext`: (String) Specific context like file path or channel name.
- `timestamp`: (Number) MS since epoch.
- `sessionId`: (String) Unique session/workspace identifier.

## 2. Filtering Rules
Adapters MUST implement the following filters before sending data:
- **Bot/System Noise:** Skip messages from bots or automated system events.
- **Size Limits:** Skip documents > 500KB.
- **Path Exclusions:** Skip `node_modules`, `.git`, `dist`, and sensitive lock/log files.
- **Min Length:** Skip content < 15 characters to avoid noise (e.g. "ok", "yes").
- **Privacy:** Remove or resolve PII where possible (e.g. resolve Slack user IDs to names).

## 3. Performance Standards
- **Fire-and-Forget:** Ingest calls MUST NOT block the host application's UI thread.
- **Timeout:** Ingest calls SHOULD timeout after 500ms.
- **Debouncing:** Rapid events (like auto-saves) MUST be debounced (min 5s interval per target).

## 4. Testing Requirements
Each adapter MUST have:
- Unit tests for filter logic.
- Integration tests using mock events to verify payload structure.
- Verification of content truncation.
