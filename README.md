# Intelligent Vendor Routing Platform (MERN Stack)

An enterprise-grade, high-performance, and visually stunning **Intelligent Vendor Routing Platform** built from scratch using the **MERN Stack** (MongoDB, Express, React, Node.js). 

This platform exposes a single unified API to the client and routes requests to the best available third-party vendor (e.g. for PAN verification, OCR, SMS OTP, etc.) based on configurable routing rules and live performance signals (cost, latency, success rate, availability, rate limits). It features a real-time sandbox simulation panel, visual cascade trace flows, and an **Agentic AI** assistant.

---

## 🚀 Key Features

1. **Multi-Vendor Capabilities**: Register multiple vendors for capabilities like `PAN_VERIFICATION`, `SMS_OTP`, `OCR_VERIFICATION`, and `DOCUMENT_VALIDATION`.
2. **Unified API Endpoint**: Unified `/route` client endpoint that masks backend vendor calls and returns a standardized response.
3. **Advanced Routing Strategies**:
   - **Priority-based**: Cascades calls sequentially based on priority index.
   - **Weighted-split**: Randomly distributes traffic matching configured weights (e.g. 70/30 split).
   - **Lowest Latency**: Analyzes average performance signals in the last 10 minutes and routes to the fastest.
   - **Lowest Cost**: Selects the cheapest candidate.
   - **Failover / Fallback**: Automatic failover cascade if timeout thresholds or error boundaries are violated.
   - **Health-based**: Tracks live success rates. Circuit-breaks and bypasses unstable vendors showing `< 50%` success rate.
4. **Interactive Sandbox Simulator**: Toggle vendor outages, inject arbitrary latencies, or set error rates, and see the router adapt instantly!
5. **Visual Cascade Tracer**: Interactive visual flow representing failover hops, latency, and costs step-by-step.
6. **Agentic AI Console**:
   - Translate plain English instructions into JSON routing rules configuration.
   - Scan telemetry logs to detect anomalies or unhealthy vendors.
   - Chat assistant to query optimization advice.

---

## 🛠️ Tech Stack & Architecture

- **Backend**: Node.js, Express, Mongoose, Axios
- **Frontend**: React (Vite-based) styled using premium **Vanilla CSS Glassmorphism** (No Tailwind)
- **Database**: MongoDB (with automatic fallback to `mongodb-memory-server` or a local JSON-file Database Store)

```
                       +---------------------------+
                       |      Client / Browser     |
                       +-------------+-------------+
                                     |
                                     | POST /route
                                     v
                       +-------------+-------------+
                       |    Express.js Backend     |
                       +-------------+-------------+
                                     |
              +----------------------+----------------------+
              |                      |                      |
              v                      v                      v
      +-------+-------+      +-------+-------+      +-------+-------+
      | Routing Engine|      | Database Store|      |   AI Agent    |
      +-------+-------+      +-------+-------+      +-------+-------+
              |                      |                      |
              | (Select Strategy)    | (Mongoose / Fallback)| (Gemini API /
              |                      |  - Vendors           |  NLP Parser)
              |                      |  - Configs           |
              v                      |  - Audit Logs        |
      +-------+-------+              v                      v
      | Sandbox Mock  |       +------+------+       +-------+-------+
      |  Vendor Service| <---->| MongoDB /   |<----->| Unified Logs  |
      +-------+-------+       | JSON Files  |       +---------------+
              |               +-------------+
      +-------+-------+
      | Vendor A / B  |
      +---------------+
```

---

## 📦 Installation & Setup

### Prerequisites
- Node.js (v18+) and npm installed.
- *Note: MongoDB is optional. If you don't have MongoDB installed/running, the server automatically starts an in-memory MongoDB server or falls back to a JSON-file data store (`backend/data/*.json`).*

### 1. Configure Environment
Create a `.env` file inside the `backend` folder:
```env
PORT=5000
NODE_ENV=development

# Optional: Provide standard MongoDB URI (defaults to in-memory DB if empty)
MONGO_URI=

# Optional: Provide Gemini API Key for live AI Agent features (defaults to NLP parser simulation if empty)
GEMINI_API_KEY=your_gemini_api_key_here
```

### 2. Install Dependencies
Run the installation command from the root directory:
```bash
npm run install:all
```

### 3. Run the Application
Start the frontend and backend servers concurrently:
```bash
npm run start
```
- Backend will run on: `http://localhost:5000`
- Frontend Vite client will run on: `http://localhost:5173` (or the next available port)

---

## 📊 Standardized API Endpoints

### 1. Unified Route Request
- **URL**: `POST /api/routing/route`
- **Payload**:
```json
{
  "capability": "PAN_VERIFICATION",
  "payload": {
    "pan": "ABCDE1234F",
    "name": "Rahul Sharma"
  },
  "requirements": {
    "maxLatencyMs": 2000,
    "preferLowCost": true
  }
}
```
- **Response**:
```json
{
  "status": "SUCCESS",
  "vendorUsed": "VendorB",
  "routingReason": "Strategy: COST. Candidates ordered by cost per request. VendorB selected as cheapest.",
  "latencyMs": 185,
  "cost": 1.2,
  "response": {
    "panStatus": "VALID",
    "nameMatch": true,
    "verificationId": "PAN_V8S2N9X1A"
  }
}
```

### 2. View Live Metrics
- **URL**: `GET /api/vendors/metrics`
- **Response**: Returns a aggregated list of all vendors, matching their configuration settings with live average latencies, success rates, and request volumes from logs.

---

## 🛡️ Sandbox Failover Verification Guide
To test the automatic switching and failover cascade:
1. Open the **Sandbox Registry** tab in the dashboard.
2. Under **VendorA** (primary PAN verification), toggle **Outage Trigger** to **ON** (simulating vendor down).
3. Switch to the **Unified Tester** tab and execute a PAN verification call.
4. Inspect the **Execution Cascade Trace**:
   - You will see **VendorA** show `FAILED (VENDOR_DOWN)` status.
   - The router automatically cascades to **VendorB** (or next priority candidate) which shows `SUCCESS`.
   - The `routingReason` will document the cascade transition.
