/**
 * IMF Premium Inverter Card  – Home Assistant Lovelace
 *
 * Compatibility fixes vs previous version:
 *  1. NO Google Fonts @import  — uses HA theme vars + safe system font stack
 *  2. entity_prefix note       — must match HA-generated device slug (see README)
 *  3. range track fill         — driven by JS, no CSS custom-property-in-background hack
 *  4. getConfigElement removed — prevented crash on undefined editor element
 *  5. _num null guard          — checks !== null, not > 0  (allows 0.0 bar reading)
 *  6. _sendPressure returns bool — confirm bar stays open if write fails
 */

const STYLES = `
  :host { display: block; }

  .card {
    --bg:    #0b0f14;
    --panel: #111720;
    --brd:   #1e2d3d;
    --acc:   #00c8ff;
    --grn:   #00e676;
    --amb:   #ffab00;
    --red:   #ff3d3d;
    --dim:   #3a5068;
    --txt:   #cdd9e5;
    --mut:   #546e7a;
    --fmono: 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
    --fui:   var(--primary-font-family, system-ui, -apple-system, sans-serif);

    background: var(--bg);
    border: 1px solid var(--brd);
    border-radius: 12px;
    overflow: hidden;
    font-family: var(--fui);
    color: var(--txt);
    box-shadow: 0 4px 32px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.04);
  }

  /* Header */
  .hdr {
    display:flex; align-items:center; justify-content:space-between;
    padding:14px 20px 12px;
    border-bottom:1px solid var(--brd);
    background:linear-gradient(135deg,#0f1922,#0b0f14);
  }
  .hdr-l { display:flex; align-items:center; gap:12px; }
  .hdr-ico {
    width:36px; height:36px; border-radius:8px; flex-shrink:0;
    background:linear-gradient(135deg,#0d2137,#1a3d5c);
    border:1px solid var(--acc);
    display:flex; align-items:center; justify-content:center;
    box-shadow:0 0 12px rgba(0,200,255,.2);
  }
  .hdr-ico svg { width:20px; height:20px; fill:var(--acc); }
  .hdr-name { font-size:15px; font-weight:600; letter-spacing:.04em; }
  .hdr-sub  { font-size:10px; color:var(--mut); font-family:var(--fmono); letter-spacing:.1em; margin-top:2px; }

  /* Status badge */
  .badge {
    display:flex; align-items:center; gap:7px;
    padding:5px 12px; border-radius:20px;
    border:1px solid transparent;
    font-family:var(--fmono); font-size:10px; font-weight:700;
    letter-spacing:.12em; text-transform:uppercase;
    transition:all .4s;
  }
  .led { width:7px; height:7px; border-radius:50%; flex-shrink:0; }

  .badge.forward { border-color:rgba(0,230,118,.35);  color:var(--grn); background:rgba(0,230,118,.07); }
  .badge.forward .led { background:var(--grn); box-shadow:0 0 6px var(--grn); animation:pulse 2s ease-in-out infinite; }
  .badge.standby { border-color:rgba(255,171,0,.35);  color:var(--amb); background:rgba(255,171,0,.07); }
  .badge.standby .led { background:var(--amb); box-shadow:0 0 6px var(--amb); }
  .badge.fault,
  .badge.alarm   { border-color:rgba(255,61,61,.35);  color:var(--red); background:rgba(255,61,61,.07); }
  .badge.fault .led,
  .badge.alarm .led  { background:var(--red); box-shadow:0 0 6px var(--red); animation:blink .65s step-end infinite; }
  .badge.sleep,
  .badge.offline { border-color:rgba(58,80,104,.5);   color:var(--mut); background:rgba(58,80,104,.1); }
  .badge.sleep .led,
  .badge.offline .led { background:var(--dim); }

  @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.25} }
  @keyframes blink  { 0%,100%{opacity:1} 50%{opacity:0}  }

  /* Body */
  .body { padding:18px 20px 14px; display:flex; flex-direction:column; gap:16px; }

  /* Fault/Alarm banner */
  .banner {
    display:none; align-items:center; gap:8px;
    border-radius:8px; padding:9px 12px;
    font-size:11px; font-weight:700; letter-spacing:.04em;
  }
  .banner.fault { display:flex; background:rgba(255,61,61,.08); border:1px solid rgba(255,61,61,.3); color:var(--red); }
  .banner.alarm { display:flex; background:rgba(255,171,0,.08); border:1px solid rgba(255,171,0,.3); color:var(--amb); }

  /* Pressure gauges */
  .prow { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .gbox {
    background:var(--panel); border:1px solid var(--brd);
    border-radius:10px; padding:14px 14px 10px;
    display:flex; flex-direction:column; align-items:center;
    position:relative; overflow:hidden;
  }
  .gbox::before {
    content:''; position:absolute; top:0; left:0; right:0; height:2px; opacity:.5;
  }
  .gbox.sp::before { background:linear-gradient(90deg,transparent,var(--acc),transparent); }
  .gbox.fb::before { background:linear-gradient(90deg,transparent,var(--grn),transparent); }
  .glbl { font-size:9px; font-weight:700; letter-spacing:.15em; text-transform:uppercase; color:var(--mut); margin-bottom:8px; }
  .gsvg { width:90px; height:58px; overflow:visible; }
  .gtrk { fill:none; stroke:var(--brd); stroke-width:6; stroke-linecap:round; }
  .gfil { fill:none; stroke-width:6; stroke-linecap:round; transition:stroke-dashoffset .7s cubic-bezier(.4,0,.2,1); }
  .gbox.sp .gfil { stroke:var(--acc); }
  .gbox.fb .gfil { stroke:var(--grn); }
  .gval  { font-family:var(--fmono); font-size:18px; fill:var(--txt); text-anchor:middle; }
  .gunit { font-size:9px; fill:var(--mut); text-anchor:middle; letter-spacing:.1em; }

  /* Metric tiles */
  .mrow { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
  .mbox {
    background:var(--panel); border:1px solid var(--brd);
    border-radius:8px; padding:10px 8px 8px;
    display:flex; flex-direction:column; align-items:center; gap:4px;
  }
  .mico { font-size:14px; line-height:1; }
  .mval { font-family:var(--fmono); font-size:15px; color:var(--txt); line-height:1; }
  .mlbl { font-size:9px; color:var(--mut); letter-spacing:.08em; text-transform:uppercase; text-align:center; }

  /* Divider */
  .div { height:1px; background:var(--brd); margin:0 -20px; }

  /* Pressure setpoint */
  .pset {
    background:var(--panel); border:1px solid var(--brd);
    border-radius:10px; padding:12px 14px;
    transition:border-color .3s, box-shadow .3s;
  }
  .pset.pending { border-color:var(--amb); box-shadow:0 0 0 1px rgba(255,171,0,.12); }
  .pset-hdr { display:flex; justify-content:space-between; align-items:baseline; margin-bottom:10px; }
  .pset-ttl { font-size:10px; font-weight:700; letter-spacing:.15em; text-transform:uppercase; color:var(--mut); }
  .pset-rdout { font-family:var(--fmono); font-size:16px; color:var(--acc); transition:color .25s; }
  .pset-rdout span { font-size:10px; color:var(--mut); margin-left:3px; }
  .pset-rdout.changed { color:var(--amb); }

  input[type=range] {
    -webkit-appearance:none; appearance:none;
    width:100%; height:4px; border-radius:2px; outline:none; cursor:pointer;
  }
  input[type=range]::-webkit-slider-thumb {
    -webkit-appearance:none;
    width:18px; height:18px; border-radius:50%;
    background:var(--acc); box-shadow:0 0 8px rgba(0,200,255,.55);
    border:2px solid #0b0f14; cursor:pointer; transition:transform .15s;
  }
  input[type=range]::-webkit-slider-thumb:hover  { transform:scale(1.1); }
  input[type=range]::-webkit-slider-thumb:active { transform:scale(1.25); }
  input[type=range]::-moz-range-thumb {
    width:16px; height:16px; border-radius:50%;
    background:var(--acc); border:2px solid #0b0f14; cursor:pointer;
  }
  .sticks { display:flex; justify-content:space-between; margin-top:6px; }
  .sticks span { font-family:var(--fmono); font-size:8px; color:var(--dim); }

  /* Confirm bar */
  .cbar {
    display:flex; gap:8px; align-items:center;
    margin-top:10px; overflow:hidden;
    max-height:0; opacity:0;
    transition:max-height .3s ease, opacity .25s ease;
  }
  .cbar.vis { max-height:48px; opacity:1; }
  .cbar-lbl { flex:1; font-size:10px; color:var(--amb); font-family:var(--fmono); letter-spacing:.05em; }
  .btn-apply {
    padding:6px 14px; border-radius:6px;
    border:1px solid var(--amb); background:rgba(255,171,0,.12);
    color:var(--amb); font-family:var(--fui);
    font-size:11px; font-weight:700; letter-spacing:.1em; text-transform:uppercase;
    cursor:pointer; transition:all .2s;
  }
  .btn-apply:hover  { background:rgba(255,171,0,.22); }
  .btn-apply:active { transform:scale(.95); }
  .btn-cancel {
    padding:6px 10px; border-radius:6px;
    border:1px solid var(--brd); background:transparent;
    color:var(--mut); font-family:var(--fui); font-size:11px;
    cursor:pointer; transition:all .2s;
  }
  .btn-cancel:hover { border-color:var(--mut); color:var(--txt); }

  /* Control buttons */
  .crow { display:flex; gap:10px; }
  .cbtn {
    flex:1; padding:10px 6px; border-radius:8px;
    border:1px solid var(--brd); background:var(--panel); color:var(--txt);
    font-family:var(--fui); font-size:11px; font-weight:700;
    letter-spacing:.1em; text-transform:uppercase;
    cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:5px;
    transition:all .2s; -webkit-tap-highlight-color:transparent;
  }
  .cbtn:hover  { border-color:var(--acc); background:rgba(0,200,255,.08); color:var(--acc); }
  .cbtn:active { transform:scale(.95); }
  .cbtn.on     { border-color:var(--grn); background:rgba(0,230,118,.1);  color:var(--grn); box-shadow:0 0 12px rgba(0,230,118,.12); }
  .cbtn.danger { border-color:rgba(255,61,61,.3); }
  .cbtn.danger:hover { border-color:var(--red); background:rgba(255,61,61,.1); color:var(--red); }
  .cico { font-size:18px; line-height:1; }

  /* Runtime row */
  .rtrow { display:flex; justify-content:space-between; align-items:center; }
  .rti   { display:flex; flex-direction:column; align-items:center; gap:2px; }
  .rtv   { font-family:var(--fmono); font-size:13px; color:var(--txt); }
  .rtl   { font-size:9px; color:var(--mut); text-transform:uppercase; letter-spacing:.08em; }
  .rtsep { width:1px; height:28px; background:var(--brd); }

  /* Footer */
  .ftr {
    border-top:1px solid var(--brd); padding:8px 20px;
    display:flex; justify-content:space-between; align-items:center;
  }
  .fts { font-family:var(--fmono); font-size:9px; color:var(--dim); letter-spacing:.06em; }
  .fid { font-family:var(--fmono); font-size:9px; color:var(--dim); }
`;

