import useStore from '../store/useStore.js';
import { apiFetch } from './apiClient.js';

class SimulationEngine {
  constructor() {
    this.isSimulating = false;
    this.isDemoRunning = false;
  }

  async simulateAttack(options = {}) {
    if (this.isSimulating) return;
    this.isSimulating = true;
    useStore.getState().setSimulationActive(true);

    try {
      const response = await apiFetch('/simulate-attack', {
        method: 'POST',
        body: JSON.stringify({
          targetUser: options.targetUser || 'simulated_analyst',
          sourceIp: options.sourceIp || '198.51.100.44',
          deviceId: options.deviceId || 'fp_SIM_HOST_99',
        }),
      });

      useStore.getState().addNotification({
        type: 'warning',
        message: 'Simulated cyber attack dispatched. Alerts & telemetry propagating via WebSocket.'
      });

      return response;
    } catch (err) {
      const isCooldown = err.status === 429;
      useStore.getState().addNotification({
        type: isCooldown ? 'warning' : 'danger',
        message: isCooldown
          ? `Simulation cooldown active. Please wait ${err.retryAfter || 3}s.`
          : `Simulation failed: ${err.message}`
      });
      throw err;
    } finally {
      setTimeout(() => {
        this.isSimulating = false;
        useStore.getState().setSimulationActive(false);
      }, 3000);
    }
  }

  async runScriptedDemo() {
    if (this.isDemoRunning) return;
    this.isDemoRunning = true;
    useStore.getState().setSimulationActive(true);

    useStore.getState().addNotification({
      type: 'info',
      message: 'Running scripted attack demo (Phishing -> Stolen Session -> Lateral Anomaly)...'
    });

    try {
      const response = await apiFetch('/demo/run-scripted', {
        method: 'POST',
      });

      useStore.getState().addNotification({
        type: 'danger',
        message: 'Scripted demo completed: Correlated threat incident & alerts recorded in SOC!'
      });

      return response;
    } catch (err) {
      useStore.getState().addNotification({
        type: 'danger',
        message: `Scripted demo failed: ${err.message}`
      });
      throw err;
    } finally {
      this.isDemoRunning = false;
      useStore.getState().setSimulationActive(false);
    }
  }

  async stop() {
    try {
      await apiFetch('/demo/stop', { method: 'POST' });
    } catch {
      // ignore
    } finally {
      this.isSimulating = false;
      this.isDemoRunning = false;
      useStore.getState().setSimulationActive(false);
    }
  }

  toggle() {
    if (this.isSimulating || this.isDemoRunning) {
      return this.stop();
    }
    return this.simulateAttack();
  }

  simulateAttackSequence() {
    return this.runScriptedDemo();
  }
}

export const simulator = new SimulationEngine();
