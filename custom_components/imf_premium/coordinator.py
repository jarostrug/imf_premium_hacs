"""Data update coordinator for IMF Premium Inverter."""
from __future__ import annotations

import logging
from datetime import timedelta

from pymodbus.client import AsyncModbusTcpClient
from pymodbus.exceptions import ModbusException

from homeassistant.core import HomeAssistant
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import (
    DOMAIN,
    MONITOR_BATCH,
    REG_RUN_STATUS,
    REG_FAULT_STATUS,
    RUN_STATUS_MAP,
    FAULT_MAP,
    ALARM_MAP,
)

_LOGGER = logging.getLogger(__name__)


class IMFPremiumCoordinator(DataUpdateCoordinator):
    """Coordinator that polls the inverter via Modbus TCP."""

    def __init__(
        self,
        hass: HomeAssistant,
        host: str,
        port: int,
        slave_id: int,
        scan_interval: int,
    ) -> None:
        super().__init__(
            hass,
            _LOGGER,
            name=DOMAIN,
            update_interval=timedelta(seconds=scan_interval),
        )
        self.host = host
        self.port = port
        self.slave_id = slave_id
        self._client: AsyncModbusTcpClient | None = None

    # ------------------------------------------------------------------
    # Connection helpers
    # ------------------------------------------------------------------

    async def _get_client(self) -> AsyncModbusTcpClient:
        """Return a connected Modbus TCP client (create / reconnect if needed)."""
        if self._client is None or not self._client.connected:
            self._client = AsyncModbusTcpClient(self.host, port=self.port)
            connected = await self._client.connect()
            if not connected:
                raise UpdateFailed(
                    f"Cannot connect to IMF Premium at {self.host}:{self.port}"
                )
        return self._client

    async def async_close(self) -> None:
        """Close the Modbus TCP connection."""
        if self._client and self._client.connected:
            self._client.close()
            self._client = None

    # ------------------------------------------------------------------
    # Main poll
    # ------------------------------------------------------------------

    async def _async_update_data(self) -> dict:
        """Fetch all data from the inverter in 3 register reads."""
        try:
            client = await self._get_client()
            data: dict = {}

            # --- Batch 1: monitoring parameters d-00 … d-22 (23 registers) ---
            start, count = MONITOR_BATCH
            result = await client.read_holding_registers(
                start, count, slave=self.slave_id
            )
            if result.isError():
                raise UpdateFailed(f"Modbus error reading monitoring registers: {result}")

            regs = result.registers
            data["output_frequency"]   = regs[0x00] * 0.1   # Hz
            data["output_current"]     = regs[0x01] * 0.1   # A
            data["bus_voltage"]        = regs[0x02]          # V
            data["temperature"]        = regs[0x03] * 0.1   # °C
            data["pressure_diff"]      = regs[0x04] * 0.1   # Bar
            data["set_pressure"]       = regs[0x05] * 0.1   # Bar
            data["feedback_pressure"]  = regs[0x06] * 0.1   # Bar
            data["set_speed"]          = regs[0x07]          # rpm or %
            data["run_time"]           = regs[0x08]          # h
            data["power_on_time"]      = regs[0x09]          # h
            data["voltage_input"]      = regs[0x0A]          # V
            data["current_input"]      = regs[0x0B]          # mA
            data["di_input"]           = regs[0x0C]          # bitmask
            data["fault_1"]            = FAULT_MAP.get(regs[0x0D], f"Unknown ({regs[0x0D]:#04x})")
            data["fault_2"]            = FAULT_MAP.get(regs[0x0E], f"Unknown ({regs[0x0E]:#04x})")
            data["fault_3"]            = FAULT_MAP.get(regs[0x0F], f"Unknown ({regs[0x0F]:#04x})")
            data["fault_frequency"]    = regs[0x10] * 0.1   # Hz
            data["fault_current"]      = regs[0x11] * 0.1   # A
            data["fault_voltage"]      = regs[0x12]          # V
            data["fault_temp"]         = regs[0x13] * 0.1   # °C
            data["fault_time"]         = regs[0x14]          # h
            data["fault_pressure"]     = regs[0x15] * 0.1   # Bar
            data["alarm_status"]       = ALARM_MAP.get(regs[0x16], f"Unknown ({regs[0x16]:#04x})")

            # --- Read 2: run status (3000H) ---
            result2 = await client.read_holding_registers(
                REG_RUN_STATUS, 1, slave=self.slave_id
            )
            if result2.isError():
                raise UpdateFailed(f"Modbus error reading run status: {result2}")
            raw_status = result2.registers[0]
            data["run_status"] = RUN_STATUS_MAP.get(raw_status, f"Unknown ({raw_status:#04x})")
            data["run_status_raw"] = raw_status

            # --- Read 3: fault status (5000H) ---
            result3 = await client.read_holding_registers(
                REG_FAULT_STATUS, 1, slave=self.slave_id
            )
            if result3.isError():
                raise UpdateFailed(f"Modbus error reading fault status: {result3}")
            raw_fault = result3.registers[0]
            data["fault_status"] = FAULT_MAP.get(raw_fault, f"Unknown ({raw_fault:#04x})")

            return data

        except ModbusException as err:
            self._client = None  # force reconnect next cycle
            raise UpdateFailed(f"Modbus communication error: {err}") from err

    # ------------------------------------------------------------------
    # Write helpers (called from select / number entities)
    # ------------------------------------------------------------------

    async def async_write_register(self, address: int, value: int) -> bool:
        """Write a single holding register. Returns True on success."""
        try:
            client = await self._get_client()
            result = await client.write_register(address, value, slave=self.slave_id)
            if result.isError():
                _LOGGER.error("Error writing register 0x%04X = %d: %s", address, value, result)
                return False
            return True
        except ModbusException as err:
            _LOGGER.error("Modbus write exception (0x%04X = %d): %s", address, value, err)
            self._client = None
            return False
