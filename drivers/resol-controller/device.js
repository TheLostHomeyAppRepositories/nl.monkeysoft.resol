'use strict';

const { BaseVBusDevice } = require('../../lib/base-device');
const { parseAliases } = require('../../lib/field-mapper');

// Consecutive packets reporting a sensor as not connected before it is hidden.
const DISCONNECT_PACKETS = 5;

class ResolControllerDevice extends BaseVBusDevice {
  async onInit() {
    this._aliases = parseAliases(this.getSetting('aliases'));
    await super.onInit();
  }

  async _handleValues(mapped) {
    this._missCount = this._missCount || new Map();
    for (const [capId, m] of mapped) {
      if (m.disconnected) {
        await this._handleDisconnected(capId);
        continue;
      }
      this._missCount.delete(capId);
      if (!this.hasCapability(capId)) {
        await this.addCapability(capId).catch((e) => this.error('addCapability', capId, e.message));
        await this.setCapabilityOptions(capId, { title: this._title(m) }).catch(() => {});
      }
      const isFirst = !this._lastSet.has(capId);
      const written = await this._setThrottled(capId, m.value);
      if (written && !isFirst) {
        if (m.boolean) {
          if (m.value) this._trigger('controller_error');
        } else {
          this._trigger('value_changed', { value: m.value, field: this._title(m) }, { field_id: capId });
        }
      }
    }
  }

  /** Remove a sensor capability after several consecutive "not connected" reports. */
  async _handleDisconnected(capId) {
    if (this.getSetting('hide_unconnected') === false) return;
    const n = (this._missCount.get(capId) || 0) + 1;
    this._missCount.set(capId, n);
    if (n < DISCONNECT_PACKETS || !this.hasCapability(capId)) return;
    await this.removeCapability(capId).catch((e) => this.error('removeCapability', capId, e.message));
    this._lastSet.delete(capId);
    this._missCount.delete(capId);
  }

  _title(m) {
    return this._aliases[m.key] || m.title;
  }

  _trigger(id, tokens = {}, state = {}) {
    this.homey.flow.getDeviceTriggerCard(id).trigger(this, tokens, state).catch((e) => this.error(id, e.message));
  }

  _onStale() {
    this._trigger('connection_lost');
  }

  _onRecovered() {
    this._trigger('connection_restored');
  }

  /** For flow autocomplete: dynamic list of this device's measurement capabilities. */
  fieldOptions(query, onlyBases) {
    const q = String(query || '').toLowerCase();
    return this.getCapabilities()
      .filter((id) => id.includes('.') && id !== 'alarm_generic')
      .filter((id) => !onlyBases || onlyBases.includes(id.split('.')[0]))
      .map((id) => ({ id, name: (this.getCapabilityOptions(id) || {}).title || id }))
      .filter((o) => o.name.toLowerCase().includes(q));
  }

  async onSettings({ newSettings, changedKeys }) {
    if (changedKeys.includes('aliases')) {
      this._aliases = parseAliases(newSettings.aliases);
      for (const id of this.getCapabilities()) {
        const key = id.split('.')[1];
        if (key && this._aliases[key]) await this.setCapabilityOptions(id, { title: this._aliases[key] }).catch(() => {});
      }
    }
    this._connectionSettingsChanged(changedKeys);
  }
}

module.exports = ResolControllerDevice;
