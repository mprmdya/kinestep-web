#include <WiFi.h>
#include <WiFiManager.h>
#include <ESPmDNS.h>
#include <WebSocketsServer.h>
#include <ArduinoJson.h>
#include "HX711.h"

// ==========================================
// 1. SAKELAR PAD AKTIF (UBAH KE 'true' SAAT PAD DIPASANG)
// ==========================================
// Urutan: {KIRI, ATAS, BAWAH, KANAN}
const bool MODULE_ENABLED[4] = {
  true,  // [0] KIRI  -> DT: GPIO 26, SCK: GPIO 25
  false, // [1] ATAS  -> DT: GPIO 17, SCK: GPIO 18 (Ubah ke true saat dipasang)
  false, // [2] BAWAH -> DT: GPIO 19, SCK: GPIO 21 (Ubah ke true saat dipasang)
  false  // [3] KANAN -> DT: GPIO 22, SCK: GPIO 23 (Ubah ke true saat dipasang)
};

const int DOUT_PINS[4] = {26, 17, 19, 22};
const int SCK_PINS[4]  = {25, 18, 21, 23};
const String PANEL_NAMES[4] = {"KIRI", "ATAS", "BAWAH", "KANAN"};
const int WIFI_RESET_PIN = 0; // Tombol BOOT ESP32 DevKit V1

HX711 scales[4];

// Faktor kalibrasi dibuat NEGATIF (-21500.0) agar saat ditekan nilainya langsung POSITIF (+)
// Jika suatu pad malah tidak naik saat diinjak, tekan '1'/'2'/'3'/'4' lalu 'i' di Serial Monitor
float calibration_factors[4] = {-21500.0, -21500.0, -21500.0, -21500.0};

float weights[4] = {0, 0, 0, 0};

const float DRIFT_THRESHOLD = 0.12;    // Toleransi drift 120 gram saat papan kosong
const float WEIGHT_THRESHOLD_KG = 1.0; // Threshold pijakan 1 kg

String prevActivePanel = "NONE";
unsigned long bootBtnPressStart = 0;

WebSocketsServer webSocket = WebSocketsServer(81);
unsigned long lastWsSend = 0;
const unsigned long WS_INTERVAL_MS = 15; // Kirim ke Web setiap 15ms (~66Hz, ultra-responsif)

unsigned long lastSerialPrint = 0;
const unsigned long SERIAL_INTERVAL_MS = 250; // Pantauan live di Serial setiap 250ms

int selectedCalibPad = 0; // 0=KIRI, 1=ATAS, 2=BAWAH, 3=KANAN

// ==========================================
// 2. FUNGSI TARE & AUTO CLEAR WI-FI
// ==========================================
void performTareAll() {
  for (int i = 0; i < 4; i++) {
    if (MODULE_ENABLED[i]) {
      scales[i].set_scale(calibration_factors[i]);
      // Buang 3 pembacaan awal agar kapasitor HX711 stabil sebelum tare
      for (int d = 0; d < 3; d++) {
        if (scales[i].wait_ready_timeout(200)) {
          scales[i].read();
        }
      }
      scales[i].tare(10);
    }
    weights[i] = 0.0;
  }
  Serial.println("\n[TARE] Titik nol semua pad aktif berhasil di-reset ke 0 kg!\n");
}

void clearWiFiAndRestart(WiFiManager &wm) {
  Serial.println("\n[AUTO CLEAR WIFI] Menghapus kredensial Wi-Fi tersimpan...");
  wm.resetSettings();
  delay(500);
  Serial.println("[RESTART] Membuka ulang portal AP 'KINESTEP-Setup'...");
  ESP.restart();
}

