import { useState, useEffect, useRef, useCallback } from 'react';

const STORAGE_ESP_KEY = 'kinestep_esp_websocket_url';

export const ESP_PRESETS = [
  { label: 'Nama Host mDNS', url: 'ws://kinestep.local:81' },
  { label: 'Portal KINESTEP-Setup (AP)', url: 'ws://192.168.4.1:81' },
  { label: 'WiFi Lokal (192.168.1.x)', url: 'ws://192.168.1.100:81' },
  { label: 'WiFi Lokal (192.168.0.x)', url: 'ws://192.168.0.100:81' },
];

export function useKinestepPad(initialWsUrl = 'ws://kinestep.local:81', onInstantStep = null) {
  // Ambil URL tersimpan dari localStorage jika ada
  const [wsUrl, setWsUrl] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_ESP_KEY) || initialWsUrl;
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

  const wsRef = useRef(null);
  const pingStartRef = useRef(0);
  const onInstantStepRef = useRef(onInstantStep);
  useEffect(() => {
    onInstantStepRef.current = onInstantStep;
  }, [onInstantStep]);

  // Simpan URL ke localStorage jika diubah user
  const updateWsUrl = useCallback((newUrl) => {
    setWsUrl(newUrl);
    try {
      localStorage.setItem(STORAGE_ESP_KEY, newUrl);
    } catch {
      // Abaikan jika storage disabled
    }
  }, []);

  // Manajemen Koneksi WebSocket Ultra-Responsif
  useEffect(() => {
    if (!wsUrl) return;
    let ws = null;
    let reconnectTimer = null;
    let pingInterval = null;
    let isDisposed = false;

    const connect = () => {
      if (isDisposed) return;
      try {
        ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (isDisposed) return;
          setIsConnected(true);
          // Jalankan ping pertama untuk ukur latensi
          pingStartRef.current = Date.now();
          ws.send(JSON.stringify({ cmd: 'PING', timestamp: Date.now() }));
        };

        ws.onmessage = (event) => {
          if (isDisposed) return;
          try {
            const data = JSON.parse(event.data);

            // Handle respons PONG untuk ukur latensi bolak-balik (RTT)
            if (data.type === 'PONG') {
              const rtt = Date.now() - pingStartRef.current;
              setLatencyMs(rtt);
              setLastHeartbeat(Date.now());
              return;
            }

            // Update sensor state
            setSensorData((prev) => ({ ...prev, ...data }));
            setLastHeartbeat(Date.now());

            // Pemicu instan (0ms callback) tanpa menunggu siklus render React
            if (data.active_panel && data.active_panel !== 'NONE') {
              if (onInstantStepRef.current) {
                onInstantStepRef.current(data.active_panel, data.pressure_kg || 0);
              }
            }
          } catch {
            // Jika format string mentah (misal TARE_OK)
            if (event.data === 'PONG') {
              const rtt = Date.now() - pingStartRef.current;
              setLatencyMs(rtt);
            }
          }
        };

        ws.onclose = () => {
          if (isDisposed) return;
          setIsConnected(false);
          setLatencyMs(null);
          // Reconnect cepat (1.5 detik agar alat responsif saat baru dinyalakan)
          reconnectTimer = setTimeout(connect, 1500);
        };

        ws.onerror = () => {
          try {
            ws.close();
          } catch {
            // no-op
          }
        };
      } catch {
        setIsConnected(false);
        reconnectTimer = setTimeout(connect, 2000);
      }
    };

    connect();

    // Loop Ping berkala tiap 3 detik untuk memantau kelancaran koneksi
    pingInterval = setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        pingStartRef.current = Date.now();
        try {
          ws.send(JSON.stringify({ cmd: 'PING', timestamp: Date.now() }));
        } catch {
          // no-op
        }
      }
    }, 3000);

    return () => {
      isDisposed = true;
      clearInterval(pingInterval);
      clearTimeout(reconnectTimer);
      if (ws) {
        try {
          ws.close();
        } catch {
          // no-op
        }
      }
    };
  }, [wsUrl]);

  // Kirim perintah TARE (Nol-kan sensor timbangan)
  const sendTare = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send('TARE');
    }
  }, []);

  // Kirim perintah target panel ke ESP32 agar lampu LED karpet ikut menyala
  const sendTargetPanel = useCallback((panel) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ cmd: 'SET_TARGET', target: panel }));
    }
  }, []);

  // Kirim sinyal feedback audio buzzer ke alat fisik
  const sendDeviceBuzzer = useCallback((type = 'SUCCESS') => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ cmd: 'BUZZER', sound: type }));
    }
  }, []);

  // Atur ambang batas sensitivitas berat (Threshold Kg)
  const sendSensitivity = useCallback((thresholdKg) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ cmd: 'SET_THRESHOLD', threshold: thresholdKg }));
    }
  }, []);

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
