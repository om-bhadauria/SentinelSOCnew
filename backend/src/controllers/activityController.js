/**
 * activityController.js - Activity logging, Attack simulation, and Scripted Demo
 */
const path = require('path');
const fs = require('fs');
const queueService = require('../services/queueService');
const correlator = require('../lib/correlator');
const logger = require('../utils/logger');
const { logAudit } = require('../utils/auditLogger');
const scanService = require('../services/scanService');
const deviceService = require('../services/deviceService');

let lastSimulationTime = 0;
const SIMULATION_COOLDOWN_MS = 3000; // 3-second cooldown to prevent spamming

// Scripted demo execution state
let demoState = {
    running: false,
    startedAt: null,
    completedAt: null,
    currentStep: 0,
    totalSteps: 5,
    status: 'IDLE', // 'IDLE' | 'RUNNING' | 'COMPLETED' | 'CANCELLED' | 'ERROR'
    error: null,
    cancelRequested: false,
    steps: []
};

exports.simulateAttack = async (req, res, next) => {
    try {
        const now = Date.now();
        if (now - lastSimulationTime < SIMULATION_COOLDOWN_MS) {
            const retryAfterSec = Math.ceil((SIMULATION_COOLDOWN_MS - (now - lastSimulationTime)) / 1000);
            return res.status(429).json({
                success: false,
                error: `Simulation cooldown active. Please wait ${retryAfterSec}s.`,
                retryAfter: retryAfterSec
            });
        }
        lastSimulationTime = now;

        const targetUser = req.body?.targetUser || 'simulated_analyst';
        const targetIp = req.body?.sourceIp || '198.51.100.44';
        const targetDevice = req.body?.deviceId || 'fp_SIM_HOST_99';

        // 1. Maintain backward compatibility with existing correlator in-memory tests
        const correlatorResult = correlator.simulateAttackChain();

        // 2. Publish realistic synthetic attack telemetry to queueService -> rulesEngine -> PostgreSQL/MongoDB
        const events = [
            {
                userId: targetUser,
                eventType: 'phish_click',
                metadata: {
                    ip: targetIp,
                    device_id: targetDevice,
                    context: 'email_sandbox_simulation',
                    url: 'http://malicious-test-sandbox.local/login',
                    source: 'demonstrative_attack_simulation'
                }
            },
            {
                userId: targetUser,
                eventType: 'new_device',
                metadata: {
                    ip: targetIp,
                    device_id: targetDevice,
                    location: 'Suspicious Geo-Location (Simulated)',
                    source: 'demonstrative_attack_simulation'
                }
            },
            {
                userId: targetUser,
                eventType: 'behavior_anomaly',
                metadata: {
                    ip: targetIp,
                    device_id: targetDevice,
                    score: 0.9,
                    reason: 'Unusual volumetric data operation pattern',
                    source: 'demonstrative_attack_simulation'
                }
            }
        ];

        for (const ev of events) {
            await queueService.publish('USER_ACTIVITY', ev);
        }

        // 3. Audit log
        try {
            await logAudit(
                req.user?.userId || 'unknown-user',
                'SIMULATE_CYBER_ATTACK',
                { targetUser, eventsDispatched: events.length, ip: targetIp }
            );
        } catch (auditErr) {
            logger.warn('Failed to record simulation audit log:', auditErr.message);
        }

        res.status(200).json({
            success: true,
            message: 'Attack chain simulated successfully.',
            data: {
                scenario: 'demonstrative_attack_chain',
                targetUser,
                eventsDispatched: events.length,
                correlatorResult
            }
        });
    } catch (err) {
        next(err);
    }
};

