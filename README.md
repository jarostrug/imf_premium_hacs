# IMF Premium Inverter – Home Assistant Integration

Custom HACS integration for the **IMF Premium series inverter** (water pump controller) communicating via **Modbus RTU over RS485**, bridged to TCP using the **USR TCP232-410s** converter.

---

## Hardware setup

```
Home Assistant  ──[LAN]──  USR TCP232-410s  ──[RS485]──  IMF Premium
```

### USR TCP232-410s configuration
Configure the converter in **TCP Server** mode (or TCP Client pointing to HA host):
| Parameter | Value |
|---|---|
| Working mode | TCP Server |
| Local port | 502 (or any free port) |
| Baud rate | must match inverter U3-00 |
| Data bits | 8 |
| Stop bits | 1 |
| Parity | None (or match inverter) |

### Inverter Modbus settings (parameter group U3)
| Parameter | Value | Description |
|---|---|---|
| U3-00 | 6 (19200 baud) | Must match USR converter |
| U3-08 | 0 (Standard protocol) | Use standard Modbus RTU |
| U3-09 | 1 (default) | Slave address |

> **Important:** To allow RS485 control, set **U0-10 = 2** (Communication control) and **U0-13 = 2** (Frequency given by communication).

---

## Installation via HACS

1. In HACS → **Integrations** → three-dot menu → **Custom repositories**
2. Add URL: `https://github.com/your-user/imf-premium-hacs` — Category: **Integration**
3. Install **IMF Premium Inverter**
4. Restart Home Assistant
5. **Settings → Devices & Services → Add Integration → IMF Premium Inverter**

---

## Jak znaleźć poprawny entity_prefix dla karty

HA generuje ID encji automatycznie ze **slugu nazwy urządzenia**, nie z nazwy integracji. Musisz sprawdzić to ręcznie:

1. **Settings → Devices & Services → IMF Premium** → kliknij urządzenie
2. Znajdź dowolną encję np. "Run Status" i kliknij ją
3. Numer ID encji wygląda np. tak: `sensor.pompa_studnia_run_status`
4. Prefiks to część **przed** `_run_status` → w tym przypadku `pompa_studnia`

Wstaw go do konfiguracji karty:
```yaml
- type: custom:imf-premium-card
  entity_prefix: pompa_studnia   # ← to co znalazłeś powyżej
  name: Pompa Studnia
  max_pressure: 10
```

> Jeśli nadałeś urządzeniu nazwę "IMF Premium" (domyślna), prefiks będzie prawdopodobnie `imf_premium`.

---

| Field | Description |
|---|---|
| Device name | Friendly name in HA |
| IP address | IP of your USR TCP232-410s |
| TCP port | Port configured on converter (default 502) |
| Poll interval | How often to read data (seconds, min 2) |
| Modbus slave address | Must match U3-09 in inverter (default 1) |

---

## Entities created

### Sensors (read-only)
| Entity | Unit | Description |
|---|---|---|
| Output Frequency | Hz | Current output frequency |
| Output Current | A | Motor current |
| Bus Voltage | V | DC bus voltage |
| Inverter Temperature | °C | Heatsink temperature |
| Set Pressure | bar | Target pressure setpoint |
| Feedback Pressure | bar | Actual measured pressure |
| Pressure Difference | bar | Set minus feedback |
| Run Status | – | Forward / Reverse / Standby / Fault / Alarm / Sleep |
| Fault Status | – | Active fault code |
| Alarm Status | – | Active alarm (water shortage, pressure) |
| Accumulated Run Time | h | Total motor run hours |
| Accumulated Power-on Time | h | Total inverter energised hours |
| Last / Previous / Oldest Fault | – | Fault history log |

### Controls
| Entity | Description |
|---|---|
| **Run Command** (Select) | Stop / Forward / Reverse / Fault Reset |
| **Frequency Setpoint** (Number 0–100 %) | Output frequency as % of upper limit |

---

## Example automation – stop pump on low pressure alarm

```yaml
alias: Stop pump on water shortage alarm
trigger:
  - platform: state
    entity_id: sensor.imf_premium_alarm_status
    to: "A-01: Water shortage"
action:
  - service: select.select_option
    target:
      entity_id: select.imf_premium_run_command
    data:
      option: Stop
```

---

## Troubleshooting

- **Cannot connect** – verify the converter IP and that it is reachable (`ping` from HA host)
- **No data / unavailable** – check baud rate match between U3-00 and converter; check slave address U3-09
- **Write commands ignored** – verify U0-10 = 2 and U0-13 = 2 in inverter parameters
- **E-27 Communication fault** on inverter display – RS485 wiring issue (check A/B polarity, termination resistor)
