# Firmware Karpet Pintar ESP32 (Kinestep / LangkahCeria)

Firmware ini dirancang untuk mencapai **latensi ultra-rendah (< 15 milidetik)** antara karpet sensor dan aplikasi web Kinestep.

## Skema Pinout ESP32 DevKit V1

| Fungsi Karpet | Pin ESP32 | Keterangan |
| :--- | :--- | :--- |
| **Sensor Pad KIRI** | `GPIO 13` | Input Switch / HX711 DOUT |
| **Sensor Pad ATAS** | `GPIO 12` | Input Switch / HX711 DOUT |
| **Sensor Pad BAWAH** | `GPIO 14` | Input Switch / HX711 DOUT |
| **Sensor Pad KANAN** | `GPIO 27` | Input Switch / HX711 DOUT |
| **LED Indikator KIRI** | `GPIO 25` | Output Indikator Pad Kiri |
| **LED Indikator ATAS** | `GPIO 26` | Output Indikator Pad Atas |
| **LED Indikator BAWAH** | `GPIO 33` | Output Indikator Pad Bawah |
| **LED Indikator KANAN** | `GPIO 32` | Output Indikator Pad Kanan |
| **Buzzer Audio** | `GPIO 19` | Suara Feedback Langsung di Alat |

---

## Cara Kerja Dual Mode WiFi (Pasti Konek Tanpa Internet)

1. **Mode Hotspot Mandiri (Access Point)**:
   * Nama WiFi (SSID): `Kinestep-Pad`
   * Password: `kinestep123`
   * Alamat IP: `192.168.4.1`
   * Alamat WebSocket di Web: `ws://192.168.4.1:81`
   * *Keuntungan*: Alat dan laptop/HP bisa langsung tersambung di mana saja tanpa router WiFi luar dan tanpa internet sama sekali!

2. **Mode WiFi Ruangan (Station Mode)**:
   * Menghubungkan ESP32 ke WiFi rumah/klinik.
   * Alamat mDNS: `ws://kinestep.local:81` atau via IP router lokal (misal: `ws://192.168.1.50:81`).

---

## Pustaka (Libraries) yang Dibutuhkan di Arduino IDE:
1. `WebSockets` by Markus Sattler
2. `ArduinoJson` (v6 / v7) by Benoît Blanchon
