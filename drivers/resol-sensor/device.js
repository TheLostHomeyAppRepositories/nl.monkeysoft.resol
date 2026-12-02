'use strict';

const { BaseVBusDevice } = require('../../lib/base-device');

class ResolSensorDevice extends BaseVBusDevice {
  async _handleValues(mapped) {
    const m = mapped.get(`measure_temperature.${this.getStoreValue('key')}`);
    if (!m) return;
    // Sensor unplugged: show no value rather than a stale one.
    await this._setThrottled('measure_temperature', m.disconnected ? null : m.value);
  }
}

module.exports = ResolSensorDevice;
