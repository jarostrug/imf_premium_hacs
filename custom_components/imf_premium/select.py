"""Select entity for IMF Premium run command."""
from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN, REG_RUN_COMMAND, RUN_COMMAND_OPTIONS
from .coordinator import IMFPremiumCoordinator

# Reverse map: raw value → option name
_VALUE_TO_OPTION = {v: k for k, v in RUN_COMMAND_OPTIONS.items()}


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    coordinator: IMFPremiumCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities([IMFPremiumRunCommandSelect(coordinator, entry)])


class IMFPremiumRunCommandSelect(
    CoordinatorEntity[IMFPremiumCoordinator], SelectEntity
):
    """Select entity to send run commands to the inverter."""

    _attr_has_entity_name = True
    _attr_name = "Run Command"
    _attr_icon = "mdi:pump"
    _attr_options = list(RUN_COMMAND_OPTIONS.keys())

    def __init__(self, coordinator: IMFPremiumCoordinator, entry: ConfigEntry) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{entry.entry_id}_run_command"
        self._attr_device_info = {
            "identifiers": {(DOMAIN, entry.entry_id)},
            "name": entry.title,
            "manufacturer": "IMF",
            "model": "Premium Series",
        }
        self._pending_option: str | None = None

    @property
    def current_option(self) -> str | None:
        """Mirror run status into the select so HA reflects actual inverter state."""
        if self._pending_option is not None:
            return self._pending_option
        if self.coordinator.data is None:
            return None
        status = self.coordinator.data.get("run_status", "")
        if status == "Forward":
            return "Forward"
        if status in ("Standby", "Sleep"):
            return "Stop"
        return None

    async def async_select_option(self, option: str) -> None:
        """Write the chosen command to the inverter."""
        value = RUN_COMMAND_OPTIONS[option]
        ok = await self.coordinator.async_write_register(REG_RUN_COMMAND, value)
        if ok:
            self._pending_option = option
            self.async_write_ha_state()
            # After next coordinator refresh the actual status will override
            await self.coordinator.async_request_refresh()
            self._pending_option = None
