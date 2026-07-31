// js/audio.js — lofi WebAudio system (window.AudioSys)
// CONTRACT §AUDIO. init() on first user gesture; every sfx is a safe no-op
// until the context is ready. All instruments run through the lofi chain:
// compressor -> lowpass 3000Hz -> bitcrush waveshaper -> gain 0.5 -> master.
(function () {
  'use strict';

  // ---- music constants (70 BPM lofi) ----
  var BPM = 70;
  var BEAT = 60 / BPM;
  var BAR = BEAT * 4;
  var SIXTEENTH = BEAT / 4;
  var LOOP_STEPS = 64; // 4 bars x 16 sixteenths

  // Chord loop: Am7 | Fmaj7 | Cmaj7 | G6 (one bar each)
  var CHORDS = [
    [220.00, 261.63, 329.63, 392.00], // Am7
    [174.61, 220.00, 261.63, 329.63], // Fmaj7
    [130.81, 164.81, 196.00, 246.94], // Cmaj7
    [196.00, 246.94, 293.66, 329.63]  // G6
  ];
  var BASS_ROOTS = [110.00, 87.31, 65.41, 98.00]; // chord roots, one octave down

  // ---- node refs (created in init) ----
  var master = null;   // mute gain -> destination
  var musicGain = null; // music bus -> lofi chain
  var padLP = null;    // pad lowpass
  var padGain = null;  // pad bus

  var AudioSys = {
    ready: false,
    muted: false,
    ctx: null,
    lofi: null, // the lofi chain input (compressor) — sfx/music plug in here

    init: function () {
      if (AudioSys.ready) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        var ctx = new AC();
        if (ctx.state === 'suspended') ctx.resume();
        // resume if a browser suspends the context after creation
        var resume = function () { if (ctx.state === 'suspended') ctx.resume(); };
        document.addEventListener('pointerdown', resume);
        document.addEventListener('keydown', resume);

        master = ctx.createGain();
        master.gain.value = AudioSys.muted ? 0 : 1;
        master.connect(ctx.destination);

        // ---- lofi chain ----
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.knee.value = 24;
        comp.ratio.value = 4;
        comp.attack.value = 0.004;
        comp.release.value = 0.25;

        var lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 3000;
        lp.Q.value = 0.7;

        var shaper = ctx.createWaveShaper();
        shaper.curve = makeCrushCurve(0.5); // bitcrush, amount ~0.5
        shaper.oversample = 'none';

        var out = ctx.createGain();
        out.gain.value = 0.5;

        comp.connect(lp);
        lp.connect(shaper);
        shaper.connect(out);
        out.connect(master);

        // ---- music buses ----
        musicGain = ctx.createGain();
        musicGain.gain.value = 0.9;
        musicGain.connect(comp);
        padLP = ctx.createBiquadFilter();
        padLP.type = 'lowpass';
        padLP.frequency.value = 1100;
        padLP.Q.value = 0.5;
        padGain = ctx.createGain();
        padGain.gain.value = 1;
        padLP.connect(padGain);
        padGain.connect(musicGain);

        // ---- vinyl crackle ----
        buildCrackle(ctx);
        schedulePops(ctx);

        AudioSys.ctx = ctx;
        AudioSys.lofi = comp;
        AudioSys.ready = true;
      } catch (err) {
        AudioSys.ready = false;
      }
    },

    setMuted: function (b) {
      AudioSys.muted = !!b;
      if (AudioSys.ready) {
        master.gain.setValueAtTime(AudioSys.muted ? 0 : 1, AudioSys.ctx.currentTime);
      }
    },

    isMuted: function () { return AudioSys.muted; },

    // ---- SFX ----
    sfx: {
      shoot: function () { // short square blip 880 -> 660Hz, 0.06s
        if (!ok()) return; var t = now();
        osc('square', 880, t, 0.06, 0.12, null, 660);
      },
      hit: function () { // 200Hz square + noise tick
        if (!ok()) return; var t = now();
        osc('square', 200, t, 0.05, 0.16, null, 160);
        noiseBurst(t, 0.05, 0.07, 'highpass', 2000);
      },
      boom: function () { // noise burst (lowpass sweep) + sub sine drop
        if (!ok()) return; var t = now();
        noiseBurst(t, 0.4, 0.42, 'lowpass', 2500, 120);
        osc('sine', 150, t, 0.4, 0.5, null, 40);
      },
      power: function () { // rising 3-note square arp
        if (!ok()) return; var t = now();
        [440, 554, 659].forEach(function (f, i) { osc('square', f, t + i * 0.07, 0.07, 0.09); });
      },
      hurt: function () { // harsh descending saw + noise
        if (!ok()) return; var t = now();
        osc('sawtooth', 300, t, 0.3, 0.2, null, 120);
        noiseBurst(t, 0.2, 0.12, 'highpass', 900);
      },
      bomb: function () { // big boom + high shimmer
        if (!ok()) return; var t = now();
        AudioSys.sfx.boom();
        [1568, 2093].forEach(function (f, i) { osc('triangle', f, t + 0.1 + i * 0.07, 0.12, 0.05); });
      },
      warn: function () { // two-tone beep 880 / 660
        if (!ok()) return; var t = now();
        osc('square', 880, t, 0.08, 0.1);
        osc('square', 660, t + 0.11, 0.08, 0.1);
      },
      boss: function () { // low horn 110Hz + arp
        if (!ok()) return; var t = now();
        osc('sawtooth', 110, t, 0.6, 0.18, null, 98);
        osc('triangle', 110, t, 0.6, 0.12);
        [220, 277, 330, 440].forEach(function (f, i) { osc('square', f, t + 0.18 + i * 0.09, 0.09, 0.045); });
      },
      pickup: function () { // quick blip up
        if (!ok()) return; var t = now();
        osc('square', 523, t, 0.06, 0.1, null, 784);
      },
      extra: function () { // 5-note arp
        if (!ok()) return; var t = now();
        [523, 659, 784, 1047, 1319].forEach(function (f, i) { osc('square', f, t + i * 0.06, 0.07, 0.08); });
      }
    },

    // ---- music ----
    music: {
      _running: false,
      _timer: null,
      _step: 0,
      _nextTime: 0,
      _intensity: 0.3,

      start: function () {
        if (!AudioSys.ready || this._running) return;
        var ctx = AudioSys.ctx;
        this._running = true;
        this._intensity = 0.3;
        var t = ctx.currentTime;
        musicGain.gain.cancelScheduledValues(t);
        musicGain.gain.setValueAtTime(0.0001, t);
        musicGain.gain.linearRampToValueAtTime(0.9, t + 0.4);
        this._step = 0;
        this._nextTime = ctx.currentTime + 0.08;
        this._timer = setInterval(musicTick, 100); // lookahead scheduler
      },

      stop: function () {
        this._running = false;
        if (this._timer) { clearInterval(this._timer); this._timer = null; }
        if (AudioSys.ready) {
          var t = AudioSys.ctx.currentTime;
          musicGain.gain.cancelScheduledValues(t);
          musicGain.gain.setValueAtTime(Math.max(0.0001, musicGain.gain.value), t);
          musicGain.gain.linearRampToValueAtTime(0, t + 0.25);
        }
      },

      setIntensity: function (v) {
        this._intensity = Math.max(0, Math.min(1, v || 0));
      }
    }
  };

  window.AudioSys = AudioSys;

  // ================= helpers =================

  function ok() { return AudioSys.ready && !!AudioSys.ctx && !!AudioSys.lofi; }
  function now() { return AudioSys.ctx.currentTime; }

  // Bitcrush waveshaper: step quantization mixed with a curvy sin distortion.
  function makeCrushCurve(amount) {
    var n = 1024;
    var curve = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var x = (i / (n - 1)) * 2 - 1;
      var crushed = Math.round(x * 12) / 12;          // 12-step crush
      var curvy = 0.5 * Math.sin(x * Math.PI) + x * 0.5; // curvy distortion
      curve[i] = crushed * (1 - amount) + curvy * amount;
    }
    return curve;
  }

  // Single oscillator with pitch envelope + quick decay, slight detune.
  function osc(type, f0, t, dur, vol, dest, f1) {
    var ctx = AudioSys.ctx;
    var o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, f0), t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    o.detune.value = Math.random() * 12 - 6; // slight detune = lofi character
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || AudioSys.lofi);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // Noise burst through a filter (optional frequency sweep), quick decay.
  function noiseBurst(t, dur, vol, type, freq, freqEnd, Q, dest) {
    var ctx = AudioSys.ctx;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + dur);
    f.Q.value = Q || 0;
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || AudioSys.lofi);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  // ================= music pieces =================

  // Pad: 3 detuned sine oscs per chord note, slow attack, through lowpass.
  function schedulePad(freqs, t, dur) {
    var ctx = AudioSys.ctx;
    freqs.forEach(function (f) {
      for (var i = 0; i < 3; i++) {
        var o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        o.detune.value = (i - 1) * 6; // -6, 0, +6 cents
        var g = ctx.createGain();
        var vol = 0.05 / 3; // ~0.05 per chord note
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.2);   // slow attack
        g.gain.setValueAtTime(vol, t + dur - 0.4);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur - 0.05);
        o.connect(g);
        g.connect(padLP);
        o.start(t);
        o.stop(t + dur);
      }
    });
  }

  function bass(freq, t) {
    osc('triangle', freq, t, BEAT * 0.9, 0.07, musicGain);
  }

  function kick(t, inten) {
    osc('sine', 150, t, 0.12, 0.30 * (0.4 + 0.6 * inten), musicGain, 50);
  }

  function snare(t, inten) {
    noiseBurst(t, 0.1, 0.14 * (0.4 + 0.6 * inten), 'bandpass', 1800, 0, 0.8, musicGain);
  }

  function hat(t, inten) {
    noiseBurst(t, 0.006, 0.035 * (0.5 + 0.5 * inten), 'highpass', 6000, 0, 0, musicGain);
  }

  function scheduleStep(step, t) {
    var bar = Math.floor(step / 16);
    var beat = Math.floor((step % 16) / 4);
    var s16 = step % 4;
    var inten = AudioSys.music._intensity;

    if (s16 === 0) {
      if (beat === 0) schedulePad(CHORDS[bar % 4], t, BAR); // chord per bar
      bass(BASS_ROOTS[bar % 4], t);                        // bass per beat
    }
    if (beat === 0 || beat === 2) kick(t, inten);           // kick beats 0 + 2
    if (beat === 2) snare(t, inten);                        // snare beat 2
    if (s16 === 0 || s16 === 2) hat(t, inten);              // hats on 8ths
    else if (inten > 0.55) hat(t, inten * 0.5);             // extra 16ths (boss = denser)
  }

  function musicTick() {
    if (!AudioSys.ready || !AudioSys.music._running) return;
    var ctx = AudioSys.ctx;
    if (AudioSys.music._nextTime < ctx.currentTime - 0.05) {
      AudioSys.music._nextTime = ctx.currentTime + 0.05; // catch up after tab stall
    }
    while (AudioSys.music._nextTime < ctx.currentTime + 0.25) {
      scheduleStep(AudioSys.music._step, AudioSys.music._nextTime);
      AudioSys.music._step = (AudioSys.music._step + 1) % LOOP_STEPS;
      AudioSys.music._nextTime += SIXTEENTH;
    }
  }

  // ================= vinyl crackle =================

  // Looping 1s noise through bandpass(1800, Q0.4), gain LFO'd 0.003..0.012.
  function buildCrackle(ctx) {
    var len = ctx.sampleRate;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    var src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    var bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 0.4;

    var g = ctx.createGain();
    g.gain.value = 0.0075; // center

    var lfo = ctx.createOscillator();
    lfo.frequency.value = 0.25;
    var lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.0045; // depth -> range 0.003..0.012

    src.connect(bp); bp.connect(g); g.connect(master);
    lfo.connect(lfoGain); lfoGain.connect(g.gain);
    src.start();
    lfo.start();
  }

  // Occasional random pops: tiny noise bursts every ~0.3-1.5s.
  function schedulePops(ctx) {
    var next = 0.3 + Math.random() * 1.2;
    var t = ctx.currentTime + next;
    var len = Math.max(1, Math.floor(ctx.sampleRate * 0.02));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2500 + Math.random() * 1500;
    bp.Q.value = 2;
    var g = ctx.createGain();
    g.gain.value = 0.02 + Math.random() * 0.05;
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t);
    src.stop(t + 0.03);
    setTimeout(function () { schedulePops(ctx); }, next * 1000);
  }
})();
