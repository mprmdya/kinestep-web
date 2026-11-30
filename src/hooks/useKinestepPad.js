import { useState, useEffect, useRef, useCallback } from 'react';
import mqtt from 'mqtt';

const STORAGE_ESP_KEY = 'kinestep_esp_websocket_url';
const DEFAULT_MQTT_URL = 'wss://g1b2825b.ala.asia-southeast1.emqxsl.com:8084/mqtt';
const MQTT_DATA_TOPIC = 'kinestep/ks-pad-01/data';
const MQTT_CMD_TOPIC = 'kinestep/ks-pad-01/cmd';
const DEVICE_TIMEOUT_MS = 10000;

export const ESP_PRESETS = [
  { label: 'EMQX Cloud (WSS)', url: DEFAULT_MQTT_URL },
  { label: 'Nama Host mDNS', url: 'ws://kinestep.local:81' },
  { label: 'Portal KINESTEP-Setup (AP)', url: 'ws://192.168.4.1:81' },
  { label: 'WiFi Lokal (192.168.1.x)', url: 'ws://192.168.1.100:81' },
];

export function useKinestepPad(initialWsUrl = DEFAULT_MQTT_URL, onInstantStep = null) {
  const [wsUrl, setWsUrl] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ESP_KEY);
      if (saved && saved.startsWith('wss://')) return saved;
      return initialWsUrl;
    } catch {
      return initialWsUrl;
    }
  });

  const [isConnected, setIsConnected] = useState(false);
  const [latencyMs, setLatencyMs] = useState(null);
  const [lastHeartbeat, setLastHeartbeat] = useState(null);

  const [sensorData, setSensorData] = useState({
    device_id: 'KS-PAD-01',
    active_panel: 'NONE',
    pressure_kg: 0,
    left_kg: 0,
    right_kg: 0,
    kiri_kg: 0,
    atas_kg: 0,
    bawah_kg: 0,
    kanan_kg: 0,
    threshold_kg: 1.0,
  });

  const clientRef = useRef(null);
  const lastHeartbeatRef = useRef(0);
  const onInstantStepRef = useRef(onInstantStep);
  useEffect(() => {
    onInstantStepRef.current = onInstantStep;
  }, [onInstantStep]);

  const updateWsUrl = useCallback((newUrl) => {
    setWsUrl(newUrl);
    try {
      localStorage.setItem(STORAGE_ESP_KEY, newUrl);
    } catch {
      // Abaikan jika storage disabled
    }
  }, []);

  useEffect(() => {
    if (!wsUrl) return;
    let isDisposed = false;

    const client = mqtt.connect(wsUrl, {
      username: 'kinestep_adm',
      password: 'kinestep123',
      clientId: 'WEB-KINESTEP-' + Math.random().toString(16).substring(2, 8),
      clean: true,
      reconnectPeriod: 2000,
    });

    clientRef.current = client;

    client.on('connect', () => {
      if (isDisposed) return;
      client.subscribe(MQTT_DATA_TOPIC, { qos: 0 });
    });

    client.on('message', (_topic, message) => {
      if (isDisposed) return;
      try {
        const data = JSON.parse(message.toString());
        const now = Date.now();
        lastHeartbeatRef.current = now;
        setLastHeartbeat(now);
        setIsConnected(true);

        // Trigger game langsung SEBELUM update state UI agar reaksi 0ms
        if (data.active_panel && data.active_panel !== 'NONE') {
          if (onInstantStepRef.current) {
            onInstantStepRef.current(data.active_panel, data.pressure_kg || 0);
          }
        }

        // Hindari re-render React berulang jika status tetap NONE dan tekanan 0
        setSensorData((prev) => {
          if (
            prev.active_panel === data.active_panel &&
            prev.pressure_kg === data.pressure_kg &&
            prev.kiri_kg === data.kiri_kg &&
            prev.atas_kg === data.atas_kg &&
            prev.bawah_kg === data.bawah_kg &&
            prev.kanan_kg === data.kanan_kg
          ) {
            return prev;
          }
          return { ...prev, ...data };
        });
      } catch {
        // Abaikan pesan non-JSON
      }
    });

    const heartbeatChecker = setInterval(() => {
      if (isDisposed) return;
      if (lastHeartbeatRef.current > 0 && Date.now() - lastHeartbeatRef.current > DEVICE_TIMEOUT_MS) {
        setIsConnected(false);
      }
    }, 1000);

    client.on('close', () => {
      if (isDisposed) return;
      setIsConnected(false);
      setLatencyMs(null);
    });

    client.on('offline', () => {
      if (isDisposed) return;
      setIsConnected(false);
    });

    client.on('error', () => {
      if (isDisposed) return;
      setIsConnected(false);
    });

    return () => {
      isDisposed = true;
      clearInterval(heartbeatChecker);
      clientRef.current = null;
      client.end(true);
    };
  }, [wsUrl]);

  const publishCmd = useCallback((payload) => {
    if (clientRef.current && clientRef.current.connected) {
      const msg = typeof payload === 'string' ? payload : JSON.stringify(payload);
      clientRef.current.publish(MQTT_CMD_TOPIC, msg, { qos: 0 });
    }
  }, []);

  const sendTare = useCallback(() => {
    publishCmd('TARE');
  }, [publishCmd]);

  const sendTargetPanel = useCallback(
    (panel) => {
      publishCmd({ cmd: 'SET_TARGET', target: panel });
    },
    [publishCmd]
  );

  const sendDeviceBuzzer = useCallback(
    (type = 'SUCCESS') => {
      publishCmd({ cmd: 'BUZZER', sound: type });
    },
    [publishCmd]
  );

  const sendSensitivity = useCallback(
    (thresholdKg) => {
      publishCmd({ cmd: 'SET_THRESHOLD', threshold: thresholdKg });
    },
    [publishCmd]
  );

  return {
    wsUrl,
    setWsUrl: updateWsUrl,
    isConnected,
    latencyMs,
    lastHeartbeat,
    sensorData,
    sendTare,
    sendTargetPanel,
    sendDeviceBuzzer,
    sendSensitivity,
  };
}