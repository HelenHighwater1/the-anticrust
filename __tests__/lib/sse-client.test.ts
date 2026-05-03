// ---------------------------------------------------------------------------
// Mock react-native-sse
// ---------------------------------------------------------------------------
type Listener = (event: any) => void;

const mockOpen = jest.fn();
const mockClose = jest.fn();
const mockRemoveAllEventListeners = jest.fn();
const mockListeners = new Map<string, Listener[]>();

const mockAddEventListener = jest.fn((type: string, listener: Listener) => {
  const list = mockListeners.get(type) ?? [];
  list.push(listener);
  mockListeners.set(type, list);
});

function emitSSE(type: string, data?: any) {
  const listeners = mockListeners.get(type) ?? [];
  for (const fn of listeners) {
    fn(data);
  }
}

jest.mock('react-native-sse', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      open: mockOpen,
      close: mockClose,
      addEventListener: mockAddEventListener,
      removeAllEventListeners: mockRemoveAllEventListeners,
    })),
  };
});

// ---------------------------------------------------------------------------
// Mock lib/auth
// ---------------------------------------------------------------------------
jest.mock('../../lib/auth', () => ({
  getAuthConfig: jest.fn(() => ({
    baseUrl: 'https://api.home-connect.com',
  })),
  getValidAccessToken: jest.fn(() => Promise.resolve('test-token')),
}));

// ---------------------------------------------------------------------------
// Import after mocks
// ---------------------------------------------------------------------------
import { OvenSSEClient, SSEItem, ConnectionStatus } from '../../lib/sse-client';
import EventSource from 'react-native-sse';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
beforeEach(() => {
  jest.useFakeTimers();
  mockListeners.clear();
  mockOpen.mockClear();
  mockClose.mockClear();
  mockAddEventListener.mockClear();
  mockRemoveAllEventListeners.mockClear();
  (EventSource as unknown as jest.Mock).mockClear();
});

afterEach(() => {
  jest.useRealTimers();
});

const HA_ID = 'BOSCH-HCS06COM1-0123456789AB';

// ===========================================================================
// Connection
// ===========================================================================
describe('connect', () => {
  it('creates an EventSource with correct URL and headers', async () => {
    const client = new OvenSSEClient(HA_ID);
    await client.connect();

    expect(EventSource).toHaveBeenCalledWith(
      `https://api.home-connect.com/api/homeappliances/${HA_ID}/events`,
      {
        headers: {
          Authorization: 'Bearer test-token',
          Accept: 'text/event-stream',
        },
      }
    );
    expect(mockOpen).toHaveBeenCalledTimes(1);
  });

  it('emits "connecting" then "connected" on open', async () => {
    const statuses: ConnectionStatus[] = [];
    const client = new OvenSSEClient(HA_ID);
    client.setConnectionStatusListener((s) => statuses.push(s));

    await client.connect();
    expect(statuses).toContain('connecting');

    emitSSE('open');
    expect(statuses).toContain('connected');
  });
});

// ===========================================================================
// Event parsing
// ===========================================================================
describe('event parsing', () => {
  it('parses STATUS events and calls the listener with items', async () => {
    const receivedItems: SSEItem[][] = [];
    const client = new OvenSSEClient(HA_ID);
    client.setEventListener((items) => receivedItems.push(items));
    await client.connect();

    const items = [
      { key: 'BSH.Common.Status.OperationState', value: 'BSH.Common.EnumType.OperationState.Run' },
      { key: 'Cooking.Oven.Status.CurrentCavityTemperature', value: 375, unit: '°F' },
    ];
    emitSSE('STATUS', { data: JSON.stringify({ items }) });

    expect(receivedItems).toHaveLength(1);
    expect(receivedItems[0]).toEqual(items);
  });

  it('parses EVENT type events', async () => {
    const receivedItems: SSEItem[][] = [];
    const client = new OvenSSEClient(HA_ID);
    client.setEventListener((items) => receivedItems.push(items));
    await client.connect();

    const items = [{ key: 'Cooking.Oven.Event.PreheatFinished', value: true }];
    emitSSE('EVENT', { data: JSON.stringify({ items }) });

    expect(receivedItems).toHaveLength(1);
    expect(receivedItems[0]).toEqual(items);
  });

  it('ignores events with null data', async () => {
    const receivedItems: SSEItem[][] = [];
    const client = new OvenSSEClient(HA_ID);
    client.setEventListener((items) => receivedItems.push(items));
    await client.connect();

    emitSSE('STATUS', { data: null });
    expect(receivedItems).toHaveLength(0);
  });

  it('ignores malformed JSON', async () => {
    const receivedItems: SSEItem[][] = [];
    const client = new OvenSSEClient(HA_ID);
    client.setEventListener((items) => receivedItems.push(items));
    await client.connect();

    emitSSE('STATUS', { data: 'not-json' });
    expect(receivedItems).toHaveLength(0);
  });
});

