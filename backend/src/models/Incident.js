const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema({
    id: String,
    timestamp: Number,
    status: String,
    user: String,
    severity: String,
    score: String,
    triggers: Array,
    recommended_actions: Array,
    involved_events: Array,
    alert_ids: Array,
    title: String,
    description: String,
    assignedTo: String,
    entities: Array,
    tactics: Array,
    nextBestAction: String,
    notes: Array,
    evidence: Array,
    priority: String,
    resolution_summary: String,
    closure_reason: String,
    closed_at: Number,
    closed_by: String,
    created_at: Number,
    updated_at: Number
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

module.exports = mongoose.model('Incident', incidentSchema);
