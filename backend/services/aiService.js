import axios from 'axios';
import Vendor from '../models/Vendor.js';
import Log from '../models/Log.js';
import RoutingConfig from '../models/RoutingConfig.js';
import { getRecentVendorMetrics } from './routingService.js';

/**
 * Local simulated AI engine for fallback when no API key is set
 */
const simulatedAIResponse = async (prompt, context = {}) => {
  const normalized = prompt.toLowerCase();

  // 1. Natural Language Config Generation
  if (normalized.includes('vendor') && (normalized.includes('%') || normalized.includes('traffic') || normalized.includes('percent'))) {
    // Parse weights
    const vendorMatches = [...prompt.matchAll(/(vendor\s*[a-zA-Z0-9]+)/gi)];
    const percentMatches = [...prompt.matchAll(/(\d+)%/g)];
    
    const parsedVendors = [];
    vendorMatches.forEach((match, index) => {
      const name = match[0].replace(/\s+/g, ''); // "Vendor A" -> "VendorA"
      const weight = percentMatches[index] ? parseInt(percentMatches[index][1]) : 50;
      parsedVendors.push({
        name,
        weight,
        costPerRequest: index === 0 ? 1.5 : (index === 1 ? 1.2 : 2.0),
        timeoutMs: normalized.includes('2 seconds') || normalized.includes('2000') ? 2000 : 3000,
        rateLimitPerMinute: index === 0 ? 100 : 50,
        priority: index + 1
      });
    });

    const parsedConfig = {
      capability: context.capability || 'PAN_VERIFICATION',
      strategy: parsedVendors.length > 1 ? 'weighted' : 'priority',
      vendors: parsedVendors
    };

    return {
      success: true,
      mode: 'MOCK_AI_PARSER',
      text: `### Simulated AI Response\n\nI have parsed your prompt and generated the routing configuration. Since you are in local sandbox mode, I used a regex-based NLP parser.\n\nHere is the generated configuration:\n\n\`\`\`json\n${JSON.stringify(parsedConfig, null, 2)}\n\`\`\``,
      config: parsedConfig
    };
  }

  // 2. Anomaly detection / Recommendations
  if (normalized.includes('anomaly') || normalized.includes('unhealthy') || normalized.includes('status') || normalized.includes('recommend')) {
    const capability = context.capability || 'PAN_VERIFICATION';
    const metrics = await getRecentVendorMetrics(capability);
    const vendors = await Vendor.find({ capability });

    let analysis = `### Simulated AI Log & Health Analysis\n\nAnalyzed performance signals for **${capability}**:\n\n`;
    let anomalies = [];
    let recommendations = [];

    vendors.forEach(v => {
      const m = metrics[v.name] || { successRate: 100, avgLatency: 150, totalRequests: 0, errorRate: 0 };
      analysis += `- **${v.name}**: Success Rate: ${m.successRate}%, Avg Latency: ${m.avgLatency}ms, Volume: ${m.totalRequests} calls\n`;

      if (v.isDown) {
        anomalies.push(`🔴 **${v.name}** is marked as DOWN in the sandbox.`);
        recommendations.push(`⚠️ Switch routing strategy to **failover** or **health-based** to bypass ${v.name}.`);
      } else if (m.successRate < 80 && m.totalRequests > 0) {
        anomalies.push(`⚠️ **${v.name}** error rate is high (${m.errorRate}%).`);
        recommendations.push(`🔧 Enable **health-based routing** to automatically isolate ${v.name} until error rates subside.`);
      } else if (m.avgLatency > 1500 && m.totalRequests > 0) {
        anomalies.push(`⏳ **${v.name}** is experiencing high latency (${m.avgLatency}ms).`);
        recommendations.push(`⚡ Use **lowest latency routing** to shift traffic dynamically to faster vendors.`);
      }
    });

    if (anomalies.length === 0) {
      analysis += `\n✅ **All vendors are healthy and performing within parameters.**\n`;
      recommendations.push(`💡 Currently using default strategy. If you want to optimize cost, try configuring **lowest cost routing**.`);
    } else {
      analysis += `\n**Detected Anomalies:**\n` + anomalies.map(a => `- ${a}`).join('\n') + `\n`;
    }

    analysis += `\n**AI Recommendations:**\n` + recommendations.map(r => `- ${r}`).join('\n');

    return {
      success: true,
      mode: 'MOCK_AI_ANALYST',
      text: analysis
    };
  }

  // 3. General Chat Fallback
  return {
    success: true,
    mode: 'MOCK_AI_CHAT',
    text: `### Intelligent Router Assistant\n\nHello! I am your Intelligent Routing AI. Currently running in Local Fallback Mode. To unlock full LLM reasoning power, set your \`GEMINI_API_KEY\` in the \`backend/.env\` file.\n\nYou can prompt me to:\n1. **Analyze logs and health signals**: e.g., *"Are there any anomalies or unhealthy vendors?"*\n2. **Generate rules configuration from English**: e.g., *"Set Vendor A for 60% and Vendor B for 40% traffic."*\n3. **Recommend routing strategies**: e.g., *"What is the best routing strategy for PAN verification?"*`
  };
};

