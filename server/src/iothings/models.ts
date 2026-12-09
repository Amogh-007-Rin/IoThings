import mongoose, { Schema } from "mongoose";

export const TELEMETRY_STATUSES = ["NORMAL", "WARNING", "CRITICAL"] as const;
export type TelemetryStatus = (typeof TELEMETRY_STATUSES)[number];

const telemetrySchema = new Schema(
  {
    homeId: { type: String, required: true, index: true, trim: true },
    deviceId: { type: String, required: true, index: true, trim: true },
    deviceType: { type: String, required: true, trim: true },
    room: { type: String, required: true, trim: true },
    timestamp: { type: Date, required: true, default: Date.now, index: true },
    event: { type: String, required: true, trim: true },
    status: { type: String, enum: TELEMETRY_STATUSES, required: true, default: "NORMAL" },
    telemetry: { type: Schema.Types.Mixed, required: true },
    ingestedAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false, collection: "sensor_telemetry" },
);

telemetrySchema.index({ homeId: 1, timestamp: -1 }, { name: "idx_home_timeline" });
telemetrySchema.index({ homeId: 1, deviceType: 1, timestamp: -1 }, { name: "idx_home_devicetype_timeline" });
telemetrySchema.index({ homeId: 1, status: 1, timestamp: -1 }, { name: "idx_home_critical_status" });
telemetrySchema.index({ timestamp: 1 }, { expireAfterSeconds: 7_776_000, name: "idx_gdpr_90d_ttl" });

const alertSchema = new Schema(
  {
    homeId: { type: String, required: true, index: true },
    deviceId: { type: String, required: true },
    severity: { type: String, enum: ["INFO", "WARNING", "HIGH", "URGENT"], required: true, default: "HIGH" },
    message: { type: String, required: true },
    acknowledged: { type: Boolean, required: true, default: false },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false, collection: "system_alerts" },
);

alertSchema.index({ homeId: 1, createdAt: -1 }, { name: "idx_home_alerts" });

export const Telemetry = mongoose.models.Telemetry ?? mongoose.model("Telemetry", telemetrySchema);
export const SystemAlert = mongoose.models.SystemAlert ?? mongoose.model("SystemAlert", alertSchema);
