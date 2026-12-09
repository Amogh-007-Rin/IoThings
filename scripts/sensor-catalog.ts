export type DeviceType =
    | "SMOKE_DETECTOR"
    | "THERMOSTAT"
    | "SMART_LOCK"
    | "LIGHT_SWITCH"
    | "BLIND_SHUTTER"
    | "AIR_QUALITY"
    | "WATER_LEAK"
    | "MOTION_SENSOR"
    | "ENERGY_METER"
    | "CONTACT_SENSOR"
    | "WEATHER_STATION";

export type SensorReading = {
    event: string;
    status: "NORMAL" | "WARNING" | "CRITICAL";
    telemetry: Record<string, unknown>;
};

export type SensorDefinition = {
    deviceId: string;
    deviceType: DeviceType;
    room: string;
    generateReading: () => SensorReading;
};

// Random Selection Of Sensor Status
const normalOrWarning = (warningChance: number) =>
    Math.random() < warningChance ? ("WARNING" as const) : ("NORMAL" as const);

// Create's An Array Of Random Sensor Readings For Possible Device Types
export const sensorDefinitions: SensorDefinition[] = [
    {
        deviceId: "dev_smoke_kitchen_01",
        deviceType: "SMOKE_DETECTOR",
        room: "Kitchen",
        generateReading: () => {
            const critical = Math.random() < 0.08;
            return {
                event: critical ? "ALARM_TRIGGERED" : "PERIODIC_CHECK",
                status: critical ? "CRITICAL" : "NORMAL",
                telemetry: {
                    smokePpm: Number(
                        (critical
                            ? 180 + Math.random() * 120
                            : 5 + Math.random() * 15
                        ).toFixed(1),
                    ),
                    temperatureCelsius: critical ? 49.5 : 22.1,
                    batteryPercent: 94,
                },
            };
        },
    },
    {
        deviceId: "dev_thermostat_lounge_01",
        deviceType: "THERMOSTAT",
        room: "Living Room",
        generateReading: () => {
            const temperatureCelsius = Number(
                (18.5 + Math.random() * 5).toFixed(1),
            );
            return {
                event: "CLIMATE_READING",
                status: "NORMAL",
                telemetry: {
                    temperatureCelsius,
                    humidityPercent: Math.floor(42 + Math.random() * 15),
                    targetSetpoint: 21,
                    heatingActive: temperatureCelsius < 21,
                },
            };
        },
    },
    {
        deviceId: "dev_lock_frontdoor_01",
        deviceType: "SMART_LOCK",
        room: "Hallway",
        generateReading: () => {
            const locked = Math.random() > 0.3;
            return {
                event: locked ? "DOOR_LOCKED" : "DOOR_UNLOCKED",
                status: locked ? "NORMAL" : "WARNING",
                telemetry: {
                    lockState: locked ? "LOCKED" : "UNLOCKED",
                    method: "KEYPAD_PIN",
                    tamperDetected: false,
                },
            };
        },
    },
    {
        deviceId: "dev_lights_bedroom_01",
        deviceType: "LIGHT_SWITCH",
        room: "Master Bedroom",
        generateReading: () => {
            const on = Math.random() > 0.5;
            return {
                event: "SWITCH_TOGGLED",
                status: "NORMAL",
                telemetry: {
                    powerState: on ? "ON" : "OFF",
                    brightnessPercent: on
                        ? Math.floor(40 + Math.random() * 60)
                        : 0,
                    powerWatts: on ? 11.4 : 0.2,
                },
            };
        },
    },
    {
        deviceId: "dev_blinds_office_01",
        deviceType: "BLIND_SHUTTER",
        room: "Office",
        generateReading: () => ({
            event: "BLIND_POSITION_CHANGED",
            status: "NORMAL",
            telemetry: {
                positionPercent: Math.floor(Math.random() * 101),
                motorActive: false,
            },
        }),
    },
    {
        deviceId: "dev_air_quality_lounge_01",
        deviceType: "AIR_QUALITY",
        room: "Living Room",
        generateReading: () => {
            const vocPpb = Number((80 + Math.random() * 420).toFixed(1));
            const critical = vocPpb > 450;
            return {
                event: critical ? "VOC_SPIKE" : "AIR_QUALITY_READING",
                status: critical
                    ? "CRITICAL"
                    : vocPpb > 350
                      ? "WARNING"
                      : "NORMAL",
                telemetry: {
                    co2Ppm: Math.floor(420 + Math.random() * 700),
                    vocPpb,
                    pm25UgM3: Number((4 + Math.random() * 28).toFixed(1)),
                    temperatureCelsius: Number(
                        (19 + Math.random() * 5).toFixed(1),
                    ),
                },
            };
        },
    },
    {
        deviceId: "dev_leak_utility_01",
        deviceType: "WATER_LEAK",
        room: "Utility Room",
        generateReading: () => {
            const detected = Math.random() < 0.05;
            return {
                event: detected ? "LEAK_DETECTED" : "WATER_CHECK",
                status: detected ? "CRITICAL" : "NORMAL",
                telemetry: {
                    leakDetected: detected,
                    moisturePercent: detected
                        ? Number((70 + Math.random() * 25).toFixed(1))
                        : Number((8 + Math.random() * 15).toFixed(1)),
                    valveState: detected ? "CLOSED" : "OPEN",
                },
            };
        },
    },
    {
        deviceId: "dev_motion_hallway_01",
        deviceType: "MOTION_SENSOR",
        room: "Hallway",
        generateReading: () => {
            const detected = Math.random() > 0.55;
            return {
                event: detected ? "MOTION_DETECTED" : "MOTION_CLEARED",
                status: normalOrWarning(0.02),
                telemetry: {
                    motionDetected: detected,
                    confidencePercent: Math.floor(80 + Math.random() * 20),
                    lux: Math.floor(Math.random() * 400),
                },
            };
        },
    },
    {
        deviceId: "dev_energy_meter_01",
        deviceType: "ENERGY_METER",
        room: "Utility Room",
        generateReading: () => ({
            event: "ENERGY_READING",
            status: "NORMAL",
            telemetry: {
                powerWatts: Number((180 + Math.random() * 1600).toFixed(1)),
                voltage: Number((228 + Math.random() * 8).toFixed(1)),
                currentAmps: Number((1 + Math.random() * 7).toFixed(2)),
                energyKwh: Number((Math.random() * 0.8).toFixed(3)),
            },
        }),
    },
    {
        deviceId: "dev_contact_backdoor_01",
        deviceType: "CONTACT_SENSOR",
        room: "Garden",
        generateReading: () => {
            const open = Math.random() > 0.72;
            return {
                event: open ? "DOOR_OPENED" : "DOOR_CLOSED",
                status: open ? "WARNING" : "NORMAL",
                telemetry: {
                    contactState: open ? "OPEN" : "CLOSED",
                    tamperDetected: false,
                    batteryPercent: 87,
                },
            };
        },
    },
    {
        deviceId: "dev_weather_garden_01",
        deviceType: "WEATHER_STATION",
        room: "Garden",
        generateReading: () => ({
            event: "WEATHER_READING",
            status: "NORMAL",
            telemetry: {
                temperatureCelsius: Number(
                    (10 + Math.random() * 18).toFixed(1),
                ),
                humidityPercent: Math.floor(35 + Math.random() * 50),
                windSpeedKph: Number((Math.random() * 25).toFixed(1)),
                rainfallMm: Number((Math.random() * 4).toFixed(1)),
                uvIndex: Number((Math.random() * 7).toFixed(1)),
            },
        }),
    },
];
