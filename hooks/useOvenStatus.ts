import { useEffect, useRef, useState, useCallback } from 'react';
import { OvenSSEClient, SSEItem, ConnectionStatus } from '../lib/sse-client';

export interface OvenStatus {
  operationState: string | null;
  currentTemperature: number | null;
  doorState: string | null;
  preheatFinished: boolean;
  connectionStatus: ConnectionStatus;
  /** Setpoint from SSE (`Cooking.Oven.Option.SetpointTemperature`). */
  setpointTemperature: number | null;
  /** Active program key from SSE (`BSH.Common.Root.ActiveProgram`). */
  activeProgramKey: string | null;
  /** Selected program key from SSE (`BSH.Common.Root.SelectedProgram`). */
  selectedProgramKey: string | null;
}

const EVENT_KEYS = {
  operationState: 'BSH.Common.Status.OperationState',
  temperature: 'Cooking.Oven.Status.CurrentCavityTemperature',
  doorState: 'BSH.Common.Status.DoorState',
  preheatFinished: 'Cooking.Oven.Event.PreheatFinished',
  setpointTemperature: 'Cooking.Oven.Option.SetpointTemperature',
  activeProgram: 'BSH.Common.Root.ActiveProgram',
  selectedProgram: 'BSH.Common.Root.SelectedProgram',
} as const;

function extractProgramKey(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') {
    const t = value.trim();
    return t.length ? t : null;
  }
  if (typeof value === 'object' && value !== null && 'key' in value) {
    const k = (value as { key: unknown }).key;
    if (typeof k === 'string' && k.trim().length) return k;
  }
  return null;
}

function extractNumeric(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function useOvenStatus(haId: string | null): OvenStatus {
  const [operationState, setOperationState] = useState<string | null>(null);
  const [currentTemperature, setCurrentTemperature] = useState<number | null>(null);
  const [doorState, setDoorState] = useState<string | null>(null);
  const [preheatFinished, setPreheatFinished] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected');
  const [setpointTemperature, setSetpointTemperature] = useState<number | null>(null);
  const [activeProgramKey, setActiveProgramKey] = useState<string | null>(null);
  const [selectedProgramKey, setSelectedProgramKey] = useState<string | null>(null);

  const clientRef = useRef<OvenSSEClient | null>(null);

  const handleItems = useCallback((items: SSEItem[]) => {
    for (const item of items) {
      switch (item.key) {
        case EVENT_KEYS.operationState:
          setOperationState(String(item.value));
          if (item.value !== 'BSH.Common.EnumType.OperationState.Run') {
            setPreheatFinished(false);
          }
          break;
        case EVENT_KEYS.temperature:
          setCurrentTemperature(extractNumeric(item.value));
          break;
        case EVENT_KEYS.doorState:
          setDoorState(String(item.value));
          break;
        case EVENT_KEYS.preheatFinished:
          setPreheatFinished(true);
          break;
        case EVENT_KEYS.setpointTemperature: {
          const n = extractNumeric(item.value);
          setSetpointTemperature(n);
          break;
        }
        case EVENT_KEYS.activeProgram:
          setActiveProgramKey(extractProgramKey(item.value));
          break;
        case EVENT_KEYS.selectedProgram:
          setSelectedProgramKey(extractProgramKey(item.value));
          break;
        default:
          break;
      }
    }
  }, []);

  useEffect(() => {
    if (!haId) return;

    const client = new OvenSSEClient(haId);
    clientRef.current = client;

    client.setEventListener(handleItems);
    client.setConnectionStatusListener(setConnectionStatus);
    client.connect();

    return () => {
      client.disconnect();
      clientRef.current = null;
    };
  }, [haId, handleItems]);

  return {
    operationState,
    currentTemperature,
    doorState,
    preheatFinished,
    connectionStatus,
    setpointTemperature,
    activeProgramKey,
    selectedProgramKey,
  };
}
