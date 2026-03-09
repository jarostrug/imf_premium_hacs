"""Number entity for IMF Premium — target pressure setpoint (U0-00)."""
from __future__ import annotations

from homeassistant.components.number import NumberEntity, NumberMode
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.restore_state import RestoreEntity
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN, REG_PRESSURE_SETPOINT_RAM
from .coordinator import IMFPremiumCoordinator

UNIT_BAR = "bar"


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    coordinator: IMFPremiumCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities([IMFPremiumPressureSetpoint(coordinator, entry)])


class IMFPremiumPressureSetpoint(
    CoordinatorEntity[IMFPremiumCoordinator], NumberEntity, RestoreEntity
):
    """
    Target pressure setpoint (U0-00).

    Protocol note (doc p.5):
      - Address 0x0000 (prefix 00 YZ) writes to RAM only — no EEPROM wear.
      - Address 0xF000 (prefix FX YZ) writes to EEPROM — survives power cycle.
    We write to RAM (0x0000) on every change to avoid EEPROM wear cycles.
    Raw register value = Bar * 10  (e.g. 3.5 Bar -> raw 35).
    """

    _attr_has_entity_name = True
    _attr_name = "Target Pressure"
    _attr_icon = "mdi:gauge"
    _attr_native_min_value = 0.5
    _attr_native_max_value = 60.0
    _attr_native_step = 0.1
    _attr_native_unit_of_measurement = UNIT_BAR
    _attr_mode = NumberMode.SLIDER

    def __init__(self, coordinator: IMFPremiumCoordinator, entry: ConfigEntry) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{entry.entry_id}_pressure_setpoint"
        self._attr_device_info = {
            "identifiers": {(DOMAIN, entry.entry_id)},
            "name": entry.title,
            "manufacturer": "IMF",
            "model": "Premium Series",
        }
        self._current_value: float = 3.0

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        last_state = await self.async_get_last_state()
        if last_state and last_state.state not in (None, "unknown", "unavailable"):
            try:
                self._current_value = float(last_state.state)
            except ValueError:
                pass

    @property
    def native_value(self) -> float:
        """Mirror the inverter's reported set pressure when available."""
        if self.coordinator.data:
            val = self.coordinator.data.get("set_pressure")
            if val is not None and val > 0:
                return round(val, 1)
        return self._current_value

    async def async_set_native_value(self, value: float) -> None:
        """Send pressure setpoint to inverter. RAM write (0x0000), raw = Bar * 10."""
        raw = int(round(value * 10))
        raw = max(5, min(600, raw))  # safety clamp: 0.5–60 Bar
        ok = await self.coordinator.async_write_register(REG_PRESSURE_SETPOINT_RAM, raw)
        if ok:
            self._current_value = value
            self.async_write_ha_state()