/**
 * Call Gemini API using Axios directly
 */
const callGeminiAPI = async (prompt, systemInstruction = '') => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not defined');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
  const response = await axios.post(url, {
    contents: [
      {
        parts: [
          {
            text: `${systemInstruction}\n\nUser Prompt: ${prompt}`
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json'
    }
  }, {
    headers: { 'Content-Type': 'application/json' }
  });

  try {
    const outputText = response.data.candidates[0].content.parts[0].text;
    return JSON.parse(outputText);
  } catch (error) {
    console.error('Failed to parse Gemini JSON output', error);
    // Return text response directly if JSON parsing fails
    return { text: response.data.candidates[0].content.parts[0].text };
  }
};

/**
 * Generate config from English
 */
export const generateConfigFromEnglish = async (prompt, capability = 'PAN_VERIFICATION') => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return await simulatedAIResponse(prompt, { capability });
  }

  const systemInstruction = `You are an expert systems engineer. Translate the user's plain English request for vendor routing configuration into a clean JSON structure.
  The JSON structure must match this example:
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
      }
    ]
  }
  Ensure strategy is one of: priority, weighted, latency, cost, failover, health.
  You MUST return ONLY a JSON object matching this schema. Avoid markdown blocks in your direct JSON response.`;

  try {
    const result = await callGeminiAPI(prompt, systemInstruction);
    return {
      success: true,
      mode: 'GEMINI_LIVE',
      text: `### AI Generated Config\n\nI have successfully interpreted your instructions using Gemini.\n\n\`\`\`json\n${JSON.stringify(result, null, 2)}\n\`\`\``,
      config: result
    };
  } catch (error) {
    console.error('Gemini API error, falling back to simulation', error.message);
    return await simulatedAIResponse(prompt, { capability });
  }
};

/**
 * Analyze performance metrics and recommend strategies
 */
export const analyzePerformanceAndRecommend = async (capability = 'PAN_VERIFICATION') => {
  const metrics = await getRecentVendorMetrics(capability);
  const vendors = await Vendor.find({ capability });
  const logs = await Log.find({ capability }, { limit: 20 });
  const activeConfig = await RoutingConfig.findOne({ capability });

  const stateData = {
    capability,
    activeStrategy: activeConfig ? activeConfig.strategy : 'priority',
    registeredVendors: vendors,
    liveMetricsTenMinutes: metrics,
    recentLogSample: logs.map(l => ({
      vendorUsed: l.vendorUsed,
      status: l.status,
      latencyMs: l.latencyMs,
      error: l.error,
      routingReason: l.routingReason
    }))
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return await simulatedAIResponse('analyze performance anomalies recommend', { capability });
  }

  const systemInstruction = `You are the Intelligent Router AI. Analyze the performance logs, live metrics, and sandbox environment of our routing system.
  Identify if any vendors are down, slow, rate-limited, or showing high error rates.
  Recommend:
  1. The best routing strategy (priority, weighted, latency, cost, failover, or health).
  2. Explain exactly why a change is needed.
  3. Suggest fallback rules or circuit breaker thresholds.
  
  Current System State:
  ${JSON.stringify(stateData, null, 2)}
  
  Provide a detailed response formatted in clean GitHub markdown. Identify key patterns. Include a JSON recommendations structure inside your response.`;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
    const response = await axios.post(url, {
      contents: [
        { parts: [{ text: `${systemInstruction}\n\nPlease analyze the current metrics and write your report.` }] }
      ]
    }, {
      headers: { 'Content-Type': 'application/json' }
    });

    return {
      success: true,
      mode: 'GEMINI_LIVE',
      text: response.data.candidates[0].content.parts[0].text
    };
  } catch (error) {
    console.error('Gemini API report error, falling back to simulation', error.message);
    return await simulatedAIResponse('analyze performance anomalies recommend', { capability });
  }
};

/**
 * Handle custom chat prompts in the panel
 */
export const chatWithAgent = async (prompt, capability = 'PAN_VERIFICATION') => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return await simulatedAIResponse(prompt, { capability });
  }

  const metrics = await getRecentVendorMetrics(capability);
  const vendors = await Vendor.find({ capability });

  const systemInstruction = `You are the AI Assistant for the Intelligent Vendor Routing Platform.
  You help users manage vendor configs, diagnose latency spikes or vendor failures, and configure strategies.
  Answer the user's queries professionally.
  Current vendor metrics: ${JSON.stringify(metrics)}
  Registered vendors: ${JSON.stringify(vendors)}
  
  Write a direct and helpful response using markdown.`;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
    const response = await axios.post(url, {
      contents: [
        { parts: [{ text: `${systemInstruction}\n\nUser Question: ${prompt}` }] }
      ]
    }, {
      headers: { 'Content-Type': 'application/json' }
    });

    return {
      success: true,
      mode: 'GEMINI_LIVE',
      text: response.data.candidates[0].content.parts[0].text
    };
  } catch (error) {
    console.error('Gemini API chat error, falling back to simulation', error.message);
    return await simulatedAIResponse(prompt, { capability });
  }
};