void onWebSocketEvent(uint8_t num, WStype_t type, uint8_t * payload, size_t length) {
  if (type == WStype_CONNECTED) {
    IPAddress ip = webSocket.remoteIP(num);
    Serial.printf("\n[WEB TERHUBUNG] Browser #%u masuk dari IP: %s\n", num, ip.toString().c_str());
  } else if (type == WStype_DISCONNECTED) {
    Serial.printf("\n[WEB TERPUTUS] Browser #%u keluar.\n", num);
  } else if (type == WStype_TEXT) {
    String msg = String((char*)payload);
    if (msg.indexOf("TARE") >= 0) {
      Serial.println("\n[PERINTAH WEB] Melakukan Tare dari browser...");
      performTareAll();
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(WIFI_RESET_PIN, INPUT_PULLUP);
  delay(500);

  Serial.println("==================================================");
  Serial.println("1. Inisialisasi Multi-Pad HX711 (Anti-Minus & Tanpa Koma)...");

  for (int i = 0; i < 4; i++) {
    if (MODULE_ENABLED[i]) {
      scales[i].begin(DOUT_PINS[i], SCK_PINS[i]);
      pinMode(DOUT_PINS[i], INPUT_PULLUP);
      scales[i].set_scale(calibration_factors[i]);
      Serial.printf("   [AKTIF]    Pad %-5s -> DT: GPIO %d | SCK: GPIO %d\n",
                    PANEL_NAMES[i].c_str(), DOUT_PINS[i], SCK_PINS[i]);
    } else {
      pinMode(DOUT_PINS[i], INPUT_PULLUP);
      Serial.printf("   [NONAKTIF] Pad %-5s -> (Belum dipasang)\n", PANEL_NAMES[i].c_str());
    }
  }

  delay(600);
  performTareAll();

  Serial.println("2. Menghubungkan Wi-Fi...");
  WiFiManager wm;
  wm.setConfigPortalTimeout(180);

  if (digitalRead(WIFI_RESET_PIN) == LOW) {
    Serial.println("[TOMBOL BOOT TERDETEKSI] Auto Clear Wi-Fi dijalankan...");
    wm.resetSettings();
    delay(500);
  }

  if (!wm.autoConnect("KINESTEP-Setup")) {
    Serial.println("[ERR] Gagal konek Wi-Fi, menghapus setting & restart...");
    wm.resetSettings();
    ESP.restart();
  }

  Serial.print("[WIFI OK] Alamat WebSocket IP: ws://");
  Serial.print(WiFi.localIP());
  Serial.println(":81");

  if (MDNS.begin("kinestep")) {
    Serial.println("[MDNS OK] Alamat WebSocket mDNS: ws://kinestep.local:81");
  }

  webSocket.begin();
  webSocket.onEvent(onWebSocketEvent);

  Serial.println("==================================================");
  Serial.println("SIAP! Perintah Serial: 't'=Tare | 'r'=Reset Wi-Fi");
  Serial.println("Kalibrasi per pad: '1'/'2'/'3'/'4' pilih pad, lalu 'w/s/e/d/i'");
  Serial.println("==================================================\n");
}

void loop() {
  webSocket.loop();
  unsigned long now = millis();

  // 0. Cek tombol BOOT ditahan 3 detik untuk Auto Clear Wi-Fi
  if (digitalRead(WIFI_RESET_PIN) == LOW) {
    if (bootBtnPressStart == 0) {
      bootBtnPressStart = now;
    } else if (now - bootBtnPressStart >= 3000) {
      WiFiManager wm;
      clearWiFiAndRestart(wm);
    }
  } else {
    bootBtnPressStart = 0;
  }

  // 1. Baca semua pad aktif secara langsung (Zero-Lag, Anti-Minus)
  for (int i = 0; i < 4; i++) {
    if (!MODULE_ENABLED[i]) {
      weights[i] = 0.0;
      continue;
    }

    if (scales[i].is_ready()) {
      float rawKg = scales[i].get_units(1);

      // Filter lonjakan noise tidak wajar (> 150 kg)
      if (abs(rawKg) <= 150.0) {
        if (rawKg < DRIFT_THRESHOLD) {
          if (rawKg > -2.0) {
            long currentOffset = scales[i].get_offset();
            long driftAdjust = (long)((rawKg * calibration_factors[i]) * 0.15);
            scales[i].set_offset(currentOffset + driftAdjust);
          }
          weights[i] = 0.0;
        } else {
          weights[i] = rawKg;
        }
      }
    }
  }

  // 2. Tentukan pad mana yang paling kuat diinjak (>= 1 kg)
  String activePanel = "NONE";
  float maxWeight = 0.0;

  for (int i = 0; i < 4; i++) {
    if (MODULE_ENABLED[i] && weights[i] >= WEIGHT_THRESHOLD_KG && weights[i] > maxWeight) {
      maxWeight = weights[i];
      activePanel = PANEL_NAMES[i];
    }
  }

  int connectedClients = webSocket.connectedClients();

  // 3. Notifikasi instan saat pijakan baru terdeteksi (tanpa koma)
  if (activePanel != "NONE" && prevActivePanel == "NONE") {
    Serial.println("\n>>> [PIJAKAN TERDETEKSI!] <<<");
    Serial.printf("    Pad Diinjak   : %s (%d kg)\n", activePanel.c_str(), (int)round(maxWeight));
    if (connectedClients > 0) {
      Serial.printf("    Status Web    : [TERKIRIM SUKSES ke %d Browser!]\n\n", connectedClients);
    } else {
      Serial.println("    Status Web    : [BELUM TERKIRIM - Web belum konek!]\n");
    }
  } else if (activePanel == "NONE" && prevActivePanel != "NONE") {
    Serial.println(">>> [PIJAKAN DILEPAS] Standby.\n");
  }
  prevActivePanel = activePanel;

  // 4. Pantauan Live Semua Pad di Serial Monitor setiap 250ms (Bulat tanpa koma)
  if (now - lastSerialPrint >= SERIAL_INTERVAL_MS) {
    lastSerialPrint = now;
    Serial.printf("[LIVE] KIRI:%3dkg | ATAS:%3dkg | BAWAH:%3dkg | KANAN:%3dkg || Aktif: %-5s | Web: %d\n",
                  (int)round(weights[0]),
                  (int)round(weights[1]),
                  (int)round(weights[2]),
                  (int)round(weights[3]),
                  activePanel.c_str(),
                  connectedClients);
  }

  // 5. Kirim JSON ke Web LangkahCeria setiap 15ms (Bilangan bulat tanpa koma)
  if (now - lastWsSend >= WS_INTERVAL_MS) {
    lastWsSend = now;

    int kiriInt  = (int)round(weights[0]);
    int atasInt  = (int)round(weights[1]);
    int bawahInt = (int)round(weights[2]);
    int kananInt = (int)round(weights[3]);

    int leftInt  = (int)round(weights[0] + (weights[1] * 0.5f) + (weights[2] * 0.5f));
    int rightInt = (int)round(weights[3] + (weights[1] * 0.5f) + (weights[2] * 0.5f));
    int totalInt = max((int)round(maxWeight), leftInt + rightInt);

    StaticJsonDocument<256> doc;
    doc["device_id"] = "KS-PAD-01";
    doc["active_panel"] = activePanel;
    doc["pressure_kg"] = totalInt;
    doc["left_kg"] = leftInt;
    doc["right_kg"] = rightInt;
    doc["kiri_kg"]  = kiriInt;
    doc["atas_kg"]  = atasInt;
    doc["bawah_kg"] = bawahInt;
    doc["kanan_kg"] = kananInt;

    String jsonOut;
    serializeJson(doc, jsonOut);
    webSocket.broadcastTXT(jsonOut);
  }

  // 6. Kontrol Kalibrasi per Pad via Serial Monitor
  if (Serial.available() > 0) {
    char cmd = Serial.read();
    switch (cmd) {
      case '1': selectedCalibPad = 0; Serial.println("-> Kalibrasi Pad [KIRI]"); break;
      case '2': selectedCalibPad = 1; Serial.println("-> Kalibrasi Pad [ATAS]"); break;
      case '3': selectedCalibPad = 2; Serial.println("-> Kalibrasi Pad [BAWAH]"); break;
      case '4': selectedCalibPad = 3; Serial.println("-> Kalibrasi Pad [KANAN]"); break;
      case 'w':
        calibration_factors[selectedCalibPad] += 1000;
        scales[selectedCalibPad].set_scale(calibration_factors[selectedCalibPad]);
        Serial.printf("Factor %s: %d\n", PANEL_NAMES[selectedCalibPad].c_str(), (int)round(calibration_factors[selectedCalibPad]));
        break;
      case 's':
        calibration_factors[selectedCalibPad] -= 1000;
        scales[selectedCalibPad].set_scale(calibration_factors[selectedCalibPad]);
        Serial.printf("Factor %s: %d\n", PANEL_NAMES[selectedCalibPad].c_str(), (int)round(calibration_factors[selectedCalibPad]));
        break;
      case 'e':
        calibration_factors[selectedCalibPad] += 100;
        scales[selectedCalibPad].set_scale(calibration_factors[selectedCalibPad]);
        Serial.printf("Factor %s: %d\n", PANEL_NAMES[selectedCalibPad].c_str(), (int)round(calibration_factors[selectedCalibPad]));
        break;
      case 'd':
        calibration_factors[selectedCalibPad] -= 100;
        scales[selectedCalibPad].set_scale(calibration_factors[selectedCalibPad]);
        Serial.printf("Factor %s: %d\n", PANEL_NAMES[selectedCalibPad].c_str(), (int)round(calibration_factors[selectedCalibPad]));
        break;
      case 'i':
        calibration_factors[selectedCalibPad] = -calibration_factors[selectedCalibPad];
        scales[selectedCalibPad].set_scale(calibration_factors[selectedCalibPad]);
        Serial.printf("Invert Factor %s: %d\n", PANEL_NAMES[selectedCalibPad].c_str(), (int)round(calibration_factors[selectedCalibPad]));
        break;
      case 't': performTareAll(); break;
      case 'r': {
        WiFiManager wm;
        clearWiFiAndRestart(wm);
        break;
      }
    }
  }

  delay(1);
}