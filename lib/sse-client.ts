import EventSource from 'react-native-sse';
import { getAuthConfig, getValidAccessToken } from './auth';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type HomeConnectSSEType =
  | 'STATUS'
  | 'EVENT'
  | 'NOTIFY'
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'KEEP-ALIVE';

export interface SSEItem {
  key: string;
  /** Home Connect may send objects for root keys (e.g. active program). */
  value: unknown;
  unit?: string;
  uri?: string;
  name?: string;
  timestamp?: number;
  level?: string;
  handling?: string;
  displayvalue?: string;
}

export interface SSEEventData {
  haId?: string;
  items: SSEItem[];
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export type OvenSSEListener = (items: SSEItem[]) => void;
export type ConnectionStatusListener = (status: ConnectionStatus) => void;

// ---------------------------------------------------------------------------
// Reconnect backoff config
// ---------------------------------------------------------------------------

const INITIAL_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30000;
const BACKOFF_MULTIPLIER = 2;

// ---------------------------------------------------------------------------
// OvenSSEClient
// ---------------------------------------------------------------------------

export class OvenSSEClient {
  private haId: string;
  private es: EventSource<HomeConnectSSEType> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private currentBackoff = INITIAL_BACKOFF_MS;
  private intentionalClose = false;

  private onEvent: OvenSSEListener | null = null;
  private onConnectionStatus: ConnectionStatusListener | null = null;

  constructor(haId: string) {
    this.haId = haId;
  }

  setEventListener(listener: OvenSSEListener) {
    this.onEvent = listener;
  }

  setConnectionStatusListener(listener: ConnectionStatusListener) {
    this.onConnectionStatus = listener;
  }

  async connect(): Promise<void> {
    this.intentionalClose = false;
    this.emitStatus('connecting');

    try {
      const { baseUrl } = getAuthConfig();
      const token = await getValidAccessToken();
      const url = `${baseUrl}/api/homeappliances/${this.haId}/events`;

      this.es = new EventSource<HomeConnectSSEType>(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream',
        },
      });

      this.es.addEventListener('open', () => {
        this.currentBackoff = INITIAL_BACKOFF_MS;
        this.emitStatus('connected');
      });

      this.es.addEventListener('STATUS', (event) => {
        this.handleDataEvent(event);
      });

      this.es.addEventListener('EVENT', (event) => {
        this.handleDataEvent(event);
      });

      this.es.addEventListener('NOTIFY', (event) => {
        this.handleDataEvent(event);
      });

      this.es.addEventListener('DISCONNECTED', () => {
        this.scheduleReconnect();
      });

      this.es.addEventListener('error', () => {
        if (!this.intentionalClose) {
          this.scheduleReconnect();
        }
      });

      this.es.open();
    } catch {
      if (!this.intentionalClose) {
        this.scheduleReconnect();
      }
    }
  }

  disconnect(): void {
    this.intentionalClose = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.es) {
      this.es.removeAllEventListeners();
      this.es.close();
      this.es = null;
    }
    this.emitStatus('disconnected');
  }

  // For testing: expose current backoff
  getCurrentBackoff(): number {
    return this.currentBackoff;
  }

  private handleDataEvent(event: { data: string | null }): void {
    if (!event.data) return;
    try {
      const parsed: SSEEventData = JSON.parse(event.data);
      if (parsed.items?.length) {
        this.onEvent?.(parsed.items);
      }
    } catch {
      // malformed JSON — skip
    }
  }

  private scheduleReconnect(): void {
    if (this.intentionalClose) return;

    if (this.es) {
      this.es.removeAllEventListeners();
      this.es.close();
      this.es = null;
    }

    this.emitStatus('reconnecting');

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.currentBackoff = Math.min(this.currentBackoff * BACKOFF_MULTIPLIER, MAX_BACKOFF_MS);
      this.connect();
    }, this.currentBackoff);
  }

  private emitStatus(status: ConnectionStatus): void {
    this.onConnectionStatus?.(status);
  }
}
