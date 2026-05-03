import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  Alert,
  useWindowDimensions,
  PanResponder,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { CinzelDecorative_400Regular } from '@expo-google-fonts/cinzel-decorative';
import Svg, { Path, Circle, Text as SvgText, Defs, RadialGradient, Stop } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
import { useAuth } from '../hooks/useAuth';
import { useOvenStatus } from '../hooks/useOvenStatus';
import { getApplianceId } from '../lib/auth';
import {
  getActiveProgram,
  getStatus,
  setActiveProgramOption,
  startProgram,
  stopProgram,
  SESSION_EXPIRED_MESSAGE,
  RateLimitError,
  ConflictError,
} from '../lib/homeconnect-api';
import { colors } from '../constants/colors';

// ---------------------------------------------------------------------------
// Hardcoded modes (avoids /programs/available which requires oven ready state)
// ---------------------------------------------------------------------------

// Keys from Home Connect API docs: developer.home-connect.com/docs/oven/supported_programs_and_options
const OVEN_MODES = [
  { label: 'Bake', key: 'Cooking.Oven.Program.HeatingMode.TopBottomHeating', defaultTemp: 350, hasTemperature: true },
  { label: 'Broil', key: 'Cooking.Oven.Program.HeatingMode.IntensiveHeat', defaultTemp: 500, hasTemperature: true },
  { label: 'Convection', key: 'Cooking.Oven.Program.HeatingMode.HotAir', defaultTemp: 350, hasTemperature: true },
  { label: 'Convection Broil', key: 'Cooking.Oven.Program.HeatingMode.HotAirGrilling', defaultTemp: 500, hasTemperature: true },
  { label: 'Proof', key: 'Cooking.Oven.Program.HeatingMode.Proof', defaultTemp: 100, hasTemperature: true },
  { label: 'Warm', key: 'Cooking.Oven.Program.HeatingMode.KeepWarm', defaultTemp: 175, hasTemperature: true },
  { label: 'Dehydrate', key: 'Cooking.Oven.Program.HeatingMode.Desiccation', defaultTemp: 140, hasTemperature: false },
  { label: 'Air Fry', key: 'Cooking.Oven.Program.HeatingMode.HotAirEco', defaultTemp: 400, hasTemperature: true },
  { label: 'Pizza', key: 'Cooking.Oven.Program.HeatingMode.PizzaSetting', defaultTemp: 450, hasTemperature: true },
] as const;

type OvenMode = (typeof OVEN_MODES)[number];

const TEMP_STEP = 5;

// Per-mode temperature ranges from Thermador API (fetched via /programs/available/{key}).
// Air Fry range inferred from other standard modes (API returned no data for HotAirEco).
const MODE_TEMP: Record<string, { min: number; max: number } | { fixed: number }> = {
  Proof: { min: 85, max: 110 },
  DoughProof: { min: 85, max: 110 },
  Warm: { min: 150, max: 225 },
  Warming: { min: 150, max: 225 },
  KeepWarm: { min: 150, max: 225 },
  Dehydrate: { fixed: 140 },
  Desiccation: { fixed: 140 },
  Bake: { min: 150, max: 525 },
  TopBottomHeating: { min: 150, max: 525 },
  Broil: { min: 150, max: 525 },
  IntensiveHeat: { min: 150, max: 525 },
  ConvectionBroil: { min: 450, max: 550 },
  HotAirGrilling: { min: 450, max: 550 },
  Convection: { min: 150, max: 525 },
  HotAir: { min: 150, max: 525 },
  'Air Fry': { min: 150, max: 525 },
  AirFry: { min: 150, max: 525 },
  HotAirEco: { min: 150, max: 525 },
  Pizza: { min: 150, max: 525 },
  PizzaSetting: { min: 150, max: 525 },
};

const BROIL_TEMP = { min: 150, max: 525 } as const;

function getModeTempConfig(programKey: string): { min: number; max: number } | { fixed: number } {
  const keyLower = programKey.toLowerCase();
  if (keyLower.includes('broil')) return BROIL_TEMP;
  const suffix = programKey.split('.').pop() ?? programKey;
  const bySuffix = MODE_TEMP[suffix];
  if (bySuffix) return bySuffix;
  const byKey = MODE_TEMP[programKey];
  if (byKey) return byKey;
  const labelMatch = Object.entries(MODE_TEMP).find(([k]) =>
    keyLower.includes(k.toLowerCase())
  );
  if (labelMatch) return labelMatch[1];
  return { min: 150, max: 525 };
}

function isFixedTemp(config: { min: number; max: number } | { fixed: number }): config is { fixed: number } {
  return 'fixed' in config;
}

function formatDoorState(raw: string | null): string {
  if (!raw) return '—';
  return raw.split('.').pop() ?? raw;
}

// ---------------------------------------------------------------------------
// Temperature arc (270° open at bottom, 100–500°F, 5° steps)
// ---------------------------------------------------------------------------

const ARC_SVG_HEIGHT = 260;
const ARC_STROKE = 8;
const HANDLE_R = 14;
const ARC_SLIDER_VIEW_HEIGHT = ARC_SVG_HEIGHT + 2 * HANDLE_R;
const GLOW_RADIUS = 110;
const GLOW_HEATING_COLOR = '#E8954A';
const GLOW_AT_TEMP_COLOR = '#C25535';

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function angleToTemp(handleAngleDeg: number, min: number, max: number, step: number): number {
  const t = (handleAngleDeg - 135) / 270;
  const temp = min + t * (max - min);
  const snapped = Math.round(temp / step) * step;
  return Math.max(min, Math.min(max, snapped));
}

