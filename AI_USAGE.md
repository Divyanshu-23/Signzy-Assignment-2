# Agentic AI Integration Guide

The **Intelligent Vendor Routing Platform** implements an **Agentic AI Assistant** that operates in a **dual-mode architecture**. It automatically detects if a Gemini API key is configured, and if not, falls back to a locally-simulated Regex/Rule-based NLP processor, ensuring a 100% working evaluation out of the box.

---

## 🤖 AI Capabilities

The AI agent can perform three primary operational tasks:

### 1. English to JSON Configuration Translation
Translate a plain-English operational requirement into a structured JSON configuration.
- **Example Prompt**: *"Use VendorA for 70% traffic and VendorB for 30%, but switch to VendorC if latency crosses 2 seconds."*
- **Output JSON Config**:
```json
{
  "capability": "PAN_VERIFICATION",
  "strategy": "weighted",
  "vendors": [
    {
      "name": "VendorA",
      "weight": 70,
      "costPerRequest": 1.5,
      "timeoutMs": 2000,
      "rateLimitPerMinute": 100,
      "priority": 1
    },
    {
      "name": "VendorB",
      "weight": 30,
      "costPerRequest": 1.2,
      "timeoutMs": 3000,
      "rateLimitPerMinute": 50,
      "priority": 2
    }
  ]
}
```

### 2. Log Anomaly Detection & Diagnostic Reports
Scan live telemetry metrics to locate anomalies (such as elevated error rates, high latencies, or sandbox-triggered vendor outages) and generate a diagnostic report.
- **Example Analysis**:
  - Automatically reads the last 10 minutes of logs.
  - Detects if `VendorA` success rate fell to 40%.
  - Reports: *"Anomaly Detected: VendorA success rate is 40% (high error rate). Recommendation: Shift routing strategy to health-based to automatically isolate VendorA."*

### 3. Strategy Optimization Advisor
Provide recommendations on cost-efficiency, load-balancing, or failover rules.

---

## 🛠️ Dual-Mode Architecture

```
                  +--------------------------------+
                  |     AI Request Triggered       |
                  +---------------+----------------+
                                  |
                   Is GEMINI_API_KEY defined?
                                  |
                 +----------------+----------------+
                 | Yes                             | No
                 v                                 v
    +----------------------------+   +----------------------------+
    |      Gemini 1.5 Flash      |   |   Local Simulated Agent    |
    |  - Generative JSON schemas |   |  - Regex prompt parser     |
    |  - Advanced log heuristics |   |  - Rule-based Diagnostics  |
    |  - Open dialog reasoning   |   |  - Zero-dependency logic   |
    +----------------------------+   +----------------------------+
```

---

## 📋 Sample English Prompts to Test

You can type the following commands in the **Routing Rules** tab or the **AI Assistant** console:

### For Config Generation:
- *"Use Vendor A for 80% and Vendor B for 20%"*
- *"Set weighted strategy where VendorA gets 60% and VendorB gets 40% traffic"*

### For Diagnostics & Analysis:
- *"Are there any unhealthy vendors in my network?"*
- *"Scan for performance anomalies"*
- *"What is the best routing strategy for PAN verification?"*
