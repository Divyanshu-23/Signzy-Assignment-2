import React, { useState, useEffect, useCallback } from 'react';
import { 
  Activity, 
  Cpu, 
  Layers, 
  Send, 
  Terminal, 
  Sliders, 
  ShieldAlert, 
  RefreshCw, 
  Plus, 
  Trash2, 
  HelpCircle, 
  CheckCircle, 
  XCircle, 
  Clock, 
  DollarSign,
  AlertTriangle,
  Play,
  ArrowRight,
  Sparkles,
  User,
  SlidersHorizontal
} from 'lucide-react';

const API_BASE = 'http://localhost:5000/api';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [vendors, setVendors] = useState([]);
  const [configs, setConfigs] = useState([]);
  const [logs, setLogs] = useState([]);
  const [capabilities, setCapabilities] = useState(['PAN_VERIFICATION', 'SMS_OTP', 'OCR_VERIFICATION', 'DOCUMENT_VALIDATION']);
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState(null);

  // Playground States
  const [playCapability, setPlayCapability] = useState('PAN_VERIFICATION');
  const [playPayload, setPlayPayload] = useState('{\n  "pan": "ABCDE1234F",\n  "name": "Rahul Sharma"\n}');
  const [playRequirements, setPlayRequirements] = useState('{\n  "maxLatencyMs": 2000,\n  "preferLowCost": true\n}');
  const [playgroundResult, setPlaygroundResult] = useState(null);

  // Vendor Form States
  const [newVendor, setNewVendor] = useState({
    name: '',
    capability: 'PAN_VERIFICATION',
    costPerRequest: 1.0,
    timeoutMs: 2000,
    rateLimitPerMinute: 100,
    priority: 1,
    weight: 50,
    supportedFeatures: ''
  });

  // Config Form States
  const [selectedCapConfig, setSelectedCapConfig] = useState('PAN_VERIFICATION');
  const [selectedStrategy, setSelectedStrategy] = useState('priority');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiPromptOutput, setAiPromptOutput] = useState(null);

  // AI Chat States
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([
    { role: 'ai', text: 'Hello! I am your Intelligent Vendor Routing Assistant. How can I help you manage or optimize your vendor traffic rules today?' }
  ]);

  // Fetch Data functions
  const fetchData = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      // Fetch vendors metrics
      const vendorRes = await fetch(`${API_BASE}/vendors/metrics`);
      if (!vendorRes.ok) throw new Error('Failed to fetch vendors data');
      const vendorData = await vendorRes.json();
      setVendors(vendorData);

      // Fetch configs
      const configRes = await fetch(`${API_BASE}/routing/configs`);
      if (!configRes.ok) throw new Error('Failed to fetch configurations');
      const configData = await configRes.json();
      setConfigs(configData);

      // Fetch logs
      const logRes = await fetch(`${API_BASE}/routing/logs?limit=50`);
      if (!logRes.ok) throw new Error('Failed to fetch logs');
      const logData = await logRes.json();
      setLogs(logData);

      // Fetch unique capabilities
      const capRes = await fetch(`${API_BASE}/vendors/capabilities`);
      if (capRes.ok) {
        const capData = await capRes.json();
        setCapabilities(capData);
      }
    } catch (err) {
      console.error(err);
      setErrorBanner('Backend server disconnected. Please make sure backend is running on port 5000.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Reset sandbox seed templates
  const handleResetSandbox = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/vendors/reset`, { method: 'POST' });
      if (res.ok) {
        await fetchData();
        alert('Sandbox successfully reset with pre-filled mock vendors!');
      }
    } catch (err) {
      alert('Error resetting sandbox');
    } finally {
      setLoading(false);
    }
  };

  // Toggle Sandbox variables
  const handleUpdateSandbox = async (id, field, value) => {
    try {
      const res = await fetch(`${API_BASE}/vendors/${id}/sandbox`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value })
      });
      if (res.ok) {
        // Optimistic state update
        setVendors(prev => prev.map(v => v._id === id ? { ...v, [field]: value } : v));
      }
    } catch (err) {
      console.error('Failed to update sandbox params', err);
    }
  };

  // Register vendor submit
  const handleRegisterVendor = async (e) => {
    e.preventDefault();
    if (!newVendor.name) return;
    try {
      const featuresArray = newVendor.supportedFeatures
        ? newVendor.supportedFeatures.split(',').map(f => f.trim().toUpperCase())
        : [];
      
      const payload = {
        ...newVendor,
        costPerRequest: Number(newVendor.costPerRequest),
        timeoutMs: Number(newVendor.timeoutMs),
        rateLimitPerMinute: Number(newVendor.rateLimitPerMinute),
        priority: Number(newVendor.priority),
        weight: Number(newVendor.weight),
        supportedFeatures: featuresArray
      };

      const res = await fetch(`${API_BASE}/vendors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setNewVendor({
          name: '',
          capability: 'PAN_VERIFICATION',
          costPerRequest: 1.0,
          timeoutMs: 2000,
          rateLimitPerMinute: 100,
          priority: 1,
          weight: 50,
          supportedFeatures: ''
        });
        await fetchData();
        alert('Vendor registered successfully!');
      }
    } catch (err) {
      alert('Failed to register vendor');
    }
  };

  // Save capability strategy
  const handleSaveStrategy = async (capability, strategy) => {
    try {
      const res = await fetch(`${API_BASE}/routing/configs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ capability, strategy })
      });
      if (res.ok) {
        await fetchData();
        alert(`Successfully set strategy for ${capability} to ${strategy}`);
      }
    } catch (err) {
      alert('Failed to update routing strategy');
    }
  };

  // Save generated AI rule config
  const handleSaveGeneratedConfig = async () => {
    if (!aiPromptOutput || !aiPromptOutput.config) return;
    const cfg = aiPromptOutput.config;
    try {
      // 1. Save Strategy Config
      const res = await fetch(`${API_BASE}/routing/configs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          capability: cfg.capability,
          strategy: cfg.strategy
        })
      });

      // 2. Update Vendor weights and parameters
      if (cfg.vendors && cfg.vendors.length > 0) {
        for (const v of cfg.vendors) {
          // Find matching vendor ID or capability
          const match = vendors.find(x => x.name.toLowerCase() === v.name.toLowerCase() && x.capability === cfg.capability);
          if (match) {
            await fetch(`${API_BASE}/vendors`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: match.name,
                capability: cfg.capability,
                costPerRequest: v.costPerRequest || match.costPerRequest,
                timeoutMs: v.timeoutMs || match.timeoutMs,
                rateLimitPerMinute: v.rateLimitPerMinute || match.rateLimitPerMinute,
                priority: v.priority || match.priority,
                weight: v.weight || match.weight
              })
            });
          }
        }
      }

      if (res.ok) {
        setAiPromptOutput(null);
        setAiPrompt('');
        await fetchData();
        alert('AI Generated Configuration applied and saved successfully!');
      }
    } catch (err) {
      alert('Failed to apply config');
    }
  };

  // Trigger test route call
  const handlePlaygroundCall = async () => {
    setLoading(true);
    setPlaygroundResult(null);
    try {
      let payloadObj = {};
      let reqsObj = {};
      try {
        payloadObj = JSON.parse(playPayload);
      } catch (e) {
        alert('Invalid JSON in Payload input');
        return;
      }
      try {
        reqsObj = JSON.parse(playRequirements);
      } catch (e) {
        alert('Invalid JSON in Requirements input');
        return;
      }

      const res = await fetch(`${API_BASE}/routing/route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          capability: playCapability,
          payload: payloadObj,
          requirements: reqsObj
        })
      });

      const data = await res.json();
      setPlaygroundResult(data);
      await fetchData(); // Refresh statistics and logs
    } catch (err) {
      console.error(err);
      alert('Error triggering routing request');
    } finally {
      setLoading(false);
    }
  };

  // AI Prompt translation trigger
  const handleAiTranslate = async () => {
    if (!aiPrompt) return;
    setLoading(true);
    setAiPromptOutput(null);
    try {
      const res = await fetch(`${API_BASE}/api/ai/generate-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt, capability: selectedCapConfig })
      });
      const data = await res.json();
      setAiPromptOutput(data);
    } catch (err) {
      alert('AI service error');
    } finally {
      setLoading(false);
    }
  };

  // AI Assistant Chat trigger
  const handleAiChat = async (e) => {
    if (e) e.preventDefault();
    if (!chatInput) return;

    const userText = chatInput;
    setChatMessages(prev => [...prev, { role: 'user', text: userText }]);
    setChatInput('');
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: userText, capability: playCapability })
      });
      const data = await res.json();
      setChatMessages(prev => [...prev, { role: 'ai', text: data.text }]);
    } catch (err) {
      setChatMessages(prev => [...prev, { role: 'ai', text: 'Error contacting AI agent.' }]);
    } finally {
      setLoading(false);
    }
  };

  // Quick Action AI trigger
  const triggerAiQuickAction = async (promptType) => {
    setLoading(true);
    try {
      let endpoint = promptType === 'anomaly' ? 'analyze' : 'chat';
      let payload = promptType === 'anomaly' 
        ? { capability: playCapability }
        : { prompt: 'Provide suggestions to optimize my cost-efficiency across all capabilities.', capability: playCapability };

      const res = await fetch(`${API_BASE}/ai/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      setChatMessages(prev => [...prev, { role: 'user', text: promptType === 'anomaly' ? 'Perform health and anomaly check.' : 'Suggest strategy recommendations.' }]);
      setChatMessages(prev => [...prev, { role: 'ai', text: data.text }]);
      setActiveTab('ai');
    } catch (err) {
      alert('Quick action failed');
    } finally {
      setLoading(false);
    }
  };

  // Clear log history
  const handleClearLogs = async () => {
    if (!confirm('Are you sure you want to delete all historical logs?')) return;
    try {
      const res = await fetch(`${API_BASE}/routing/logs`, { method: 'DELETE' });
      if (res.ok) {
        await fetchData();
        alert('Historical logs cleared successfully!');
      }
    } catch (err) {
      alert('Failed to clear logs');
    }
  };

  // Calculate high level dashboard metric summaries
  const totalCalls = logs.length;
  const successRate = totalCalls > 0 
    ? Math.round((logs.filter(l => l.status === 'SUCCESS').length / totalCalls) * 100) 
    : 100;
  const avgLatency = totalCalls > 0
    ? Math.round(logs.reduce((sum, l) => sum + l.latencyMs, 0) / totalCalls)
    : 0;
  const totalCost = logs.reduce((sum, l) => sum + l.cost, 0).toFixed(2);

  return (
    <div className="app-container">
      {/* Sidebar navigation */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Cpu size={22} color="#fff" />
          </div>
          <span className="brand-title">RouterAI Platform</span>
        </div>

        <nav>
          <ul className="nav-links">
            <li className="nav-item">
              <button 
                className={`nav-button ${activeTab === 'dashboard' ? 'active' : ''}`}
                onClick={() => setActiveTab('dashboard')}
              >
                <Activity size={18} /> Live Dashboard
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-button ${activeTab === 'vendors' ? 'active' : ''}`}
                onClick={() => setActiveTab('vendors')}
              >
                <Sliders size={18} /> Sandbox Registry
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-button ${activeTab === 'rules' ? 'active' : ''}`}
                onClick={() => setActiveTab('rules')}
              >
                <SlidersHorizontal size={18} /> Routing Rules
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-button ${activeTab === 'playground' ? 'active' : ''}`}
                onClick={() => setActiveTab('playground')}
              >
                <Play size={18} /> Unified Tester
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-button ${activeTab === 'ai' ? 'active' : ''}`}
                onClick={() => setActiveTab('ai')}
              >
                <Sparkles size={18} /> AI Assistant
              </button>
            </li>
            <li className="nav-item">
              <button 
                className={`nav-button ${activeTab === 'logs' ? 'active' : ''}`}
                onClick={() => setActiveTab('logs')}
              >
                <Terminal size={18} /> Routing Logs
              </button>
            </li>
          </ul>
        </nav>

        <div className="sidebar-footer">
          <span>Backend Status: {errorBanner ? '🔴 Offline' : '🟢 Healthy'}</span>
          <span>Internship Project v1.0</span>
          <span>MERN stack Sandbox</span>
        </div>
      </aside>

      {/* Main content display */}
      <main className="main-content">
        
        {/* Error Notification banner */}
        {errorBanner && (
          <div className="alert-banner alert-banner-warning">
            <AlertTriangle size={20} />
            <div>
              <strong>Service Error:</strong> {errorBanner}
              <button className="btn btn-secondary btn-small" style={{ marginLeft: '1rem' }} onClick={fetchData}>
                <RefreshCw size={12} /> Retry Connection
              </button>
            </div>
          </div>
        )}

        {/* Global Page Header */}
        <div className="page-header">
          <div className="page-title">
            {activeTab === 'dashboard' && (
              <>
                <h1>Live Performance Dashboard</h1>
                <p>Real-time telemetry and metrics aggregator for multi-vendor environments.</p>
              </>
            )}
            {activeTab === 'vendors' && (
              <>
                <h1>Vendor Sandbox Registry</h1>
                <p>Configure vendor capabilities, timeouts, or simulate live outages/latencies.</p>
              </>
            )}
            {activeTab === 'rules' && (
              <>
                <h1>Intelligent Routing Rules</h1>
                <p>Modify routing policies dynamically, or draft config rules in plain English.</p>
              </>
            )}
            {activeTab === 'playground' && (
              <>
                <h1>API Playgrounds & Tester</h1>
                <p>Initiate mock router calls, override requirements, and analyze visual failover cascades.</p>
              </>
            )}
            {activeTab === 'ai' && (
              <>
                <h1>Agentic AI Assistant</h1>
                <p>Chat with AI to analyze log telemetry, isolate slow vendors, and optimize configs.</p>
              </>
            )}
            {activeTab === 'logs' && (
              <>
                <h1>Routing Decision Logs</h1>
                <p>Deep-dive trace files detailing route paths, failover cascades, and step reasoning.</p>
              </>
            )}
          </div>
          
          <div className="header-actions">
            <button className="btn btn-secondary" onClick={fetchData} disabled={loading}>
              <RefreshCw size={16} className={loading ? 'spin' : ''} /> Refresh Data
            </button>
            <button className="btn btn-primary" onClick={handleResetSandbox}>
              Initialize Sandbox Seed Data
            </button>
          </div>
        </div>

        {/* TAB 1: LIVE DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div>
            {/* Overview cards */}
            <div className="metrics-grid">
              <div className="metric-card">
                <div className="metric-info">
                  <h3>Total Traffic Volume</h3>
                  <div className="metric-value">{totalCalls} calls</div>
                </div>
                <div className="icon-wrapper bg-cyan-glow">
                  <Activity size={24} />
                </div>
              </div>
              <div className="metric-card">
                <div className="metric-info">
                  <h3>Avg Success Rate</h3>
                  <div className="metric-value">{successRate}%</div>
                </div>
                <div className="icon-wrapper bg-emerald-glow">
                  <CheckCircle size={24} />
                </div>
              </div>
              <div className="metric-card">
                <div className="metric-info">
                  <h3>Average Latency</h3>
                  <div className="metric-value">{avgLatency} ms</div>
                </div>
                <div className="icon-wrapper bg-purple-glow">
                  <Clock size={24} />
                </div>
              </div>
              <div className="metric-card">
                <div className="metric-info">
                  <h3>Total Cost (USD)</h3>
                  <div className="metric-value">${totalCost}</div>
                </div>
                <div className="icon-wrapper bg-rose-glow">
                  <DollarSign size={24} />
                </div>
              </div>
            </div>

            {/* Quick Agent Actions */}
            <div className="panel" style={{ background: 'linear-gradient(135deg, rgba(6, 182, 212, 0.05), rgba(168, 85, 247, 0.05))', borderColor: 'rgba(6, 182, 212, 0.15)' }}>
              <div className="panel-header" style={{ borderBottom: 'none', marginBottom: '0.5rem', paddingBottom: '0' }}>
                <h2 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Sparkles size={20} color="#06B6D4" /> Proactive AI Operations
                </h2>
              </div>
              <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.25rem', fontSize: '0.95rem' }}>
                Our background AI agent automatically reads request traces and live telemetry. Select a diagnostic report below:
              </p>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <button className="btn btn-secondary" onClick={() => triggerAiQuickAction('anomaly')}>
                  🔍 Scan logs for anomalies & unhealthy vendors
                </button>
                <button className="btn btn-secondary" onClick={() => triggerAiQuickAction('recommend')}>
                  💡 Suggest optimal routing strategy changes
                </button>
              </div>
            </div>

            {/* Vendor comparison cards */}
            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">Registered Vendors & Performance Signals</h2>
                <span className="badge badge-info">Active telemetry: 10 mins window</span>
              </div>
              
              <div className="table-container">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Vendor</th>
                      <th>Capability</th>
                      <th>Avg Latency</th>
                      <th>Success Rate</th>
                      <th>Rate Limit</th>
                      <th>Cost / Call</th>
                      <th>Priority</th>
                      <th>Weight Split</th>
                      <th>Health Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendors.length === 0 ? (
                      <tr>
                        <td colSpan="9" style={{ textAlign: 'center', color: 'var(--color-text-muted)' }}>
                          No vendors registered. Click "Initialize Sandbox Seed Data" above to pre-populate mock vendors.
                        </td>
                      </tr>
                    ) : (
                      vendors.map(v => (
                        <tr key={v._id}>
                          <td><strong>{v.name}</strong></td>
                          <td><span className="badge badge-info">{v.capability}</span></td>
                          <td>
                            <span style={{ color: v.metrics.avgLatency > 1000 ? 'var(--color-rose)' : 'inherit' }}>
                              {v.metrics.avgLatency || v.simulatedLatency || '150'} ms
                            </span>
                          </td>
                          <td>
                            <strong style={{ color: v.metrics.successRate < 80 ? 'var(--color-rose)' : 'var(--color-emerald)' }}>
                              {v.metrics.successRate}%
                            </strong>
                          </td>
                          <td>{v.metrics.totalRequests} / {v.rateLimitPerMinute} req/min</td>
                          <td>${v.costPerRequest.toFixed(2)}</td>
                          <td>P{v.priority}</td>
                          <td>{v.weight}%</td>
                          <td>
                            {v.isDown ? (
                              <span className="badge badge-failed">Offline (Simulated)</span>
                            ) : v.metrics.successRate < 50 ? (
                              <span className="badge badge-warning">Unstable (Bypassed)</span>
                            ) : (
                              <span className="badge badge-success">Healthy</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SANDBOX REGISTRY */}
        {activeTab === 'vendors' && (
          <div className="layout-split">
            {/* Vendor List & Sandbox Controls */}
            <div>
              <div className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">Active Vendor Sandbox Simulator</h2>
                  <span className="badge badge-warning">Interactive Sliders</span>
                </div>
                
                {vendors.length === 0 ? (
                  <p style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '2rem' }}>
                    No vendors registered. Fill out the registry form or reset to defaults.
                  </p>
                ) : (
                  vendors.map(v => (
                    <div className="sandbox-control-card" key={v._id}>
                      <div className="sandbox-header">
                        <div>
                          <strong style={{ fontSize: '1.1rem' }}>{v.name}</strong>
                          <span className="badge badge-info" style={{ marginLeft: '0.75rem' }}>{v.capability}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>Outage Trigger:</span>
                          <label className="toggle-switch">
                            <input 
                              type="checkbox" 
                              checked={v.isDown} 
                              onChange={(e) => handleUpdateSandbox(v._id, 'isDown', e.target.checked)} 
                            />
                            <span className="toggle-slider"></span>
                          </label>
                        </div>
                      </div>

                      <div className="range-slider-group">
                        <label>
                          <span>Simulated Latency Override (ms)</span>
                          <strong>{v.simulatedLatency === 0 ? 'Disabled (Default Profile)' : `${v.simulatedLatency} ms`}</strong>
                        </label>
                        <input 
                          type="range" 
                          min="0" 
                          max="3000" 
                          step="50"
                          value={v.simulatedLatency} 
                          className="slider" 
                          onChange={(e) => handleUpdateSandbox(v._id, 'simulatedLatency', Number(e.target.value))}
                        />
                      </div>

                      <div className="range-slider-group" style={{ marginTop: '1rem' }}>
                        <label>
                          <span>Simulated Error Rate (%)</span>
                          <strong>{v.simulatedErrorRate === 0 ? 'Disabled (Default 5%)' : `${v.simulatedErrorRate}%`}</strong>
                        </label>
                        <input 
                          type="range" 
                          min="0" 
                          max="100" 
                          step="5"
                          value={v.simulatedErrorRate} 
                          className="slider" 
                          onChange={(e) => handleUpdateSandbox(v._id, 'simulatedErrorRate', Number(e.target.value))}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Vendor Registration form */}
            <div>
              <div className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">Register New Vendor</h2>
                </div>
                <form onSubmit={handleRegisterVendor}>
                  <div className="form-group">
                    <label>Vendor Name</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="e.g. IdentityMind" 
                      value={newVendor.name}
                      onChange={(e) => setNewVendor({...newVendor, name: e.target.value})}
                    />
                  </div>

                  <div className="form-group">
                    <label>Capability</label>
                    <select 
                      className="form-control"
                      value={newVendor.capability}
                      onChange={(e) => setNewVendor({...newVendor, capability: e.target.value})}
                    >
                      {capabilities.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label>Cost / Request ($)</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        className="form-control" 
                        value={newVendor.costPerRequest}
                        onChange={(e) => setNewVendor({...newVendor, costPerRequest: e.target.value})}
                      />
                    </div>
                    <div className="form-group">
                      <label>Timeout (ms)</label>
                      <input 
                        type="number" 
                        className="form-control" 
                        value={newVendor.timeoutMs}
                        onChange={(e) => setNewVendor({...newVendor, timeoutMs: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label>Priority (P1-P5)</label>
                      <input 
                        type="number" 
                        min="1"
                        max="5"
                        className="form-control" 
                        value={newVendor.priority}
                        onChange={(e) => setNewVendor({...newVendor, priority: e.target.value})}
                      />
                    </div>
                    <div className="form-group">
                      <label>Weight (%)</label>
                      <input 
                        type="number" 
                        min="0"
                        max="100"
                        className="form-control" 
                        value={newVendor.weight}
                        onChange={(e) => setNewVendor({...newVendor, weight: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Rate Limit (req/min)</label>
                    <input 
                      type="number" 
                      className="form-control" 
                      value={newVendor.rateLimitPerMinute}
                      onChange={(e) => setNewVendor({...newVendor, rateLimitPerMinute: e.target.value})}
                    />
                  </div>

                  <div className="form-group">
                    <label>Supported Features (comma separated)</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="OCR, PAN_VALIDATION, NAME_MATCH" 
                      value={newVendor.supportedFeatures}
                      onChange={(e) => setNewVendor({...newVendor, supportedFeatures: e.target.value})}
                    />
                  </div>

                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                    <Plus size={16} /> Add Vendor to System
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ROUTING RULES */}
        {activeTab === 'rules' && (
          <div className="layout-split">
            {/* Configure Routing Policies */}
            <div>
              <div className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">Active Strategy Rules Engine</h2>
                </div>
                
                <div className="form-group">
                  <label>Select Capability to Configure</label>
                  <select 
                    className="form-control"
                    value={selectedCapConfig}
                    onChange={(e) => {
                      setSelectedCapConfig(e.target.value);
                      const activeC = configs.find(x => x.capability === e.target.value);
                      setSelectedStrategy(activeC ? activeC.strategy : 'priority');
                    }}
                  >
                    {capabilities.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div className="form-group">
                  <label>Select Strategy Policy</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', marginTop: '0.5rem' }}>
                    {['priority', 'weighted', 'latency', 'cost', 'failover', 'health'].map(strat => (
                      <button
                        key={strat}
                        type="button"
                        className={`btn ${selectedStrategy === strat ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ textTransform: 'capitalize', padding: '0.75rem 0.5rem', justifyContent: 'center' }}
                        onClick={() => setSelectedStrategy(strat)}
                      >
                        {strat}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ marginTop: '1.5rem', padding: '1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: '10px', fontSize: '0.9rem' }}>
                  <strong>Strategy Rule Description:</strong>
                  {selectedStrategy === 'priority' && <p style={{ color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>Iterate through vendors according to the priority index (P1 is top). Fail over to next priority vendor if primary fails.</p>}
                  {selectedStrategy === 'weighted' && <p style={{ color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>Distribute traffic randomly matching weight configurations (e.g. 70% VendorA / 30% VendorB).</p>}
                  {selectedStrategy === 'latency' && <p style={{ color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>Sort active candidates dynamically based on their average latency in the last 10 minutes. Calls the fastest vendor.</p>}
                  {selectedStrategy === 'cost' && <p style={{ color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>Order active candidates by price. Calls the cheapest vendor.</p>}
                  {selectedStrategy === 'health' && <p style={{ color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>Order candidates by live success rates (last 10m). Isolate vendors failing more than 50% of requests.</p>}
                  {selectedStrategy === 'failover' && <p style={{ color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>Cascades calls sequentially from primary to backup profiles if timeout boundaries are violated.</p>}
                </div>

                <button 
                  className="btn btn-primary" 
                  style={{ marginTop: '1.5rem', width: '100%' }}
                  onClick={() => handleSaveStrategy(selectedCapConfig, selectedStrategy)}
                >
                  Apply Routing Policy Config
                </button>
              </div>
            </div>

            {/* AI Natural Language Prompter */}
            <div>
              <div className="panel" style={{ border: '1px solid rgba(168, 85, 247, 0.3)' }}>
                <div className="panel-header" style={{ borderBottom: '1px solid rgba(168, 85, 247, 0.15)' }}>
                  <h2 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Sparkles size={20} color="#A855F7" /> Natural Language to JSON
                  </h2>
                </div>

                <div className="form-group">
                  <label>Describe your routing rule in plain English:</label>
                  <textarea 
                    className="form-control"
                    placeholder="e.g. Use VendorA for 70% traffic, VendorB for 30%, but switch to VendorC if latency crosses 2 seconds."
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                  />
                </div>

                <button className="btn btn-primary" style={{ width: '100%', background: 'linear-gradient(135deg, var(--color-purple), var(--color-indigo))' }} onClick={handleAiTranslate} disabled={loading}>
                  <Sparkles size={16} /> {loading ? 'Parsing...' : 'Generate Routing Rules Config'}
                </button>

                {aiPromptOutput && (
                  <div style={{ marginTop: '1.5rem' }}>
                    <div style={{ fontSize: '0.9rem', marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>AI Model Output ({aiPromptOutput.mode}):</span>
                      <button className="btn btn-secondary btn-small" onClick={handleSaveGeneratedConfig}>
                        Apply and Save to System
                      </button>
                    </div>
                    <div className="code-block" style={{ maxHeight: '200px', fontSize: '0.8rem' }}>
                      {JSON.stringify(aiPromptOutput.config, null, 2)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: API PLAYGROUND TESTER */}
        {activeTab === 'playground' && (
          <div className="layout-split">
            {/* Request inputs */}
            <div>
              <div className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">Compose API Request</h2>
                </div>

                <div className="form-group">
                  <label>Capability Target Endpoint</label>
                  <select 
                    className="form-control"
                    value={playCapability}
                    onChange={(e) => {
                      setPlayCapability(e.target.value);
                      if (e.target.value === 'PAN_VERIFICATION') {
                        setPlayPayload('{\n  "pan": "ABCDE1234F",\n  "name": "Rahul Sharma"\n}');
                      } else if (e.target.value === 'SMS_OTP') {
                        setPlayPayload('{\n  "mobile": "+919876543210",\n  "message": "Your OTP code is 9513"\n}');
                      } else if (e.target.value === 'OCR_VERIFICATION') {
                        setPlayPayload('{\n  "docType": "INVOICE",\n  "amount": "4500"\n}');
                      } else {
                        setPlayPayload('{\n  "docNumber": "DL-55201201923"\n}');
                      }
                    }}
                  >
                    {capabilities.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div className="form-group">
                  <label>Request Input Payload (JSON)</label>
                  <textarea 
                    className="form-control" 
                    style={{ fontFamily: 'monospace' }}
                    value={playPayload}
                    onChange={(e) => setPlayPayload(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label>Client Service Requirements / Constraints (JSON)</label>
                  <textarea 
                    className="form-control" 
                    style={{ fontFamily: 'monospace' }}
                    value={playRequirements}
                    onChange={(e) => setPlayRequirements(e.target.value)}
                  />
                </div>

                <button className="btn btn-primary" style={{ width: '100%' }} onClick={handlePlaygroundCall} disabled={loading}>
                  <Send size={16} /> Execute API Call
                </button>
              </div>
            </div>

            {/* Visual execution cascade tracer */}
            <div>
              <div className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">Execution Cascade Trace</h2>
                </div>

                {!playgroundResult ? (
                  <p style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '4rem' }}>
                    Send an API Router call to inspect step-by-step failovers and latency responses.
                  </p>
                ) : (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                      <strong>Status Outcome:</strong>
                      <span className={`badge ${playgroundResult.status === 'SUCCESS' ? 'badge-success' : 'badge-failed'}`}>
                        {playgroundResult.status}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem', padding: '1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: '10px' }}>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Vendor Used</div>
                        <strong style={{ color: 'var(--color-cyan)' }}>{playgroundResult.vendorUsed}</strong>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Aggregate Latency</div>
                        <strong>{playgroundResult.latencyMs} ms</strong>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Accumulated Cost</div>
                        <strong>${playgroundResult.cost.toFixed(2)}</strong>
                      </div>
                    </div>

                    <div style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                      <strong>Routing Decision Path reasoning:</strong>
                      <p style={{ color: 'var(--color-text-secondary)', marginTop: '0.25rem', paddingLeft: '0.5rem', borderLeft: '3px solid var(--color-cyan)' }}>
                        {playgroundResult.routingReason}
                      </p>
                    </div>

                    <div style={{ marginTop: '1.5rem' }}>
                      <strong>Cascade Steps Visualized:</strong>
                      <div className="attempts-flow">
                        {playgroundResult.attempts && playgroundResult.attempts.map((attempt, index) => (
                          <div className={`attempt-step ${attempt.status}`} key={index}>
                            <div>
                              {attempt.status === 'SUCCESS' ? <CheckCircle size={16} color="var(--color-emerald)" /> : 
                               attempt.status === 'SKIPPED' ? <AlertTriangle size={16} color="var(--color-amber)" /> :
                               <XCircle size={16} color="var(--color-rose)" />}
                            </div>
                            <div style={{ flexGrow: 1 }}>
                              <strong>{attempt.vendor}</strong>
                              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                {attempt.message || `Response code logic: ${attempt.status}`}
                              </div>
                            </div>
                            <div style={{ textAlign: 'right', fontSize: '0.85rem' }}>
                              <div>{attempt.latencyMs ? `${attempt.latencyMs}ms` : '-'}</div>
                              <div style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem' }}>
                                {attempt.cost ? `$${attempt.cost.toFixed(2)}` : ''}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {playgroundResult.response && (
                      <div style={{ marginTop: '1.5rem' }}>
                        <strong>Unified API Standard Response:</strong>
                        <div className="code-block" style={{ fontSize: '0.8rem' }}>
                          {JSON.stringify(playgroundResult.response, null, 2)}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: AI ASSISTANT CHAT */}
        {activeTab === 'ai' && (
          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Sparkles size={20} color="#06B6D4" /> AI Operations Console
              </h2>
            </div>
            
            <div className="chat-window">
              <div className="chat-messages">
                {chatMessages.map((msg, idx) => (
                  <div key={idx} className={`message ${msg.role === 'user' ? 'message-user' : 'message-ai'}`}>
                    {msg.role === 'ai' && <div style={{ fontSize: '0.75rem', color: 'var(--color-cyan)', marginBottom: '0.25rem', fontWeight: 600 }}>RouterAI Agent</div>}
                    {msg.role === 'user' && <div style={{ fontSize: '0.75rem', color: 'var(--color-purple)', marginBottom: '0.25rem', fontWeight: 600 }}>Operator</div>}
                    
                    {/* Render basic markdown blocks for formatting */}
                    <div style={{ whiteSpace: 'pre-wrap' }}>
                      {msg.text}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="message message-ai" style={{ color: 'var(--color-text-muted)' }}>
                    AI is analyzing server telemetry...
                  </div>
                )}
              </div>

              <form onSubmit={handleAiChat} className="chat-input-area">
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Ask AI: e.g., 'Scan logs for anomalies' or 'What is the cheapest strategy for SMS?'"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                />
                <button type="submit" className="btn btn-primary">
                  Ask Agent
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 6: ROUTING LOGS */}
        {activeTab === 'logs' && (
          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Unified Router Audit Trail Logs</h2>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-danger btn-small" onClick={handleClearLogs}>
                  <Trash2 size={14} /> Clear Log History
                </button>
              </div>
            </div>

            <div className="table-container">
              <table className="custom-table" style={{ fontSize: '0.85rem' }}>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Capability</th>
                    <th>Vendor Used</th>
                    <th>Status</th>
                    <th>Latency</th>
                    <th>Accumulated Cost</th>
                    <th>Decision Reasoning Breakdown</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan="7" style={{ textAlign: 'center', color: 'var(--color-text-muted)' }}>
                        No execution log history found. Head to the Playground to trigger transactions!
                      </td>
                    </tr>
                  ) : (
                    logs.map((log, idx) => (
                      <tr key={log._id || idx}>
                        <td>{new Date(log.timestamp).toLocaleTimeString()}</td>
                        <td><span className="badge badge-info">{log.capability}</span></td>
                        <td><strong>{log.vendorUsed}</strong></td>
                        <td>
                          <span className={`badge ${log.status === 'SUCCESS' ? 'badge-success' : 'badge-failed'}`}>
                            {log.status}
                          </span>
                        </td>
                        <td>{log.latencyMs} ms</td>
                        <td>${log.cost.toFixed(2)}</td>
                        <td style={{ color: 'var(--color-text-secondary)', maxWidth: '400px', whiteSpace: 'normal', wordBreak: 'break-word' }}>
                          {log.routingReason}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