const ARC = Math.PI * 36; // semicircle r=36 → half circumference ≈ 113.1

class ImfPremiumCard extends HTMLElement {

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._pendingPressure   = null;
    this._confirmedPressure = null;
  }

  /* ── Card API ─────────────────────────────────────── */

  setConfig(cfg) {
    if (!cfg.entity_prefix) throw new Error('[IMF Premium Card] entity_prefix is required');
    this._cfg = {
      name:          cfg.name          || 'IMF Premium',
      entity_prefix: cfg.entity_prefix,
      max_pressure:  cfg.max_pressure  || 10,
    };
    this._build();
  }

  set hass(hass) {
    this._hass = hass;
    this._refresh();
  }

  getCardSize() { return 7; }

  // NOTE: getConfigElement() intentionally omitted.
  // Defining it requires a registered custom editor element.
  // Without it HA falls back gracefully to YAML-only editing.

  static getStubConfig() {
    return {
      entity_prefix: 'imf_premium',
      name: 'IMF Premium',
      max_pressure: 10,
    };
  }

  /* ── Entity helpers ───────────────────────────────── */

  _state(suffix) {
    // Entities created by the integration are under domain sensor/select/number
    // with IDs like sensor.<entity_prefix>_<suffix>
    return this._hass?.states[`sensor.${this._cfg.entity_prefix}_${suffix}`] ?? null;
  }

  _str(suffix, fb = '—') {
    return this._state(suffix)?.state ?? fb;
  }

  /** Returns number or fb (default 0). Pass null as fb to detect missing. */
  _num(suffix, fb = 0) {
    const raw = this._state(suffix)?.state;
    if (raw == null) return fb;
    const v = parseFloat(raw);
    return isNaN(v) ? fb : v;
  }

  /* ── Build DOM ────────────────────────────────────── */

  _build() {
    const { name, max_pressure: maxP } = this._cfg;
    const ticks = [0.5, maxP * 0.25, maxP * 0.5, maxP * 0.75, maxP]
      .map(v => `<span>${parseFloat(v).toFixed(1)}</span>`).join('');
    const arc = ARC.toFixed(2);

    this.shadowRoot.innerHTML = `
      <style>${STYLES}</style>
      <ha-card class="card">

        <div class="hdr">
          <div class="hdr-l">
            <div class="hdr-ico">
              <svg viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10
                         10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"/>
              </svg>
            </div>
            <div>
              <div class="hdr-name">${name}</div>
              <div class="hdr-sub">IMF PREMIUM &middot; MODBUS RTU</div>
            </div>
          </div>
          <div class="badge offline" id="badge">
            <div class="led"></div>
            <span id="badge-txt">OFFLINE</span>
          </div>
        </div>

        <div class="body">

          <div class="banner" id="banner">
            <span>&#9888;</span><span id="banner-txt"></span>
          </div>

          <div class="prow">
            <div class="gbox sp">
              <div class="glbl">Set Pressure</div>
              <svg class="gsvg" viewBox="0 0 90 58">
                <path class="gtrk" d="M9,50 A36,36 0 0,1 81,50" stroke-dasharray="999"/>
                <path class="gfil" id="g-sp" d="M9,50 A36,36 0 0,1 81,50"
                  stroke-dasharray="${arc} ${arc}" stroke-dashoffset="${arc}"/>
                <text class="gval"  id="gv-sp" x="45" y="47">&#8212;</text>
                <text class="gunit" x="45" y="57">BAR</text>
              </svg>
            </div>
            <div class="gbox fb">
              <div class="glbl">Feedback Pressure</div>
              <svg class="gsvg" viewBox="0 0 90 58">
                <path class="gtrk" d="M9,50 A36,36 0 0,1 81,50" stroke-dasharray="999"/>
                <path class="gfil" id="g-fb" d="M9,50 A36,36 0 0,1 81,50"
                  stroke-dasharray="${arc} ${arc}" stroke-dashoffset="${arc}"/>
                <text class="gval"  id="gv-fb" x="45" y="47">&#8212;</text>
                <text class="gunit" x="45" y="57">BAR</text>
              </svg>
            </div>
          </div>

          <div class="mrow">
            <div class="mbox"><div class="mico">&#9889;</div><div class="mval" id="m-hz">&#8212;</div><div class="mlbl">Hz</div></div>
            <div class="mbox"><div class="mico">&#126;</div><div class="mval" id="m-a">&#8212;</div><div class="mlbl">A</div></div>
            <div class="mbox"><div class="mico">&#128267;</div><div class="mval" id="m-v">&#8212;</div><div class="mlbl">V DC</div></div>
            <div class="mbox"><div class="mico">&#127777;</div><div class="mval" id="m-c">&#8212;</div><div class="mlbl">&#176;C</div></div>
          </div>

          <div class="div"></div>

          <div class="pset" id="pset">
            <div class="pset-hdr">
              <div class="pset-ttl">Target Pressure</div>
              <div class="pset-rdout" id="pres-out">&#8212;<span>bar</span></div>
            </div>
            <input type="range" id="pres-sl"
              min="0.5" max="${maxP}" step="0.1" value="3.0"
              style="background:linear-gradient(to right,#00c8ff 0%,#00c8ff 0%,#1e2d3d 0%,#1e2d3d 100%)">
            <div class="sticks">${ticks}</div>
            <div class="cbar" id="cbar">
              <span class="cbar-lbl">&#9888; Niezapisane &mdash; zatwierd&#378;</span>
              <button class="btn-cancel" id="btn-cancel">Anuluj</button>
              <button class="btn-apply"  id="btn-apply">Zastosuj</button>
            </div>
          </div>

          <div class="crow">
            <button class="cbtn" id="btn-stop" data-cmd="Stop">
              <span class="cico">&#9209;</span>Stop
            </button>
            <button class="cbtn" id="btn-fwd" data-cmd="Forward">
              <span class="cico">&#9654;</span>Start
            </button>
            <button class="cbtn danger" id="btn-rst" data-cmd="Fault Reset">
              <span class="cico">&#8635;</span>Reset
            </button>
          </div>

          <div class="div"></div>

          <div class="rtrow">
            <div class="rti"><div class="rtv" id="rt-run">&#8212;</div><div class="rtl">Czas pracy (h)</div></div>
            <div class="rtsep"></div>
            <div class="rti"><div class="rtv" id="rt-on">&#8212;</div><div class="rtl">Zasilanie (h)</div></div>
            <div class="rtsep"></div>
            <div class="rti"><div class="rtv" id="rt-ff">&#8212;</div><div class="rtl">Bl&#261;d Hz</div></div>
            <div class="rtsep"></div>
            <div class="rti"><div class="rtv" id="rt-fa">&#8212;</div><div class="rtl">Bl&#261;d A</div></div>
          </div>

        </div>

        <div class="ftr">
          <div class="fts" id="fts">&#8212;</div>
          <div class="fid">SLAVE: <span id="fsl">N/A</span></div>
        </div>

      </ha-card>`;

    this._wireEvents();
  }

  /* ── Event wiring ─────────────────────────────────── */

  _wireEvents() {
    const r = this.shadowRoot;

    r.querySelectorAll('.cbtn[data-cmd]').forEach(b =>
      b.addEventListener('click', () => this._sendCmd(b.dataset.cmd))
    );

    const slider  = r.getElementById('pres-sl');
    const rdout   = r.getElementById('pres-out');
    const pset    = r.getElementById('pset');
    const cbar    = r.getElementById('cbar');

    slider.addEventListener('input', () => {
      const v = parseFloat(slider.value);
      this._pendingPressure = v;
      rdout.innerHTML = `${v.toFixed(1)}<span>bar</span>`;
      rdout.classList.add('changed');
      pset.classList.add('pending');
      cbar.classList.add('vis');
      this._trackFill(slider);
    });

    r.getElementById('btn-apply').addEventListener('click', async () => {
      if (this._pendingPressure === null) return;
      const v  = this._pendingPressure;
      const ok = await this._sendPressure(v);
      if (ok) {
        this._confirmedPressure = v;
        this._pendingPressure   = null;
        rdout.classList.remove('changed');
        pset.classList.remove('pending');
        cbar.classList.remove('vis');
        rdout.style.color = 'var(--grn)';
        setTimeout(() => { rdout.style.color = ''; }, 1200);
      }
    });

    r.getElementById('btn-cancel').addEventListener('click', () => {
      const v = this._confirmedPressure ?? this._num('set_pressure', 3.0);
      slider.value = v;
      rdout.innerHTML = `${parseFloat(v).toFixed(1)}<span>bar</span>`;
      rdout.classList.remove('changed');
      pset.classList.remove('pending');
      cbar.classList.remove('vis');
      this._trackFill(slider);
      this._pendingPressure = null;
    });
  }

  /* ── Range track fill — JS-driven, avoids CSS custom-property-in-background bug ── */

  _trackFill(slider) {
    const min = parseFloat(slider.min);
    const max = parseFloat(slider.max);
    const pct = ((parseFloat(slider.value) - min) / (max - min) * 100).toFixed(1);
    slider.style.background =
      `linear-gradient(to right,#00c8ff 0%,#00c8ff ${pct}%,#1e2d3d ${pct}%,#1e2d3d 100%)`;
  }

  /* ── Live refresh ─────────────────────────────────── */

  _refresh() {
    if (!this._hass || !this._cfg) return;
    const r    = this.shadowRoot;
    const maxP = this._cfg.max_pressure;

    // Badge
    const statusRaw = this._str('run_status');
    const cls = this._cls(statusRaw);
    r.getElementById('badge').className = `badge ${cls}`;
    r.getElementById('badge-txt').textContent =
      statusRaw === '—' ? 'OFFLINE' : statusRaw.toUpperCase();

    // Banner
    const fault = this._str('fault_status');
    const alarm = this._str('alarm_status');
    const bEl   = r.getElementById('banner');
    const hasFault = fault !== '—' && !fault.toLowerCase().includes('no fault');
    const hasAlarm = alarm !== '—' && !alarm.toLowerCase().includes('no alarm');
    if (hasFault) {
      bEl.className = 'banner fault';
      r.getElementById('banner-txt').textContent = fault;
    } else if (hasAlarm) {
      bEl.className = 'banner alarm';
      r.getElementById('banner-txt').textContent = alarm;
    } else {
      bEl.className = 'banner';
    }

    // Gauges
    this._gauge(r, 'sp', this._num('set_pressure'),      maxP);
    this._gauge(r, 'fb', this._num('feedback_pressure'), maxP);

    // Metrics
    r.getElementById('m-hz').textContent = this._str('output_frequency');
    r.getElementById('m-a').textContent  = this._str('output_current');
    r.getElementById('m-v').textContent  = this._str('bus_voltage');
    r.getElementById('m-c').textContent  = this._str('temperature');

    // Slider sync — only when no pending edit and slider not touched
    if (this._pendingPressure === null) {
      const sp = this._num('set_pressure', null);
      const slider = r.getElementById('pres-sl');
      if (sp !== null && !slider.matches(':active')) {
        slider.value = sp;
        this._confirmedPressure = sp;
        r.getElementById('pres-out').innerHTML = `${sp.toFixed(1)}<span>bar</span>`;
        this._trackFill(slider);
      }
    }

    // Button highlights
    r.querySelectorAll('.cbtn').forEach(b => b.classList.remove('on'));
    if (cls === 'forward') r.getElementById('btn-fwd').classList.add('on');
    if (cls === 'standby') r.getElementById('btn-stop').classList.add('on');

    // Runtime
    r.getElementById('rt-run').textContent = this._str('accumulated_run_time');
    r.getElementById('rt-on').textContent  = this._str('accumulated_power_on_time');
    r.getElementById('rt-ff').textContent  = this._str('fault_frequency');
    r.getElementById('rt-fa').textContent  = this._str('fault_current');

    // Footer
    const ts = new Date().toLocaleTimeString('pl-PL',
      { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    r.getElementById('fts').textContent = `LAST POLL: ${ts}`;
    const connected = this._hass.states[`sensor.${this._cfg.entity_prefix}_run_status`];
    r.getElementById('fsl').textContent = connected ? '01' : 'N/A';
  }

  /* ── Gauge helper ─────────────────────────────────── */

  _gauge(root, id, value, max) {
    root.getElementById(`g-${id}`).style.strokeDashoffset =
      (1 - Math.max(0, Math.min(1, max ? value / max : 0))) * ARC;
    root.getElementById(`gv-${id}`).textContent =
      (value == null || isNaN(value)) ? '—' : value.toFixed(1);
  }

  /* ── Status → CSS class ───────────────────────────── */

  _cls(s) {
    if (!s || s === '—') return 'offline';
    const l = s.toLowerCase();
    if (l.includes('forward')) return 'forward';
    if (l.includes('standby')) return 'standby';
    if (l.includes('fault'))   return 'fault';
    if (l.includes('alarm'))   return 'alarm';
    if (l.includes('sleep'))   return 'sleep';
    return 'offline';
  }

  /* ── HA service calls ─────────────────────────────── */

  async _sendCmd(option) {
    if (!this._hass) return;
    await this._hass.callService('select', 'select_option', {
      entity_id: `select.${this._cfg.entity_prefix}_run_command`,
      option,
    });
  }

  async _sendPressure(value) {
    if (!this._hass) return false;
    try {
      await this._hass.callService('number', 'set_value', {
        entity_id: `number.${this._cfg.entity_prefix}_target_pressure`,
        value,
      });
      return true;
    } catch (e) {
      console.error('[IMF Premium Card] set_pressure failed:', e);
      return false;
    }
  }
}

customElements.define('imf-premium-card', ImfPremiumCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type:        'imf-premium-card',
  name:        'IMF Premium Inverter Card',
  description: 'Panel sterowania falownikiem IMF Premium (pompa wody) przez Modbus RTU/TCP',
  preview:     true,
});