exports.runScriptedDemo = async (req, res, next) => {
    try {
        if (demoState.running) {
            return res.status(409).json({
                success: false,
                error: 'A scripted demo scenario is already in progress.',
                data: demoState
            });
        }

        // Load scenario definition
        let scenarioData = null;
        const scenarioPath = path.join(__dirname, '../../../seed/demo_scenario.json');
        try {
            if (fs.existsSync(scenarioPath)) {
                scenarioData = JSON.parse(fs.readFileSync(scenarioPath, 'utf-8'));
            }
        } catch (fileErr) {
            logger.warn('Could not read demo_scenario.json, using built-in sequence:', fileErr.message);
        }

        if (!scenarioData) {
            scenarioData = {
                scenario: 'Advanced Correlated Attack (Phishing -> Stolen Session -> Lateral Anomaly)',
                actors: {
                    targetUser: 'jdoe_finance',
                    attackerIp: '192.168.1.55',
                    attackerDevice: 'dev-hacker-99x'
                },
                sequence: [
                    { step: 1, name: 'Target clicks suspected phishing link via email', eventType: 'scan_url', delay_ms: 1000 },
                    { step: 2, name: 'System explicitly records malicious click correlation activity', eventType: 'phish_click', delay_ms: 1500 },
                    { step: 3, name: 'Attacker registers new unseen device signature', eventType: 'device_register', delay_ms: 1000 },
                    { step: 4, name: 'Attacker leverages stolen session/creds to spoof login', eventType: 'new_device', delay_ms: 1500 },
                    { step: 5, name: 'Attacker exhibits abnormal workflow (Biometric/Network Anomaly)', eventType: 'behavior_anomaly', delay_ms: 500 }
                ]
            };
        }

        let socketIo = null;
        try { socketIo = require('../services/rulesEngine').io; } catch (e) { /* test or standalone mode */ }

        demoState = {
            running: true,
            startedAt: new Date().toISOString(),
            completedAt: null,
            currentStep: 0,
            totalSteps: scenarioData.sequence.length,
            status: 'RUNNING',
            error: null,
            cancelRequested: false,
            steps: []
        };

        const targetUser = scenarioData.actors?.targetUser || 'jdoe_finance';
        const attackerIp = scenarioData.actors?.attackerIp || '192.168.1.55';
        const attackerDevice = scenarioData.actors?.attackerDevice || 'dev-hacker-99x';

        // Execute steps sequentially
        const executedSteps = [];
        for (const item of scenarioData.sequence) {
            if (demoState.cancelRequested) {
                demoState.status = 'CANCELLED';
                demoState.running = false;
                demoState.completedAt = new Date().toISOString();
                if (socketIo) socketIo.emit('demo:progress', { ...demoState });
                return res.status(200).json({
                    success: true,
                    message: 'Scripted demo cancelled by user.',
                    data: demoState
                });
            }

            demoState.currentStep = item.step;
            const stepResult = { step: item.step, name: item.name, status: 'running', timestamp: new Date().toISOString() };
            if (socketIo) {
                socketIo.emit('demo:progress', {
                    step: item.step,
                    totalSteps: demoState.totalSteps,
                    name: item.name,
                    status: 'running'
                });
            }

            try {
                if (item.step === 1) {
                    // Step 1: Scan URL
                    if (scanService && typeof scanService.createScanJob === 'function') {
                        await scanService.createScanJob('http://evil.com/phish', req.user?.userId || targetUser);
                    }
                } else if (item.step === 3) {
                    // Step 3: Register device
                    if (deviceService && typeof deviceService.registerDevice === 'function') {
                        await deviceService.registerDevice({
                            device_id: attackerDevice,
                            device_name: 'Attacker-Workstation (Demo)',
                            device_type: 'workstation',
                            ip_address: attackerIp,
                            mac_address: '00:1A:2B:3C:4D:5E',
                            os: 'Windows 10 Pro',
                            user_id: targetUser,
                            status: 'active'
                        });
                    }
                } else {
                    // Activity events (Step 2, 4, 5)
                    const eventType = item.payload?.eventType || (item.step === 2 ? 'phish_click' : item.step === 4 ? 'new_device' : 'behavior_anomaly');
                    await queueService.publish('USER_ACTIVITY', {
                        userId: targetUser,
                        eventType,
                        metadata: {
                            ...(item.payload?.metadata || {}),
                            ip: attackerIp,
                            deviceId: attackerDevice,
                            source: 'scripted_demo_runner'
                        }
                    });
                }

                stepResult.status = 'completed';
            } catch (stepErr) {
                logger.warn(`Demo step ${item.step} execution warning:`, stepErr.message);
                stepResult.status = 'completed_with_warning';
                stepResult.warning = stepErr.message;
            }

            executedSteps.push(stepResult);
            demoState.steps = executedSteps;

            if (socketIo) {
                socketIo.emit('demo:progress', {
                    step: item.step,
                    totalSteps: demoState.totalSteps,
                    name: item.name,
                    status: 'step_completed'
                });
            }

            // Small delay between steps
            const delay = Math.min(item.delay_ms || 300, 800);
            await new Promise(r => setTimeout(r, delay));
        }

        demoState.status = 'COMPLETED';
        demoState.running = false;
        demoState.completedAt = new Date().toISOString();

        if (socketIo) {
            socketIo.emit('demo:progress', {
                step: demoState.totalSteps,
                totalSteps: demoState.totalSteps,
                name: 'All demo steps completed',
                status: 'completed'
            });
        }

        try {
            await logAudit(
                req.user?.userId || 'unknown-user',
                'RUN_SCRIPTED_DEMO',
                { scenario: scenarioData.scenario, stepsCount: executedSteps.length }
            );
        } catch (auditErr) {
            logger.warn('Failed to record demo audit log:', auditErr.message);
        }

        res.status(200).json({
            success: true,
            message: 'Scripted demo executed successfully.',
            data: {
                scenario: scenarioData.scenario,
                stepsExecuted: executedSteps.length,
                details: executedSteps
            }
        });
    } catch (err) {
        demoState.running = false;
        demoState.status = 'ERROR';
        demoState.error = err.message;
        next(err);
    }
};

exports.getDemoStatus = (req, res) => {
    res.status(200).json({
        success: true,
        data: demoState
    });
};

exports.stopDemo = (req, res) => {
    if (demoState.running) {
        demoState.cancelRequested = true;
    }
    res.status(200).json({
        success: true,
        message: 'Demo stop requested.',
        data: demoState
    });
};

exports.logActivity = async (req, res, next) => {
    try {
        // Validate required fields
        const { userId, eventType, metadata } = req.body;
        if (!userId || !eventType) {
            return res.status(400).json({ 
                success: false, 
                error: 'userId and eventType are required' 
            });
        }

        const event = {
            type: 'USER_ACTIVITY',
            payload: {
                userId,
                eventType,
                metadata: metadata || {},
                source: req.body.source || 'api',
            },
            timestamp: Date.now(),
        };

        // Publish to queue for processing by rules engine
        await queueService.publish('USER_ACTIVITY', event.payload);

        res.status(201).json({ 
            success: true, 
            message: 'Event queued for processing',
            data: { eventId: event.payload.userId + '-' + Date.now() }
        });
    } catch (err) {
        next(err);
    }
};

exports.getUserRisks = (req, res) => {
    res.status(200).json({
        success: true,
        data: { userId: req.params.id, riskScore: 45, reason: 'N/A' }
    });
};