// ===========================================================================
// Reconnect with backoff
// ===========================================================================
describe('reconnect', () => {
  it('schedules reconnect on error with exponential backoff', async () => {
    const statuses: ConnectionStatus[] = [];
    const client = new OvenSSEClient(HA_ID);
    client.setConnectionStatusListener((s) => statuses.push(s));
    await client.connect();

    expect(client.getCurrentBackoff()).toBe(1000);

    // First error → reconnect after 1s, backoff doubles to 2s
    emitSSE('error');
    expect(statuses).toContain('reconnecting');
    expect(mockClose).toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1000);
    // After reconnect, backoff should have increased
    expect(client.getCurrentBackoff()).toBe(2000);
  });

  it('resets backoff on successful open', async () => {
    const client = new OvenSSEClient(HA_ID);
    await client.connect();

    // Trigger error and reconnect
    emitSSE('error');
    await jest.advanceTimersByTimeAsync(1000);

    expect(client.getCurrentBackoff()).toBe(2000);

    // Simulate successful open after reconnect
    emitSSE('open');
    expect(client.getCurrentBackoff()).toBe(1000);
  });

  it('caps backoff at 30 seconds', async () => {
    const client = new OvenSSEClient(HA_ID);
    await client.connect();

    // Trigger many errors to exceed the cap
    for (let i = 0; i < 10; i++) {
      emitSSE('error');
      await jest.advanceTimersByTimeAsync(30000);
    }

    expect(client.getCurrentBackoff()).toBeLessThanOrEqual(30000);
  });

  it('reconnects on DISCONNECTED event', async () => {
    const statuses: ConnectionStatus[] = [];
    const client = new OvenSSEClient(HA_ID);
    client.setConnectionStatusListener((s) => statuses.push(s));
    await client.connect();

    emitSSE('DISCONNECTED');
    expect(statuses).toContain('reconnecting');
  });
});

// ===========================================================================
// Disconnect
// ===========================================================================
describe('disconnect', () => {
  it('closes the EventSource and cancels pending reconnects', async () => {
    const statuses: ConnectionStatus[] = [];
    const client = new OvenSSEClient(HA_ID);
    client.setConnectionStatusListener((s) => statuses.push(s));
    await client.connect();

    // Trigger an error to schedule a reconnect
    emitSSE('error');

    // Disconnect before the reconnect fires
    client.disconnect();

    expect(mockRemoveAllEventListeners).toHaveBeenCalled();
    expect(mockClose).toHaveBeenCalled();
    expect(statuses[statuses.length - 1]).toBe('disconnected');

    // Advancing timers should NOT trigger another connect
    const connectCallsBefore = (EventSource as unknown as jest.Mock).mock.calls.length;
    await jest.advanceTimersByTimeAsync(5000);
    expect((EventSource as unknown as jest.Mock).mock.calls.length).toBe(connectCallsBefore);
  });

  it('does not reconnect after intentional disconnect', async () => {
    const client = new OvenSSEClient(HA_ID);
    await client.connect();
    client.disconnect();

    // Simulating an error after disconnect should do nothing
    emitSSE('error');
    await jest.advanceTimersByTimeAsync(5000);
    // Only 1 EventSource created (the initial connect)
    expect((EventSource as unknown as jest.Mock).mock.calls.length).toBe(1);
  });
});
