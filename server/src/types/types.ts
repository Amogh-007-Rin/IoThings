import { ObjectId } from "mongoose";

export interface Logger {
  totalRequestCount: number;
}

export const oauthProviders = ["google", "github", "discord"] as const;
export type OAuthProvider = (typeof oauthProviders)[number];

// OAuth Account
export interface OAuthAccount {
  provider: OAuthProvider;
  providerAccountId: string;
};

// ROLE ENUM FOR USERS
enum userRole {
  OWNER,
  RESIDENT,
  ADMIN,
  TECHNICIAN,
};

// USER COLLECTION INTERFACE
export interface UserCollection {
  name: string;
  email: string;
  password?: string;
  contactNumber?: string;
  role?: userRole;
  avatarUrl?: string;
  region?: string;
  createdAt?: Date;
  providers: OAuthAccount[];
  passwordResetTokenHash?: string;
  passwordResetExpires?: Date;
};

// Public auth shape used by the session helpers. Keep it separate from the
// broader persistence shape so optional profile fields remain optional.
export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  providers: OAuthAccount[];
}

// HOMES COLLECTION INTERFACE
export interface HomesCollection {
  homeId: string;
  ownerUserId: ObjectId;
  street: string;
  city: string;
  postcode: string;
  county: string;
  region: string;
  country: string;
  telementryRetentionDays: number;
  analyticsAllowed: boolean;
  consentTimestamp: Date;
  createdAt: Date;
};


// ENUM FOR DEVICE TYPE : LIST OF AVAILABLE SENSORS
enum deviceType{
  SMOKE_DETECTOR,
  THERMOSTAT,
  SMART_LOCK,
  LIGHT_SENSOR,
  SHUTTER,
  HUMIDITY_SENSOR,
  OXYGEN_SENSOR,
  CO2_SENSOR,
  WATER_QUALITY,
  WATER_LEVEL
};
// DEVICE COLLECTION INTERFACE
export interface DeviceCollection {
  deviceId: string;
  homeId: string;
  deviceName: string;
  installedRoom: string;
  installFloor: string;
  firmwareVersion: string;
  macAddress: string;
  mqttTopic: string;
  isOnline: boolean;
  batteryLevelPercentage: number;
  lastConnectionRecieved: Date;
  installedAt: Date;
};
