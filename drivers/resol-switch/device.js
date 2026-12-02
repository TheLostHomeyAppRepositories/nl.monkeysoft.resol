'use strict';

const { BaseVBusDevice } = require('../../lib/base-device');

/**
 * Read-only switch fed by a virtual temperature sensor:
 * +999.9 / +999.99 = on, -999.9 / -999.99 = off. Other values leave it unchanged.
 */
class ResolSwitchDevice extends BaseVBusDevice {
  async _handleValues(mapped) {
    const m = mapped.get(`measure_temperature.${this.getStoreValue('key')}`);
    if (!m || m.switchState === undefined) return;
    await this._setThrottled('onoff', m.switchState);
  }
}

module.exports = ResolSwitchDevice;
