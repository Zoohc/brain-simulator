// brain.js — assembles the whole simulated brain
(function (NS) {
  'use strict';
  class Brain {
    constructor(data, opt) {
      opt = opt || {};
      NS._data = data;
      this.core = new NS.Core(data, opt);
      this.mem = new NS.Memory({ seed: (opt.seed || 1) + 100 });
      this.mind = new NS.Mind(this.core, this.mem, opt);
      this.innate = this.mind.teachInnate(NS.CURRICULUM);
      this.core.onSlow = () => this.mind.update();
      this.mind.birth = this.core.t;
    }
    advance(sec) { this.core.advance(sec); }
    get t() { return this.core.t; }
  }
  NS.Brain = Brain;
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
