"""Constants for IMF Premium Inverter integration."""

DOMAIN = "imf_premium"
DEFAULT_PORT = 502
DEFAULT_SLAVE_ID = 1
DEFAULT_SCAN_INTERVAL = 10  # seconds
DEFAULT_NAME = "IMF Premium"

# ---------------------------------------------------------------------------
# Modbus register addresses (raw frame addresses, 0-based as per protocol doc)
# ---------------------------------------------------------------------------

# Monitoring parameters (read only, FC=03)
REG_OUTPUT_FREQUENCY    = 0x1000  # d-00  0.0–999 Hz  (raw * 0.1)
REG_OUTPUT_CURRENT      = 0x1001  # d-01  0.0–999 A   (raw * 0.1)
REG_BUS_VOLTAGE         = 0x1002  # d-02  0–999 V
REG_TEMPERATURE         = 0x1003  # d-03  0.0–99.9 °C (raw * 0.1)
REG_PRESSURE_DIFF       = 0x1004  # d-04  set-feedback pressure diff
REG_SET_PRESSURE        = 0x1005  # d-05  0.0–99 Bar  (raw * 0.1)
REG_FEEDBACK_PRESSURE   = 0x1006  # d-06  0.0–99 Bar  (raw * 0.1)
REG_SET_SPEED           = 0x1007  # d-07  set speed
REG_RUN_TIME            = 0x1008  # d-08  accumulated running time (h)
REG_POWER_ON_TIME       = 0x1009  # d-09  accumulated power-on time (h)
REG_VOLTAGE_INPUT       = 0x100A  # d-10  V input voltage
REG_CURRENT_INPUT       = 0x100B  # d-11  C current input (mA)
REG_DI_INPUT            = 0x100C  # d-12  DI digital inputs
REG_FAULT_1             = 0x100D  # d-13  first fault type
REG_FAULT_2             = 0x100E  # d-14  second fault type
REG_FAULT_3             = 0x100F  # d-15  third fault type
REG_FAULT_FREQUENCY     = 0x1010  # d-16  frequency at fault
REG_FAULT_CURRENT       = 0x1011  # d-17  current at fault
REG_FAULT_VOLTAGE       = 0x1012  # d-18  bus voltage at fault
REG_FAULT_TEMP          = 0x1013  # d-19  temp at fault
REG_FAULT_TIME          = 0x1014  # d-20  fault time
REG_FAULT_PRESSURE      = 0x1015  # d-21  feedback pressure at fault
REG_ALARM_STATUS        = 0x1016  # d-22  alarm status

# Control registers (write, FC=06)
REG_RUN_COMMAND         = 0x2000

# Status registers (read, FC=03)
REG_RUN_STATUS          = 0x3000

# Setpoint registers (write, FC=06)
REG_FREQ_SETPOINT       = 0x4000  # 0-10000 = 0-100% of upper limit freq (kept for reference)
# U0-00 Target Pressure Setting: write to 0x0000 = RAM only (no EEPROM wear)
# write to 0xF000 = stored in EEPROM
# Raw value = Bar * 10  (e.g. 3.5 Bar -> 35)
REG_PRESSURE_SETPOINT_RAM   = 0x0000  # RAM-only write, no EEPROM wear
REG_PRESSURE_SETPOINT_EEP   = 0xF000  # persisted to EEPROM

# Fault register (read, FC=03)
REG_FAULT_STATUS        = 0x5000

# Read batches: [start_address, count]
# Batch 1 covers d-00 → d-22 (0x1000 → 0x1016, 23 registers)
MONITOR_BATCH = (REG_OUTPUT_FREQUENCY, 23)

# ---------------------------------------------------------------------------
# Run command values  (write to REG_RUN_COMMAND)
# NOTE: Reverse intentionally excluded — reverse rotation destroys pump impeller
# ---------------------------------------------------------------------------
CMD_STOP    = 0x0000
CMD_FORWARD = 0x0001
CMD_RESET   = 0x0003

RUN_COMMAND_OPTIONS = {
    "Stop":        CMD_STOP,
    "Forward":     CMD_FORWARD,
    "Fault Reset": CMD_RESET,
}

# ---------------------------------------------------------------------------
# Run status map  (read from REG_RUN_STATUS)
# ---------------------------------------------------------------------------
RUN_STATUS_MAP = {
    0x0001: "Forward",
    0x0002: "Reverse",
    0x0003: "Standby",
    0x0004: "Fault",
    0x0005: "Alarm",
    0x0006: "Sleep",
}

# ---------------------------------------------------------------------------
# Fault code map  (read from REG_FAULT_STATUS / d-13..d-15)
# ---------------------------------------------------------------------------
FAULT_MAP = {
    0x0000: "No fault",
    0x0001: "E-01: Output short circuit",
    0x0002: "E-02: Overcurrent on deceleration",
    0x0003: "E-03: Overcurrent on acceleration",
    0x0004: "E-04: Overcurrent on running",
    0x0005: "E-05: Overcurrent (software)",
    0x0006: "E-06: Internal fault",
    0x0007: "E-07: Grounding fault",
    0x0008: "E-08: Overvoltage on deceleration",
    0x0009: "E-09: Overvoltage on running",
    0x000A: "E-10: Overvoltage on acceleration",
    0x000B: "E-11",
    0x000C: "E-12",
    0x000D: "E-13",
    0x000E: "E-14: Lack of voltage",
    0x000F: "E-15: Inverter overload",
    0x0010: "E-16: Motor overload",
    0x0011: "E-17: Current fault",
    0x0012: "E-18: Lack of voltage on running",
    0x0013: "E-19: Terminal open",
    0x0014: "E-20: Terminal closed",
    0x0015: "E-21: Inverter overheat",
    0x0016: "E-22: Output phase loss",
    0x0017: "E-23: Input phase loss",
    0x0018: "E-24: Storage fault",
    0x0019: "E-25: Timeout",
    0x001A: "E-26: Sensor broken",
    0x001B: "E-27: Communication fault",
    0x001C: "E-28: Interference",
}

# ---------------------------------------------------------------------------
# Alarm status map  (REG_ALARM_STATUS / d-22)
# ---------------------------------------------------------------------------
ALARM_MAP = {
    0x0000: "No alarm",
    0x0001: "A-01: Water shortage",
    0x0002: "A-02: High pressure",
    0x0003: "A-03: Low pressure",
    0x0004: "A-04: Low current",
}
