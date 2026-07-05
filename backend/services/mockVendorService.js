import Log from '../models/Log.js';

export const mockVendorCall = async (vendor, capability, payload, requirements = {}) => {
  const start = Date.now();

  // 1. Check Rate Limit
  const oneMinuteAgo = new Date(Date.now() - 60000);
  const recentCalls = await Log.find({
    vendorUsed: vendor.name,
    capability: capability,
    timestamp: { $gte: oneMinuteAgo }
  });

  if (recentCalls.length >= vendor.rateLimitPerMinute) {
    const errorMsg = `Rate limit exceeded for vendor ${vendor.name} (${vendor.rateLimitPerMinute} req/min limit)`;
    const latency = 10; // rate limit response is fast
    await new Promise(resolve => setTimeout(resolve, latency));
    return {
      status: 'FAILED',
      latencyMs: latency,
      cost: 0,
      error: 'RATE_LIMIT_EXCEEDED',
      message: errorMsg,
      response: null
    };
  }

  // 2. Simulate Outages and Down Status
  if (vendor.isDown) {
    const latency = Math.min(vendor.timeoutMs, 500); // Fail fast or time out
    await new Promise(resolve => setTimeout(resolve, latency));
    return {
      status: 'FAILED',
      latencyMs: latency,
      cost: 0,
      error: 'VENDOR_DOWN',
      message: `Vendor ${vendor.name} is simulated as DOWN/Unavailable.`,
      response: null
    };
  }

  // 3. Determine Latency Profile
  let simulatedLatency = vendor.simulatedLatency > 0 
    ? vendor.simulatedLatency 
    : (100 + Math.random() * 200); // default base profile 100-300ms

  // Add random jitter
  simulatedLatency = Math.round(simulatedLatency + (Math.random() * 40 - 20));
  if (simulatedLatency < 5) simulatedLatency = 5;

  // Simulate timeout trigger
  const effectiveTimeout = requirements.maxLatencyMs 
    ? Math.min(vendor.timeoutMs, requirements.maxLatencyMs) 
    : vendor.timeoutMs;

  const isTimeout = simulatedLatency >= effectiveTimeout;
  const actualSleepTime = isTimeout ? effectiveTimeout : simulatedLatency;
  await new Promise(resolve => setTimeout(resolve, actualSleepTime));

  if (isTimeout) {
    return {
      status: 'FAILED',
      latencyMs: effectiveTimeout,
      cost: vendor.costPerRequest,
      error: 'TIMEOUT',
      message: `Request to ${vendor.name} timed out after ${effectiveTimeout}ms (Simulated latency was ${simulatedLatency}ms)`,
      response: null
    };
  }

  // 4. Simulate Error Rate
  const errorRate = vendor.simulatedErrorRate > 0 
    ? vendor.simulatedErrorRate 
    : 5; // default 5% error rate

  const isError = Math.random() * 100 < errorRate;
  if (isError) {
    return {
      status: 'FAILED',
      latencyMs: simulatedLatency,
      cost: vendor.costPerRequest,
      error: 'VENDOR_ERROR',
      message: `Vendor ${vendor.name} returned a simulated internal server error (HTTP 500).`,
      response: null
    };
  }

  // 5. Check Feature requirements
  if (requirements.requiredFeatures && requirements.requiredFeatures.length > 0) {
    const missingFeatures = requirements.requiredFeatures.filter(
      f => !vendor.supportedFeatures.includes(f)
    );
    if (missingFeatures.length > 0) {
      return {
        status: 'FAILED',
        latencyMs: 15,
        cost: 0,
        error: 'FEATURE_NOT_SUPPORTED',
        message: `Vendor ${vendor.name} does not support requested feature(s): ${missingFeatures.join(', ')}`,
        response: null
      };
    }
  }

  // 6. Return Successful mock response payload based on capability
  let mockResponse = {};
  switch (capability) {
    case 'PAN_VERIFICATION':
      mockResponse = {
        panStatus: 'VALID',
        nameMatch: payload.name ? true : false,
        verificationId: `PAN_${Math.random().toString(36).substr(2, 9).toUpperCase()}`
      };
      break;
    case 'OCR_VERIFICATION':
      mockResponse = {
        textExtracted: `TAX INVOICE\nDate: 2026-07-05\nAmount: Rs. ${payload.amount || '4,500'}\nGSTIN: 27AAAAA1111A1Z1`,
        documentType: payload.docType || 'INVOICE',
        confidenceScore: 0.95 + Math.random() * 0.04
      };
      break;
    case 'SMS_OTP':
      mockResponse = {
        smsStatus: 'DELIVERED',
        deliveryTimeSec: 1 + Math.round(Math.random() * 3),
        provider: vendor.name,
        messageId: `SMS_${Math.random().toString(36).substr(2, 9).toUpperCase()}`
      };
      break;
    case 'DOCUMENT_VALIDATION':
      mockResponse = {
        valid: true,
        authenticityScore: 0.90 + Math.random() * 0.09,
        extractedFields: {
          expiryDate: '2032-12-31',
          documentNumber: payload.docNumber || 'DL-55201201923'
        }
      };
      break;
    default:
      mockResponse = {
        message: 'Mock response generated successfully',
        inputEcho: payload
      };
  }

  return {
    status: 'SUCCESS',
    latencyMs: simulatedLatency,
    cost: vendor.costPerRequest,
    error: null,
    message: `Request successfully routed and processed by ${vendor.name}`,
    response: mockResponse
  };
};
