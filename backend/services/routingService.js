import Vendor from '../models/Vendor.js';
import RoutingConfig from '../models/RoutingConfig.js';
import Log from '../models/Log.js';
import { mockVendorCall } from './mockVendorService.js';

/**
 * Calculates metrics for active vendors in the last 10 minutes
 */
export const getRecentVendorMetrics = async (capability) => {
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const logs = await Log.find({
    capability,
    timestamp: { $gte: tenMinutesAgo }
  });

  const stats = {};
  logs.forEach(log => {
    if (!stats[log.vendorUsed]) {
      stats[log.vendorUsed] = {
        total: 0,
        success: 0,
        latencies: [],
        cost: 0
      };
    }
    stats[log.vendorUsed].total += 1;
    if (log.status === 'SUCCESS') stats[log.vendorUsed].success += 1;
    stats[log.vendorUsed].latencies.push(log.latencyMs);
    stats[log.vendorUsed].cost += log.cost;
  });

  const metrics = {};
  for (const name in stats) {
    const s = stats[name];
    const avgLatency = s.latencies.length > 0 
      ? Math.round(s.latencies.reduce((a, b) => a + b, 0) / s.latencies.length) 
      : 0;
    metrics[name] = {
      successRate: s.total > 0 ? Math.round((s.success / s.total) * 100) : 100,
      avgLatency,
      totalRequests: s.total,
      errorRate: s.total > 0 ? Math.round(((s.total - s.success) / s.total) * 100) : 0
    };
  }
  return metrics;
};

/**
 * Main Request Router Engine
 */