function TemperatureArc({
  value,
  onValueChange,
  disabled,
  contentWidth,
  min,
  max,
  step,
  glowState = 'off',
  viewHeight: viewHeightProp,
}: {
  value: number;
  onValueChange: (t: number) => void;
  disabled?: boolean;
  contentWidth: number;
  min: number;
  max: number;
  step?: number;
  glowState?: 'off' | 'heating' | 'atTemp';
  viewHeight?: number;
}) {
  const stepVal = step ?? TEMP_STEP;
  const useScaled = viewHeightProp != null && viewHeightProp > 0 && viewHeightProp < ARC_SLIDER_VIEW_HEIGHT;
  const scale = useScaled ? viewHeightProp / ARC_SLIDER_VIEW_HEIGHT : 1;
  const viewHeight = useScaled ? viewHeightProp : ARC_SLIDER_VIEW_HEIGHT;

  const CX = contentWidth / 2;
  const CY = 160 * scale;
  const RADIUS = 130 * scale;
  const START_ANGLE = 135;
  const END_ANGLE = 45;
  const strokeWidth = ARC_STROKE * scale;
  const handleR = HANDLE_R * scale;
  const glowRadius = GLOW_RADIUS * scale;
  const fontSize = 56 * scale;

  const glowOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (glowState === 'off') {
      Animated.timing(glowOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }).start();
      return;
    }
    if (glowState === 'atTemp') {
      Animated.timing(glowOpacity, {
        toValue: 0.3,
        duration: 200,
        useNativeDriver: false,
      }).start();
      return;
    }
    if (glowState === 'heating') {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(glowOpacity, {
            toValue: 0.45,
            duration: 750,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: false,
          }),
          Animated.timing(glowOpacity, {
            toValue: 0.15,
            duration: 750,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: false,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [glowState, glowOpacity]);

  const start = polar(CX, CY, RADIUS, START_ANGLE);
  const end = polar(CX, CY, RADIUS, END_ANGLE);
  const pathD = `M ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 1 1 ${end.x} ${end.y}`;

  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const handleAngle = START_ANGLE + t * 270;
  const handle = polar(CX, CY, RADIUS, handleAngle);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled,
        onMoveShouldSetPanResponder: () => !disabled,
        onPanResponderGrant: (evt) => {
          const touchX = evt.nativeEvent.locationX;
          const touchY = evt.nativeEvent.locationY;
          const angleRad = Math.atan2(touchY - CY, touchX - CX);
          let angleDeg = (angleRad * 180) / Math.PI;
          if (angleDeg < 0) angleDeg += 360;
          const handleAngleDeg = angleDeg >= 135 ? angleDeg : angleDeg <= 45 ? angleDeg + 360 : angleDeg < 90 ? 135 : 405;
          const t = angleToTemp(handleAngleDeg, min, max, stepVal);
          onValueChange(Math.max(min, Math.min(max, t)));
        },
        onPanResponderMove: (evt) => {
          const touchX = evt.nativeEvent.locationX;
          const touchY = evt.nativeEvent.locationY;
          const angleRad = Math.atan2(touchY - CY, touchX - CX);
          let angleDeg = (angleRad * 180) / Math.PI;
          if (angleDeg < 0) angleDeg += 360;
          const handleAngleDeg = angleDeg >= 135 ? angleDeg : angleDeg <= 45 ? angleDeg + 360 : angleDeg < 90 ? 135 : 405;
          const t = angleToTemp(handleAngleDeg, min, max, stepVal);
          onValueChange(Math.max(min, Math.min(max, t)));
        },
      }),
    [disabled, onValueChange, CX, CY, min, max, stepVal]
  );

  return (
    <View
      style={[styles.arcContainer, styles.arcContainerOverflow, { height: viewHeight, minHeight: viewHeight }]}
      {...panResponder.panHandlers}
      collapsable={false}
    >
      <Svg width={contentWidth} height={viewHeight} style={styles.arcSvg}>
        <Defs>
          <RadialGradient
            id="arcGlowAmber"
            cx={CX}
            cy={CY}
            r={glowRadius}
            fx={CX}
            fy={CY}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={GLOW_HEATING_COLOR} stopOpacity="1" />
            <Stop offset="1" stopColor={GLOW_HEATING_COLOR} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient
            id="arcGlowTerracotta"
            cx={CX}
            cy={CY}
            r={glowRadius}
            fx={CX}
            fy={CY}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={GLOW_AT_TEMP_COLOR} stopOpacity="1" />
            <Stop offset="1" stopColor={GLOW_AT_TEMP_COLOR} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <AnimatedCircle
          cx={CX}
          cy={CY}
          r={glowRadius}
          fill={glowState === 'atTemp' ? 'url(#arcGlowTerracotta)' : 'url(#arcGlowAmber)'}
          opacity={glowOpacity}
        />
        <Path
          d={pathD}
          fill="none"
          stroke={colors.darkAccent}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        <SvgText
          x={CX}
          y={CY}
          textAnchor="middle"
          alignmentBaseline="central"
          fill="transparent"
          stroke="#3C4547"
          strokeWidth={1.5 * scale}
          fontFamily="CinzelDecorative_400Regular"
          fontSize={fontSize}
        >
          {String(value)}
        </SvgText>
        {!disabled && (
          <Circle cx={handle.x} cy={handle.y} r={handleR} fill={colors.darkAccent} />
        )}
      </Svg>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main Screen
// ---------------------------------------------------------------------------

function MainScreenContent() {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const [haId, setHaId] = useState<string | null>(null);
  const [initialState, setInitialState] = useState<string | null>(null);
  const [initialDoor, setInitialDoor] = useState<string | null>(null);
  const [initialTemp, setInitialTemp] = useState<number | null>(null);

  const [selectedMode, setSelectedMode] = useState<OvenMode>(OVEN_MODES[0]);
  const [modeDropdownOpen, setModeDropdownOpen] = useState(false);
  const [targetTemp, setTargetTemp] = useState<number>(OVEN_MODES[0].defaultTemp);
  const [isBusy, setIsBusy] = useState(false);
  const [activeProgramKey, setActiveProgramKey] = useState<string | null>(null);
  const [activeProgramTemp, setActiveProgramTemp] = useState<number | null>(null);
  const [arcViewHeight, setArcViewHeight] = useState(0);
  const [rateLimitMsg, setRateLimitMsg] = useState<string | null>(null);
  const rateLimitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [syncInfoMsg, setSyncInfoMsg] = useState<string | null>(null);
  const syncInfoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userEditingRef = useRef(false);
  const sseBannerDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showRateLimitError = (err: RateLimitError) => {
    if (rateLimitTimerRef.current) clearTimeout(rateLimitTimerRef.current);
    setSyncInfoMsg(null);
    if (syncInfoTimerRef.current) {
      clearTimeout(syncInfoTimerRef.current);
      syncInfoTimerRef.current = null;
    }
    setRateLimitMsg(err.message);
    const dismissMs = (err.retryAfterSeconds ?? 10) * 1000;
    rateLimitTimerRef.current = setTimeout(() => {
      setRateLimitMsg(null);
      rateLimitTimerRef.current = null;
    }, dismissMs);
  };

  const showExternalSyncBanner = useCallback((message?: string) => {
    if (syncInfoTimerRef.current) clearTimeout(syncInfoTimerRef.current);
    setRateLimitMsg(null);
    if (rateLimitTimerRef.current) {
      clearTimeout(rateLimitTimerRef.current);
      rateLimitTimerRef.current = null;
    }
    setSyncInfoMsg(message ?? 'Oven updated from another device or the panel.');
    syncInfoTimerRef.current = setTimeout(() => {
      setSyncInfoMsg(null);
      syncInfoTimerRef.current = null;
    }, 4000);
  }, []);

  const scheduleSseSyncBanner = useCallback(() => {
    if (sseBannerDebounceRef.current) return;
    sseBannerDebounceRef.current = setTimeout(() => {
      sseBannerDebounceRef.current = null;
      showExternalSyncBanner('Updated from another device or the oven panel.');
    }, 300);
  }, [showExternalSyncBanner]);

  const { logout } = useAuth();
  const logoutRef = useRef(logout);
  logoutRef.current = logout;

  const refreshOvenState = useCallback(
    async (opts?: { force?: boolean }) => {
      const force = opts?.force ?? false;
      if (!haId) return;
      try {
        const items = await getStatus(haId);
        for (const item of items) {
          if (item.key === 'BSH.Common.Status.OperationState') {
            setInitialState(String(item.value));
          } else if (item.key === 'BSH.Common.Status.DoorState') {
            setInitialDoor(String(item.value));
          } else if (item.key === 'Cooking.Oven.Status.CurrentCavityTemperature') {
            setInitialTemp(Number(item.value));
          }
        }
      } catch (err) {
        if (err instanceof RateLimitError) {
          showRateLimitError(err);
        } else if (err instanceof Error && err.message === SESSION_EXPIRED_MESSAGE) {
          logoutRef.current();
        } else {
          console.error('refreshOvenState: status failed', err);
        }
        return;
      }

      try {
        const active = await getActiveProgram(haId);
        const allowUi = force || (!userEditingRef.current && !isUpdatingRef.current);
        if (active) {
          const tempOpt = active.options.find(o => o.key === 'Cooking.Oven.Option.SetpointTemperature');
          const temp = tempOpt != null && typeof tempOpt.value === 'number' ? tempOpt.value : null;
          setActiveProgramKey(active.key);
          setActiveProgramTemp(temp);
          if (allowUi) {
            const modeMatch = OVEN_MODES.find(m => m.key === active.key);
            if (modeMatch) {
              setSelectedMode(modeMatch);
              if (temp != null) {
                const config = getModeTempConfig(modeMatch.key);
                if (isFixedTemp(config)) {
                  setTargetTemp(config.fixed);
                } else {
                  setTargetTemp(Math.max(config.min, Math.min(config.max, temp)));
                }
              } else {
                const config = getModeTempConfig(modeMatch.key);
                if (isFixedTemp(config)) {
                  setTargetTemp(config.fixed);
                } else {
                  setTargetTemp(Math.max(config.min, Math.min(config.max, modeMatch.defaultTemp)));
                }
              }
            }
          }
        } else {
          setActiveProgramKey(null);
          setActiveProgramTemp(null);
        }
        if (force) {
          userEditingRef.current = false;
          lastLocalSetpointRef.current = null;
          showExternalSyncBanner('Oven state was updated to match your appliance.');
        }
      } catch (err) {
        if (err instanceof RateLimitError) {
          showRateLimitError(err);
        } else if (err instanceof Error && err.message === SESSION_EXPIRED_MESSAGE) {
          logoutRef.current();
        } else {
          console.error('refreshOvenState: active program failed', err);
        }
      }
    },
    [haId, showExternalSyncBanner]
  );

  const appInitiatedStartRef = useRef<{ key: string; temp: number | null } | null>(null);
  const isUpdatingRef = useRef(false);
  const tempUpdateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevSseProgramRef = useRef<string | null>(null);
  const prevSseSetpointRef = useRef<number | null>(null);
  const lastLocalSetpointRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (tempUpdateTimerRef.current) clearTimeout(tempUpdateTimerRef.current);
      if (rateLimitTimerRef.current) clearTimeout(rateLimitTimerRef.current);
      if (syncInfoTimerRef.current) clearTimeout(syncInfoTimerRef.current);
      if (sseBannerDebounceRef.current) clearTimeout(sseBannerDebounceRef.current);
    };
  }, []);

  const tempConfig = getModeTempConfig(selectedMode.key);
  const showTempSlider = !isFixedTemp(tempConfig);
  const tempMin = !isFixedTemp(tempConfig) ? tempConfig.min : 150;
  const tempMax = !isFixedTemp(tempConfig) ? tempConfig.max : 525;
  const displayTemp = showTempSlider ? targetTemp : (isFixedTemp(tempConfig) ? tempConfig.fixed : targetTemp);

  useEffect(() => {
    getApplianceId().then(setHaId);
  }, []);

  useEffect(() => {
    if (!haId) return;
    (async () => {
      try {
        const items = await getStatus(haId);
        for (const item of items) {
          if (item.key === 'BSH.Common.Status.OperationState') {
            setInitialState(String(item.value));
          } else if (item.key === 'BSH.Common.Status.DoorState') {
            setInitialDoor(String(item.value));
          } else if (item.key === 'Cooking.Oven.Status.CurrentCavityTemperature') {
            setInitialTemp(Number(item.value));
          }
        }
      } catch (err) {
        if (err instanceof RateLimitError) {
          showRateLimitError(err);
        } else if (err instanceof Error && err.message === SESSION_EXPIRED_MESSAGE) {
          logoutRef.current();
        } else {
          console.error('Initial status fetch failed:', err);
        }
      }
    })();
  }, [haId]);

  const {
    operationState: sseOperationState,
    currentTemperature: sseTemp,
    doorState: sseDoor,
    preheatFinished,
    connectionStatus,
    setpointTemperature: sseSetpoint,
    activeProgramKey: sseActiveProgramKey,
    selectedProgramKey: sseSelectedProgramKey,
  } = useOvenStatus(haId);

  const operationState = sseOperationState ?? initialState;
  const currentTemperature = sseTemp ?? initialTemp;
  const doorState = sseDoor ?? initialDoor;

  const isRunning =
    operationState === 'BSH.Common.EnumType.OperationState.Run';
  const isRunningDisplay = isUpdatingRef.current || isRunning;

  const sseRootProgramKey = sseActiveProgramKey ?? sseSelectedProgramKey;

  useEffect(() => {
    if (!haId) return;
    if (isUpdatingRef.current || userEditingRef.current) {
      prevSseProgramRef.current = sseRootProgramKey;
      prevSseSetpointRef.current = sseSetpoint;
      return;
    }

    let setpointChangedExternally =
      sseSetpoint != null &&
      prevSseSetpointRef.current != null &&
      sseSetpoint !== prevSseSetpointRef.current;
    if (lastLocalSetpointRef.current != null && sseSetpoint === lastLocalSetpointRef.current) {
      setpointChangedExternally = false;
      lastLocalSetpointRef.current = null;
    }

    const programChangedExternally =
      sseRootProgramKey != null &&
      prevSseProgramRef.current != null &&
      sseRootProgramKey !== prevSseProgramRef.current;

    if (sseRootProgramKey != null) {
      setActiveProgramKey(sseRootProgramKey);
      const modeMatch = OVEN_MODES.find(m => m.key === sseRootProgramKey);
      if (modeMatch) setSelectedMode(modeMatch);
    } else if (!isRunning) {
      setActiveProgramKey(null);
      setActiveProgramTemp(null);
    }

    const modeForClamp =
      (sseRootProgramKey != null ? OVEN_MODES.find(m => m.key === sseRootProgramKey) : null) ??
      OVEN_MODES.find(m => m.key === selectedMode.key) ??
      OVEN_MODES[0];

    if (sseSetpoint != null && Number.isFinite(sseSetpoint)) {
      setActiveProgramTemp(sseSetpoint);
      setTargetTemp(() => {
        const config = getModeTempConfig(modeForClamp.key);
        if (isFixedTemp(config)) return config.fixed;
        return Math.max(config.min, Math.min(config.max, sseSetpoint));
      });
    } else if (programChangedExternally) {
      setTargetTemp(prev => {
        const config = getModeTempConfig(modeForClamp.key);
        if (isFixedTemp(config)) return config.fixed;
        return Math.max(config.min, Math.min(config.max, prev));
      });
    }

    if (programChangedExternally || setpointChangedExternally) {
      scheduleSseSyncBanner();
    }

    prevSseProgramRef.current = sseRootProgramKey;
    prevSseSetpointRef.current = sseSetpoint;
  }, [haId, sseRootProgramKey, sseSetpoint, isRunning, selectedMode.key, scheduleSseSyncBanner]);

  const handleArcTempChange = useCallback((t: number) => {
    userEditingRef.current = true;
    setTargetTemp(t);
  }, []);

  // Only apply mode default temperature when oven is off (user selecting mode from scratch).
  // When oven is running, never overwrite targetTemp so Cancel can reset both in one tap.
  // Skip during app-initiated stop+restart (handleUpdate) so the user's chosen temp is preserved.
  useEffect(() => {
    if (isRunning) return;
    if (appInitiatedStartRef.current) return;
    const config = getModeTempConfig(selectedMode.key);
    if (isFixedTemp(config)) {
      setTargetTemp(config.fixed);
    } else {
      const defaultTemp = selectedMode.defaultTemp;
      setTargetTemp(Math.max(config.min, Math.min(config.max, defaultTemp)));
    }
  }, [selectedMode.key, isRunning]);

  useEffect(() => {
    if (!haId || !isRunning) {
      if (!appInitiatedStartRef.current) {
        setActiveProgramKey(null);
        setActiveProgramTemp(null);
      }
      return;
    }
    if (appInitiatedStartRef.current) {
      const { key, temp } = appInitiatedStartRef.current;
      appInitiatedStartRef.current = null;
      setActiveProgramKey(key);
      setActiveProgramTemp(temp);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const active = await getActiveProgram(haId);
        if (cancelled || !active) return;
        setActiveProgramKey(active.key);
        const tempOpt = active.options.find(o => o.key === 'Cooking.Oven.Option.SetpointTemperature');
        const temp = tempOpt != null && typeof tempOpt.value === 'number' ? tempOpt.value : null;
        setActiveProgramTemp(temp);
        const modeMatch = OVEN_MODES.find(m => m.key === active.key);
        if (modeMatch && !userEditingRef.current) setSelectedMode(modeMatch);
        if (temp != null && !userEditingRef.current) setTargetTemp(temp);
      } catch (err) {
        if (err instanceof RateLimitError) {
          showRateLimitError(err);
        } else if (err instanceof Error && err.message === SESSION_EXPIRED_MESSAGE) {
          logoutRef.current();
        } else {
          console.error('Failed to fetch active program:', err);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [haId, isRunning]);

  const glowState: 'off' | 'heating' | 'atTemp' =
    !isRunningDisplay
      ? 'off'
      : preheatFinished
        ? 'atTemp'
        : currentTemperature != null && displayTemp != null && Math.abs(currentTemperature - displayTemp) <= 5
          ? 'atTemp'
          : 'heating';

  const handleStart = async () => {
    if (!haId || !selectedMode || isBusy) return;
    const resolvedTemp = tempConfig && isFixedTemp(tempConfig) ? tempConfig.fixed : targetTemp;
    const options = selectedMode.hasTemperature
      ? [
          { key: 'Cooking.Oven.Option.SetpointTemperature', value: resolvedTemp as number, unit: '°F' as const },
          { key: 'BSH.Common.Option.Duration', value: 28800, unit: 'seconds' as const },
        ]
      : [{ key: 'BSH.Common.Option.Duration', value: 28800, unit: 'seconds' as const }];
    setIsBusy(true);
    appInitiatedStartRef.current = {
      key: selectedMode.key,
      temp: selectedMode.hasTemperature ? resolvedTemp : null,
    };
    userEditingRef.current = false;
    try {
      await startProgram(haId, selectedMode.key, options);
      if (selectedMode.hasTemperature) {
        lastLocalSetpointRef.current = resolvedTemp;
      }
    } catch (err) {
      appInitiatedStartRef.current = null;
      if (err instanceof RateLimitError) {
        showRateLimitError(err);
      } else if (err instanceof Error && err.message === SESSION_EXPIRED_MESSAGE) {
        logout();
      } else if (err instanceof ConflictError) {
        await refreshOvenState({ force: true });
      } else {
        Alert.alert('Error', err instanceof Error ? err.message : 'Failed to start oven');
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleStop = async () => {
    if (!haId || isBusy) return;
    setIsBusy(true);
    userEditingRef.current = false;
    try {
      await stopProgram(haId);
    } catch (err) {
      if (err instanceof RateLimitError) {
        showRateLimitError(err);
      } else if (err instanceof Error && err.message === SESSION_EXPIRED_MESSAGE) {
        logout();
      } else if (err instanceof ConflictError) {
        await refreshOvenState({ force: true });
      } else {
        Alert.alert('Error', err instanceof Error ? err.message : 'Failed to stop oven');
      }
    } finally {
      setIsBusy(false);
    }
  };

  const selectionDiffersFromActive =
    activeProgramKey != null &&
    (selectedMode.key !== activeProgramKey ||
      (selectedMode.hasTemperature && activeProgramTemp != null && targetTemp !== activeProgramTemp));

  const handleCancelPending = () => {
    userEditingRef.current = false;
    const modeMatch = activeProgramKey != null ? OVEN_MODES.find(m => m.key === activeProgramKey) : null;
    if (!modeMatch) return;
    const nextTemp =
      activeProgramTemp != null
        ? activeProgramTemp
        : (() => {
            const config = getModeTempConfig(modeMatch.key);
            return isFixedTemp(config) ? config.fixed : Math.max(config.min, Math.min(config.max, modeMatch.defaultTemp));
          })();
    setSelectedMode(modeMatch);
    setTargetTemp(nextTemp);
  };

  const sendTempUpdate = async (temp: number) => {
    if (!haId) return;
    setIsBusy(true);
    try {
      await setActiveProgramOption(haId, 'Cooking.Oven.Option.SetpointTemperature', temp, '°F');
      setActiveProgramTemp(temp);
      lastLocalSetpointRef.current = temp;
      userEditingRef.current = false;
    } catch (err) {
      if (err instanceof RateLimitError) {
        showRateLimitError(err);
      } else if (err instanceof Error && err.message === SESSION_EXPIRED_MESSAGE) {
        logout();
      } else if (err instanceof ConflictError) {
        await refreshOvenState({ force: true });
      } else {
        Alert.alert('Error', err instanceof Error ? err.message : 'Failed to update temperature');
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdate = async () => {
    if (!haId || !selectedMode || isBusy) return;
    const sameMode = selectedMode.key === activeProgramKey;
    const resolvedTemp = isFixedTemp(tempConfig) ? tempConfig.fixed : targetTemp;

    if (sameMode && selectedMode.hasTemperature) {
      if (tempUpdateTimerRef.current) clearTimeout(tempUpdateTimerRef.current);
      tempUpdateTimerRef.current = setTimeout(() => {
        tempUpdateTimerRef.current = null;
        void sendTempUpdate(resolvedTemp);
      }, 600);
      return;
    }

    // Mode change: immediate, with stop + restart and 1s delay (Home Connect timing quirk)
    setIsBusy(true);
    isUpdatingRef.current = true;
    try {
      const options = selectedMode.hasTemperature
        ? [
            { key: 'Cooking.Oven.Option.SetpointTemperature', value: resolvedTemp as number, unit: '°F' as const },
            { key: 'BSH.Common.Option.Duration', value: 28800, unit: 'seconds' as const },
          ]
        : [{ key: 'BSH.Common.Option.Duration', value: 28800, unit: 'seconds' as const }];
      appInitiatedStartRef.current = {
        key: selectedMode.key,
        temp: selectedMode.hasTemperature ? resolvedTemp : null,
      };
      await stopProgram(haId);
      await new Promise(resolve => setTimeout(resolve, 1000));
      await startProgram(haId, selectedMode.key, options);
      setActiveProgramKey(selectedMode.key);
      setActiveProgramTemp(selectedMode.hasTemperature ? resolvedTemp : null);
      if (selectedMode.hasTemperature) {
        lastLocalSetpointRef.current = resolvedTemp;
      }
      userEditingRef.current = false;
    } catch (err) {
      appInitiatedStartRef.current = null;
      if (err instanceof RateLimitError) {
        showRateLimitError(err);
      } else if (err instanceof Error && err.message === SESSION_EXPIRED_MESSAGE) {
        logout();
      } else if (err instanceof ConflictError) {
        await refreshOvenState({ force: true });
      } else {
        Alert.alert('Error', err instanceof Error ? err.message : 'Failed to update oven');
      }
    } finally {
      isUpdatingRef.current = false;
      setIsBusy(false);
    }
  };

  const pad = isWide ? 48 : 24;

  return (
    <View style={styles.screenWrapper}>
      <StatusBar style="dark" />

      {rateLimitMsg && (
        <Pressable
          style={styles.rateLimitBanner}
          onPress={() => {
            setRateLimitMsg(null);
            if (rateLimitTimerRef.current) {
              clearTimeout(rateLimitTimerRef.current);
              rateLimitTimerRef.current = null;
            }
            setSyncInfoMsg(null);
            if (syncInfoTimerRef.current) {
              clearTimeout(syncInfoTimerRef.current);
              syncInfoTimerRef.current = null;
            }
          }}
        >
          <Text style={styles.rateLimitText}>{rateLimitMsg}</Text>
          <Text style={styles.rateLimitDismiss}>Tap to dismiss</Text>
        </Pressable>
      )}

      {syncInfoMsg && (
        <Pressable
          style={styles.syncInfoBanner}
          onPress={() => {
            setSyncInfoMsg(null);
            if (syncInfoTimerRef.current) {
              clearTimeout(syncInfoTimerRef.current);
              syncInfoTimerRef.current = null;
            }
          }}
        >
          <Text style={styles.syncInfoText}>{syncInfoMsg}</Text>
          <Text style={styles.syncInfoDismiss}>Tap to dismiss</Text>
        </Pressable>
      )}

      <View style={[styles.contentColumn, { padding: pad, paddingTop: isWide ? 80 : 72 }]}>
        {/* Upper block: title, status, preheat, mode — natural height */}
        <>
          <View style={styles.titleWrap}>
            <Svg width={width - 2 * pad} height={isWide ? 98 : 88} style={styles.titleSvg}>
              <SvgText
                x={(width - 2 * pad) / 2}
                y={isWide ? 69 : 61}
                fill="transparent"
                stroke="#3C4547"
                strokeWidth={1}
                fontFamily="CinzelDecorative_400Regular"
                fontSize={isWide ? 48 : 40}
                textAnchor="middle"
              >
                The AntiCrust
              </SvgText>
            </Svg>
          </View>

          <View style={[styles.statusCard, isWide && styles.statusCardWide]}>
            <View style={[styles.statusCardRow, styles.statusCardRowFirst]}>
              <Text style={[styles.statusCardLabel, { fontWeight: '700' }]}>Current Temp</Text>
              <Text style={[styles.statusCardValue, { fontSize: 21, fontWeight: '700' }]}>
                {currentTemperature != null ? `${currentTemperature}°F` : '—'}
              </Text>
            </View>
            <View style={styles.statusCardRow}>
              <Text style={styles.statusCardLabel}>Status</Text>
              <Text style={styles.statusCardValue}>{isRunningDisplay ? 'On' : 'Off'}</Text>
            </View>
          </View>

          {preheatFinished && (
            <View style={styles.preheatBanner}>
              <Text style={styles.preheatText}>Preheat complete</Text>
            </View>
          )}

          <Text style={styles.sectionLabel}>Mode</Text>
          <View style={styles.dropdownContainer}>
            <Pressable
              style={[styles.dropdownTrigger, isWide && styles.dropdownTriggerWide]}
              onPress={() => setModeDropdownOpen((open) => !open)}
            >
              <Text style={styles.dropdownTriggerText}>{selectedMode.label}</Text>
              <Text style={[styles.dropdownChevron, modeDropdownOpen && styles.dropdownChevronOpen]}>
                ▼
              </Text>
            </Pressable>
            {modeDropdownOpen && (
              <ScrollView style={styles.dropdownList} nestedScrollEnabled>
                {OVEN_MODES.map((mode, index) => (
                  <Pressable
                    key={mode.key}
                    style={[
                      styles.dropdownItem,
                      index === OVEN_MODES.length - 1 && styles.dropdownItemLast,
                      selectedMode.key === mode.key && styles.dropdownItemActive,
                    ]}
                    onPress={() => {
                      userEditingRef.current = true;
                      setSelectedMode(mode);
                      const config = getModeTempConfig(mode.key);
                      if (isFixedTemp(config)) {
                        setTargetTemp(config.fixed);
                      } else {
                        setTargetTemp(Math.max(config.min, Math.min(config.max, mode.defaultTemp)));
                      }
                      setModeDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        selectedMode.key === mode.key && styles.dropdownItemTextActive,
                      ]}
                    >
                      {mode.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        </>

        {/* Temperature block: flex to fill remaining space, arc scales to fit */}
        <View style={styles.temperatureBlock}>
          <Text style={styles.sectionLabel}>Temperature</Text>
          <View
            style={styles.arcArea}
            onLayout={(e) => setArcViewHeight(e.nativeEvent.layout.height)}
          >
            {!selectedMode.hasTemperature ? (
              <View style={[styles.arcContainer, styles.arcContainerCenter]}>
                <Text style={styles.ovenControlledLabel}>Temperature controlled by oven</Text>
              </View>
            ) : showTempSlider ? (
              <TemperatureArc
                value={targetTemp}
                onValueChange={handleArcTempChange}
                disabled={false}
                contentWidth={width - 2 * pad}
                min={tempMin}
                max={tempMax}
                step={TEMP_STEP}
                glowState={glowState}
                viewHeight={arcViewHeight > 0 ? arcViewHeight : undefined}
              />
            ) : (
              <View style={[styles.arcContainer, styles.arcContainerCenter]}>
                <Svg width={width - 2 * pad} height={ARC_SVG_HEIGHT} style={styles.arcSvg}>
                  <SvgText
                    x={(width - 2 * pad) / 2}
                    y={ARC_SVG_HEIGHT / 2}
                    textAnchor="middle"
                    alignmentBaseline="central"
                    fill="transparent"
                    stroke="#3C4547"
                    strokeWidth={1.5}
                    fontFamily="CinzelDecorative_400Regular"
                    fontSize={56}
                  >
                    {String(displayTemp)}
                  </SvgText>
                </Svg>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Fixed 56px slot: Update + Cancel only when running and pending differs */}
      <View style={[styles.updateCancelSlot, { paddingHorizontal: pad }]}>
        {isRunningDisplay && selectionDiffersFromActive ? (
          <View style={styles.updateRow}>
            <Pressable
              style={({ pressed }) => [styles.updateButton, (pressed || isBusy) && styles.pressed]}
              onPress={handleUpdate}
              disabled={isBusy}
            >
              <Text style={styles.updateText}>Update</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
              onPress={handleCancelPending}
              disabled={isBusy}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Pinned main action: Start (green) or Stop (orange) */}
      <View style={[styles.mainActionWrap, { paddingHorizontal: pad }]}>
        <Pressable
          style={({ pressed }) => [
            styles.mainActionButton,
            { backgroundColor: isRunningDisplay ? GLOW_HEATING_COLOR : colors.midAccent },
            (pressed || isBusy) && styles.pressed,
          ]}
          onPress={isRunning ? handleStop : handleStart}
          disabled={isBusy || (!isRunning && !selectedMode)}
        >
          <Text style={styles.mainActionText}>{isRunningDisplay ? 'Stop' : 'Start'}</Text>
        </Pressable>
      </View>

      {/* Bottom status row: Door + Link + Sign out */}
      <View style={styles.bottomRow}>
        <Text style={styles.bottomRowText}>
          DOOR: {formatDoorState(doorState)}
        </Text>
        <Text style={styles.bottomRowText}>
          LINK: {connectionStatus}
        </Text>
        <Pressable
          style={({ pressed }) => [pressed && styles.pressed]}
          onPress={() => logout()}
        >
          <Text style={styles.bottomRowText}>SIGN OUT</Text>
        </Pressable>
      </View>

    </View>
  );
}

export default function MainScreen() {
  const [fontsLoaded] = useFonts({ CinzelDecorative_400Regular });
  if (!fontsLoaded) {
    return <View style={styles.fontLoadingPlaceholder} />;
  }
  return <MainScreenContent />;
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentColumn: {
    flex: 1,
    minHeight: 0,
  },

  // Full-width title (Cinzel Decorative, SVG outline)
  titleWrap: {
    marginBottom: 22,
  },
  titleSvg: {
    display: 'flex',
  },

  // Status card (Current Temp + Status only)
  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 20,
    marginBottom: 18,
  },
  statusCardWide: {
    paddingVertical: 12,
    paddingHorizontal: 28,
  },
  statusCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusCardRowFirst: {
    marginBottom: 8,
  },
  statusCardLabel: {
    fontSize: 14,
    fontWeight: '400',
    color: colors.lightAccent,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusCardValue: {
    fontSize: 18,
    fontWeight: '500',
    color: colors.darkAccent,
  },

  // Preheat banner
  preheatBanner: {
    backgroundColor: colors.midAccent,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginBottom: 14,
  },
  preheatText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },

  // Section label (lighter sans)
  sectionLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.lightAccent,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 10,
  },

  // Mode dropdown
  dropdownContainer: {
    position: 'relative',
    marginBottom: 18,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.lightAccent,
  },
  dropdownTriggerWide: {
    paddingVertical: 14,
    paddingHorizontal: 24,
  },
  dropdownTriggerText: {
    fontSize: 17,
    fontWeight: '500',
    color: colors.darkAccent,
  },
  dropdownChevron: {
    fontSize: 12,
    color: colors.lightAccent,
  },
  dropdownChevronOpen: {
    transform: [{ rotate: '180deg' }],
  },
  dropdownList: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    zIndex: 1000,
    marginTop: 6,
    maxHeight: 350,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.lightAccent,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lightAccent,
  },
  dropdownItemLast: {
    borderBottomWidth: 0,
  },
  dropdownItemActive: {
    backgroundColor: colors.lightAccent + '20',
  },
  dropdownItemText: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.darkAccent,
  },
  dropdownItemTextActive: {
    fontWeight: '600',
    color: colors.darkAccent,
  },

  // Temperature block — flexes to fill remaining space (pinned layout, no scroll)
  temperatureBlock: {
    flex: 1,
    minHeight: 0,
  },
  arcArea: {
    flex: 1,
    minHeight: 0,
  },

  // Temperature arc
  arcContainer: {
    marginBottom: 0,
    width: '100%',
    alignItems: 'center',
  },
  arcContainerCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ovenControlledLabel: {
    fontSize: 16,
    color: colors.lightAccent,
    fontStyle: 'italic',
  },
  arcContainerOverflow: {
    overflow: 'visible',
  },
  arcSvg: {
    flexShrink: 0,
    overflow: 'visible',
  },

  // Bottom status row
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
    paddingVertical: 6,
    paddingBottom: 20,
  },
  bottomRowText: {
    fontSize: 11,
    fontWeight: '400',
    color: colors.lightAccent,
  },

  // Fixed 56px Update/Cancel slot (always in layout, content conditional)
  updateCancelSlot: {
    height: 52,
    justifyContent: 'center',
    width: '100%',
  },
  updateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    width: '100%',
  },
  updateButton: {
    backgroundColor: colors.midAccent,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 16,
    flex: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  cancelButton: {
    backgroundColor: colors.lightAccent,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    flex: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Pinned main action (Start / Stop)
  mainActionWrap: {
    width: '100%',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  mainActionButton: {
    paddingVertical: 18,
    paddingHorizontal: 48,
    borderRadius: 16,
    width: '100%',
    alignItems: 'center',
  },
  mainActionText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },

  // Rate limit banner
  rateLimitBanner: {
    position: 'absolute',
    top: 54,
    left: 16,
    right: 16,
    backgroundColor: '#B33A3A',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 18,
    zIndex: 100,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  rateLimitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  rateLimitDismiss: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 11,
    marginTop: 4,
  },

  // Sync / external update banner (same layout as rate limit, neutral tone)
  syncInfoBanner: {
    position: 'absolute',
    top: 54,
    left: 16,
    right: 16,
    backgroundColor: colors.midAccent,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 18,
    zIndex: 100,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  syncInfoText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  syncInfoDismiss: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    marginTop: 4,
  },

  // Shared
  pressed: {
    opacity: 0.7,
  },
  fontLoadingPlaceholder: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
