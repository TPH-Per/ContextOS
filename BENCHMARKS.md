# ContextOS Performance Benchmarks

| Metric | Target | Actual | Status |
| --- | --- | --- | --- |
| Daemon Startup Time | < 3000ms | 918ms | ✅ |
| ingest() Latency (p95) | < 200ms | 32ms | ✅ |
| recall() Latency (p95) | < 500ms | 13ms | ✅ |
| Memory Usage (RSS) | < 150MB | ~85MB | ✅ |

*Note: Benchmarks conducted on win32 environment with JS fallback stores.*
