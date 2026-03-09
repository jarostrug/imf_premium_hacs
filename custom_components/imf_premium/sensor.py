"""Sensor entities for IMF Premium Inverter."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
    SensorStateClass,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import (
    UnitOfElectricCurrent,
    UnitOfElectricPotential,
    UnitOfFrequency,
    UnitOfTemperature,
    UnitOfTime,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import IMFPremiumCoordinator

UNIT_BAR = "bar"
UNIT_HZ = UnitOfFrequency.HERTZ


@dataclass
class IMFSensorDescription(SensorEntityDescription):
    """Extended description with coordinator data key."""
    data_key: str = ""
    scale: float = 1.0


SENSOR_DESCRIPTIONS: tuple[IMFSensorDescription, ...] = (
    # -- Operational --
    IMFSensorDescription(
        key="output_frequency",
        data_key="output_frequency",
        name="Output Frequency",
        native_unit_of_measurement=UNIT_HZ,
        device_class=SensorDeviceClass.FREQUENCY,
        state_class=SensorStateClass.MEASUREMENT,
        icon="mdi:sine-wave",
    ),
    IMFSensorDescription(
        key="output_current",
        data_key="output_current",
        name="Output Current",
        native_unit_of_measurement=UnitOfElectricCurrent.AMPERE,
        device_class=SensorDeviceClass.CURRENT,
        state_class=SensorStateClass.MEASUREMENT,
        icon="mdi:current-ac",
    ),
    IMFSensorDescription(
        key="bus_voltage",
        data_key="bus_voltage",
        name="Bus Voltage",
        native_unit_of_measurement=UnitOfElectricPotential.VOLT,
        device_class=SensorDeviceClass.VOLTAGE,
        state_class=SensorStateClass.MEASUREMENT,
        icon="mdi:lightning-bolt",
    ),
    IMFSensorDescription(
        key="temperature",
        data_key="temperature",
        name="Inverter Temperature",
        native_unit_of_measurement=UnitOfTemperature.CELSIUS,
        device_class=SensorDeviceClass.TEMPERATURE,
        state_class=SensorStateClass.MEASUREMENT,
        icon="mdi:thermometer",
    ),
    # -- Pressure --
    IMFSensorDescription(
        key="set_pressure",
        data_key="set_pressure",
        name="Set Pressure",
        native_unit_of_measurement=UNIT_BAR,
        device_class=SensorDeviceClass.PRESSURE,
        state_class=SensorStateClass.MEASUREMENT,
        icon="mdi:gauge",
    ),
    IMFSensorDescription(
        key="feedback_pressure",
        data_key="feedback_pressure",
        name="Feedback Pressure",
        native_unit_of_measurement=UNIT_BAR,
        device_class=SensorDeviceClass.PRESSURE,
        state_class=SensorStateClass.MEASUREMENT,
        icon="mdi:gauge",
    ),
    IMFSensorDescription(
        key="pressure_diff",
        data_key="pressure_diff",
        name="Pressure Difference",
        native_unit_of_measurement=UNIT_BAR,
        device_class=SensorDeviceClass.PRESSURE,
        state_class=SensorStateClass.MEASUREMENT,
        icon="mdi:gauge-low",
    ),
    # -- Status --
    IMFSensorDescription(
        key="run_status",
        data_key="run_status",
        name="Run Status",
        icon="mdi:pump",
    ),
    IMFSensorDescription(
        key="fault_status",
        data_key="fault_status",
        name="Fault Status",
        icon="mdi:alert-circle",
    ),
    IMFSensorDescription(
        key="alarm_status",
        data_key="alarm_status",
        name="Alarm Status",
        icon="mdi:bell-alert",
    ),
    # -- Counters --
    IMFSensorDescription(
        key="run_time",
        data_key="run_time",
        name="Accumulated Run Time",
        native_unit_of_measurement=UnitOfTime.HOURS,
        device_class=SensorDeviceClass.DURATION,
        state_class=SensorStateClass.TOTAL_INCREASING,
        icon="mdi:timer-outline",
    ),
    IMFSensorDescription(
        key="power_on_time",
        data_key="power_on_time",
        name="Accumulated Power-on Time",
        native_unit_of_measurement=UnitOfTime.HOURS,
        device_class=SensorDeviceClass.DURATION,
        state_class=SensorStateClass.TOTAL_INCREASING,
        icon="mdi:timer",
    ),
    # -- Fault history --
    IMFSensorDescription(
        key="fault_1",
        data_key="fault_1",
        name="Last Fault",
        icon="mdi:history",
    ),
    IMFSensorDescription(
        key="fault_2",
        data_key="fault_2",
        name="Previous Fault",
        icon="mdi:history",
    ),
    IMFSensorDescription(
        key="fault_3",
        data_key="fault_3",
        name="Oldest Fault",
        icon="mdi:history",
    ),
)


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    """Set up sensor entities from a config entry."""
    coordinator: IMFPremiumCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities(
        IMFPremiumSensor(coordinator, entry, desc) for desc in SENSOR_DESCRIPTIONS
    )


class IMFPremiumSensor(CoordinatorEntity[IMFPremiumCoordinator], SensorEntity):
    """A sensor entity sourced from the coordinator data."""

    entity_description: IMFSensorDescription
    _attr_has_entity_name = True

    def __init__(
        self,
        coordinator: IMFPremiumCoordinator,
        entry: ConfigEntry,
        description: IMFSensorDescription,
    ) -> None:
        super().__init__(coordinator)
        self.entity_description = description
        self._attr_unique_id = f"{entry.entry_id}_{description.key}"
        self._attr_device_info = {
            "identifiers": {(DOMAIN, entry.entry_id)},
            "name": entry.title,
            "manufacturer": "IMF",
            "model": "Premium Series",
        }

    @property
    def native_value(self) -> Any:
        if self.coordinator.data is None:
            return None
        val = self.coordinator.data.get(self.entity_description.data_key)
        if val is None:
            return None
        # Round floats to 1 decimal for display
        if isinstance(val, float):
            return round(val, 1)
        return val
