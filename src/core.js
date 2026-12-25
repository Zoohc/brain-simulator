// core.js — ties the engine and systems together and advances simulated time
(function (NS) {
  'use strict';
  class Core {
    constructor(data, opt) {
      opt = opt || {};
      this.data = data;
      this.e = new NS.Engine(data, opt);
      this.sys = new NS.Systems(this.e, data, opt);
      this.slowEvery = Math.round(this.sys.slowDt / this.e.dt); this.k = 0;
      this.onSlow = null;
    }
    step() {
      const e = this.e;
      e.applyQueued(); e.step();
      if (++this.k >= this.slowEvery) { this.k = 0; this.sys.tick(); if (this.onSlow) this.onSlow(); }
    }
    advance(sec) { const n = Math.round(sec / this.e.dt); for (let i = 0; i < n; i++) this.step(); }
    get t() { return this.e.t; }
  }
  NS.Core = Core;
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
