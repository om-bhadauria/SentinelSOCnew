const correlator = require('../src/services/rulesEngine');

describe('Correlator Engine', () => {
    
    beforeEach(() => {
        // Reset state before tests
        correlator.incidents = [];
        correlator.eventWindow.clear();
        correlator.correlatorAlerts = [];
        correlator.recentAlerts.clear();
    });

    it('should trigger HIGH severity on high risk device', async () => {
        await correlator.evaluate({
            type: 'HIGH_RISK_DEVICE',
            payload: { userId: 'alice' }
        });

        const alerts = await correlator.getAlerts();
        expect(alerts.length).toBe(1);
        // rule_high_risk_device has weight 0.8 >= 0.7 -> 'critical'
        expect(alerts[0].severity).toBe('critical');
        expect(alerts[0].rule_id).toBe('rule_high_risk_device');
        expect(alerts[0].rule_weight).toBe(0.8);
        expect(alerts[0].target_user).toBe('alice');
        expect(alerts[0].matched_events).toBeDefined();
    });

    it('should combine multiple rules into composite incident (LOW/MEDIUM)', async () => {
        // Send a phish click (part of rule_phish_newdevice)
        await correlator.evaluate({
            type: 'USER_ACTIVITY',
            payload: { userId: 'bob', eventType: 'phish_click' }
        });
        
        let alerts = await correlator.getAlerts();
        expect(alerts.length).toBe(0); // Because new_device hasn't happened yet

        // Trigger new_device
        await correlator.evaluate({
            type: 'USER_ACTIVITY',
            payload: { userId: 'bob', eventType: 'new_device' }
        });

        alerts = await correlator.getAlerts();
        expect(alerts.length).toBe(1);
        
        // phish_click + new_device is weight 0.6 >= 0.5 -> 'high' severity for alert
        expect(alerts[0].severity).toBe('high');
        expect(alerts[0].rule_id).toBe('rule_phish_newdevice');
    });

    it('should track logic per user separately', async () => {
        await correlator.evaluate({
            type: 'USER_ACTIVITY',
            payload: { userId: 'charlie', eventType: 'phish_click' }
        });
        
        await correlator.evaluate({
            type: 'USER_ACTIVITY',
            payload: { userId: 'dave', eventType: 'new_device' }
        });
        
        // Neither charlie nor dave completed the required 2 conditions
        const alerts = await correlator.getAlerts();
        expect(alerts.length).toBe(0);
    });

    it('should boost score with optional ML Enrichment if risk_score is high', async () => {
        await correlator.evaluate({
            type: 'USER_ACTIVITY',
            payload: { userId: 'ml_test', eventType: 'phish_click', risk_score: 0.9 }
        });
        
        await correlator.evaluate({
            type: 'USER_ACTIVITY',
            payload: { userId: 'ml_test', eventType: 'new_device' }
        });
        
        // ML enrichment creates an incident, not an alert
        const incidents = correlator.incidents;
        expect(incidents.length).toBe(1);
        
        const incident = incidents[0];
        // The ML enrichment adds 0.27 to score (0.9 * 0.3)
        // rule_phish_newdevice weight 0.6 + 0.27 = 0.87 -> HIGH severity
        expect(Number(incident.score)).toBeGreaterThan(0.8);
        expect(incident.triggers.some(t => t.rule === 'ml_enrichment')).toBe(true);
        expect(incident.severity).toBe('HIGH');
    });
    
    it('should drop events outside of the sliding window', async () => {
        // Fake the timestamp
        jest.spyOn(Date, 'now').mockImplementation(() => 10000);
        
        await correlator.evaluate({
            type: 'USER_ACTIVITY',
            payload: { userId: 'eve', eventType: 'phish_click' }
        });
        
        // Fast forward 2 hours
        jest.spyOn(Date, 'now').mockImplementation(() => 10000 + (2 * 60 * 60 * 1000));
        
        // Send second part
        await correlator.evaluate({
            type: 'USER_ACTIVITY',
            payload: { userId: 'eve', eventType: 'new_device' }
        });
        
        const alerts = await correlator.getAlerts();
        expect(alerts.length).toBe(0); // The first event should have been pruned out
        
        // Restore standard time
        jest.restoreAllMocks();
    });
});