export const routeRequest = async (capability, payload, requirements = {}) => {
  // 1. Fetch active vendors for this capability
  const activeVendors = await Vendor.find({ capability, isActive: true });
  if (activeVendors.length === 0) {
    return {
      status: 'FAILED',
      vendorUsed: 'NONE',
      routingReason: `No active vendors registered for capability: ${capability}`,
      latencyMs: 0,
      cost: 0,
      response: null,
      error: 'NO_VENDORS_AVAILABLE'
    };
  }

  // 2. Filter vendors based on required features
  let candidates = [...activeVendors];
  if (requirements.requiredFeatures && requirements.requiredFeatures.length > 0) {
    candidates = candidates.filter(v => 
      requirements.requiredFeatures.every(f => v.supportedFeatures.includes(f))
    );

    if (candidates.length === 0) {
      return {
        status: 'FAILED',
        vendorUsed: 'NONE',
        routingReason: `No vendors for ${capability} support the required features: ${requirements.requiredFeatures.join(', ')}`,
        latencyMs: 0,
        cost: 0,
        response: null,
        error: 'NO_COMPATIBLE_VENDORS'
      };
    }
  }

  // 3. Fetch routing config for this capability
  const config = await RoutingConfig.findOne({ capability, isActive: true });
  const strategy = config ? config.strategy : 'priority'; // default is priority

  // 4. Retrieve live performance signals/metrics (last 10 mins) to assist decisions
  const liveMetrics = await getRecentVendorMetrics(capability);

  // 5. Order candidate vendors based on routing strategy
  let orderedCandidates = [];
  let strategyExplanation = `Strategy: ${strategy.toUpperCase()}. `;

  switch (strategy) {
    case 'priority': {
      orderedCandidates = candidates.sort((a, b) => a.priority - b.priority);
      strategyExplanation += 'Candidates ordered by priority.';
      break;
    }

    case 'weighted': {
      // Create a weighted list
      const totalWeight = candidates.reduce((sum, v) => sum + (v.weight || 0), 0);
      if (totalWeight <= 0) {
        // Fallback to priority if weights are invalid
        orderedCandidates = candidates.sort((a, b) => a.priority - b.priority);
        strategyExplanation += 'Weights total 0, falling back to priority.';
      } else {
        // Weighted selection for primary choice
        let randomVal = Math.random() * totalWeight;
        let selectedIdx = 0;
        let cumulative = 0;
        for (let i = 0; i < candidates.length; i++) {
          cumulative += candidates[i].weight || 0;
          if (randomVal <= cumulative) {
            selectedIdx = i;
            break;
          }
        }
        const primary = candidates[selectedIdx];
        const remaining = candidates.filter((_, i) => i !== selectedIdx)
                                    .sort((a, b) => (b.weight || 0) - (a.weight || 0)); // Failover ordered by weight
        orderedCandidates = [primary, ...remaining];
        strategyExplanation += `Primary choice ${primary.name} selected randomly based on weights (Total weight: ${totalWeight}). Failover order based on weight hierarchy.`;
      }
      break;
    }

    case 'latency': {
      // Sort by live average latency (last 10 min).
      // If no logs, assume baseline latency: 150ms.
      orderedCandidates = candidates.sort((a, b) => {
        const aLatency = liveMetrics[a.name] ? liveMetrics[a.name].avgLatency : 150;
        const bLatency = liveMetrics[b.name] ? liveMetrics[b.name].avgLatency : 150;
        return aLatency - bLatency;
      });
      strategyExplanation += 'Candidates ordered by live average latency (fastest first).';
      break;
    }

    case 'cost': {
      // Sort by costPerRequest ascending
      orderedCandidates = candidates.sort((a, b) => a.costPerRequest - b.costPerRequest);
      strategyExplanation += 'Candidates ordered by cost per request (cheapest first).';
      break;
    }

    case 'health': {
      // Sort by success rate descending.
      // If success rate is same, order by cost.
      orderedCandidates = candidates.sort((a, b) => {
        const aSuccess = liveMetrics[a.name] ? liveMetrics[a.name].successRate : 100;
        const bSuccess = liveMetrics[b.name] ? liveMetrics[b.name].successRate : 100;
        if (aSuccess !== bSuccess) {
          return bSuccess - aSuccess; // Higher success rate first
        }
        return a.costPerRequest - b.costPerRequest; // Cheaper first
      });
      strategyExplanation += 'Candidates ordered by live success rates (healthiest first).';
      break;
    }

    case 'failover': {
      // Sort by priority.
      orderedCandidates = candidates.sort((a, b) => a.priority - b.priority);
      strategyExplanation += 'Candidates ordered by failover configuration.';
      break;
    }

    default:
      orderedCandidates = candidates.sort((a, b) => a.priority - b.priority);
      strategyExplanation += 'Fallback default to priority.';
  }

  // 6. Integrate Client Requirements overrides
  if (requirements.preferLowCost) {
    // If client prefers low cost, sort the top choices dynamically by cost if they are close
    orderedCandidates = orderedCandidates.sort((a, b) => {
      // Only favor cost if the cost difference is significant or if it's explicitly preferred
      return a.costPerRequest - b.costPerRequest;
    });
    strategyExplanation += ' (Dynamically optimized for client cost preference)';
  }

  // Filter or bypass vendors violating max latency threshold dynamically
  if (requirements.maxLatencyMs) {
    const conformingCandidates = orderedCandidates.filter(v => {
      const avgLat = liveMetrics[v.name] ? liveMetrics[v.name].avgLatency : 150;
      return avgLat <= requirements.maxLatencyMs;
    });
    if (conformingCandidates.length > 0) {
      // If we have vendors matching the threshold, prioritize them
      const nonConforming = orderedCandidates.filter(v => !conformingCandidates.includes(v));
      orderedCandidates = [...conformingCandidates, ...nonConforming];
      strategyExplanation += ` (Prioritized vendors matching max latency threshold of ${requirements.maxLatencyMs}ms)`;
    }
  }

  // 7. Execute routing loop with automatic fallback/failover cascading
  let attempts = [];
  let successfulCall = null;
  let routingReason = strategyExplanation;

  for (let i = 0; i < orderedCandidates.length; i++) {
    const currentVendor = orderedCandidates[i];
    
    // Check if vendor has been circuit-broken due to high error rates (e.g. > 50% in last 10 mins with at least 4 requests)
    const metrics = liveMetrics[currentVendor.name];
    const isCircuitBroken = metrics && metrics.totalRequests >= 4 && metrics.successRate < 50;

    if (isCircuitBroken && i < orderedCandidates.length - 1) {
      const skipReason = `Skipped ${currentVendor.name} due to active circuit-breaker (success rate: ${metrics.successRate}%).`;
      routingReason += ` [Skip: ${currentVendor.name}]`;
      attempts.push({
        vendor: currentVendor.name,
        status: 'SKIPPED',
        reason: skipReason
      });
      continue; // Skip to next vendor
    }

    // Invoke simulated vendor call
    const result = await mockVendorCall(currentVendor, capability, payload, requirements);
    attempts.push({
      vendor: currentVendor.name,
      status: result.status,
      latencyMs: result.latencyMs,
      cost: result.cost,
      error: result.error,
      message: result.message
    });

    if (result.status === 'SUCCESS') {
      successfulCall = {
        vendorUsed: currentVendor.name,
        latencyMs: result.latencyMs,
        cost: result.cost,
        response: result.response
      };
      break;
    } else {
      routingReason += ` [Failed ${currentVendor.name}: ${result.error || 'ERROR'}]`;
    }
  }

  // 8. Log request transaction
  const finalStatus = successfulCall ? 'SUCCESS' : 'FAILED';
  const vendorUsed = successfulCall ? successfulCall.vendorUsed : orderedCandidates[0].name;
  const latencyMs = successfulCall ? successfulCall.latencyMs : attempts.reduce((sum, a) => sum + (a.latencyMs || 0), 0);
  const cost = attempts.reduce((sum, a) => sum + (a.cost || 0), 0);

  if (successfulCall) {
    if (attempts.length === 1) {
      routingReason = `${routingReason.trim()} ${vendorUsed} processed request successfully in ${latencyMs}ms.`;
    } else {
      routingReason = `${routingReason.trim()} Cascade triggered. ${vendorUsed} selected as fallback and processed successfully.`;
    }
  } else {
    routingReason = `${routingReason.trim()} All candidate vendors failed. Failures: ${attempts.map(a => `${a.vendor} (${a.error})`).join(', ')}`;
  }

  const logData = {
    capability,
    requestPayload: payload,
    vendorUsed,
    status: finalStatus,
    latencyMs,
    cost,
    routingReason,
    response: successfulCall ? successfulCall.response : null,
    error: successfulCall ? null : (attempts[attempts.length - 1].error || 'ROUTING_FAILED')
  };

  // Save asynchronously to database
  await Log.create(logData);

  return {
    status: finalStatus,
    vendorUsed,
    routingReason,
    latencyMs,
    cost,
    response: logData.response,
    error: logData.error,
    attempts // Return raw attempts trace for debugging UI
  };
};
