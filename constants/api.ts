export const API_BASE_URL = 'https://api.home-connect.com';
export const SIMULATOR_BASE_URL = 'https://simulator.home-connect.com';

export const AUTH_AUTHORIZE_URL = 'https://api.home-connect.com/security/oauth/authorize';
export const AUTH_TOKEN_URL = 'https://api.home-connect.com/security/oauth/token';

export const OAUTH_SCOPES = 'IdentifyAppliance Oven-Monitor Oven-Control Oven-Settings';

export const OVEN_PROGRAM_KEYS = {
  HotAir: 'Cooking.Oven.Program.HeatingMode.HotAir',
  TopBottomHeating: 'Cooking.Oven.Program.HeatingMode.TopBottomHeating',
  PizzaSetting: 'Cooking.Oven.Program.HeatingMode.PizzaSetting',
  PreHeating: 'Cooking.Oven.Program.HeatingMode.PreHeating',
  Broil: 'Cooking.Oven.Program.HeatingMode.Broil',
} as const;

export type OvenProgramKey = (typeof OVEN_PROGRAM_KEYS)[keyof typeof OVEN_PROGRAM_KEYS];
