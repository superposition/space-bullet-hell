// js/ui.js — DOM UI controller (window.UI), DOM only, no game logic.
// CONTRACT §UI. Binds the overlays/HUD defined in index.html.
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  // screen name -> overlay element id
  var SCREENS = {
    title: 'title',
    playing: 'hud',
    sector: 'sector',
    gameover: 'gameover',
    victory: 'victory',
    pause: 'pause'
  };

  var els = {
    loading: $('loading'),
    hurt: $('hurtvignette'),
    lowhp: $('lowhp'),
    hudScore: $('hudScore'),
    hudHi: $('hudHi'),
    hudLevel: $('hudLevel'),
    hudBombs: $('hudBombs'),
    hudWeapon: $('hudWeapon'),
    hudSlow: $('hudSlow'),
    hpFill: $('hpBarFill'),
    shieldFill: $('shieldBarFill'),
    bossWrap: $('bossBarWrap'),
    bossName: $('bossName'),
    bossFill: $('bossBarFill'),
    sectorName: $('sectorName'),
    sectorSubtitle: $('sectorSubtitle'),
    sectorHint: $('sectorHint')
  };

  var overlayEls = {};
  Object.keys(SCREENS).forEach(function (k) { overlayEls[k] = $(SCREENS[k]); });

  function setText(el, v) { if (el) el.textContent = v; }

  var UI = {
    ready: false,
    _hurtTimer: 0,

    // Show one screen, hide every other overlay. Also hides #loading (boot).
    show: function (screen) {
      if (!SCREENS[screen]) return;
      if (els.loading) els.loading.style.display = 'none';
      Object.keys(SCREENS).forEach(function (k) {
        var el = overlayEls[k];
        if (el) el.classList.toggle('active', k === screen);
      });
    },

    // h = {hp, maxHp, shield, bombs, score, hi, level, weapon, slow, bossName, bossHp, bossMax}
    updateHud: function (h) {
      h = h || {};
      setText(els.hudScore, h.score != null ? h.score : 0);
      setText(els.hudHi, h.hi != null ? h.hi : 0);
      setText(els.hudLevel, h.level != null ? h.level : 1);
      setText(els.hudBombs, h.bombs != null ? h.bombs : 0);
      setText(els.hudWeapon, h.weapon || '-');
      setText(els.hudSlow, (h.slow || 0) > 0 ? 'SLOW ' + Math.ceil(h.slow) : '');

      // HP bar (red when < 30%)
      if (els.hpFill) {
        var hp = Math.max(0, Math.min(1, (h.hp || 0) / (h.maxHp || 1)));
        els.hpFill.style.width = (hp * 100) + '%';
        els.hpFill.classList.toggle('low', hp < 0.3);
      }
      // Shield bar (max 4)
      if (els.shieldFill) {
        var sh = Math.max(0, Math.min(1, (h.shield || 0) / 4));
        els.shieldFill.style.width = (sh * 100) + '%';
      }
      // Boss bar: visible only when a boss is present
      if (els.bossWrap) {
        var hasBoss = !!h.bossName;
        els.bossWrap.style.display = hasBoss ? 'block' : 'none';
        if (hasBoss) {
          setText(els.bossName, h.bossName);
          if (els.bossFill) {
            var bp = Math.max(0, Math.min(1, (h.bossHp || 0) / (h.bossMax || 1)));
            els.bossFill.style.width = (bp * 100) + '%';
          }
        }
      }
    },

    // World -> screen: ((x/320+1)/2*innerWidth, (1-y/180)/2*innerHeight).
    // Floats up 40px and fades over 900ms, then removes itself.
    floatText: function (worldX, worldY, str, colorHex) {
      var pop = document.createElement('div');
      pop.className = 'popup';
      pop.textContent = str;
      pop.style.color = colorHex || '#ffffff';
      pop.style.left = (((worldX / 320 + 1) / 2) * window.innerWidth) + 'px';
      pop.style.top = (((1 - worldY / 180) / 2) * window.innerHeight) + 'px';
      document.body.appendChild(pop);
      requestAnimationFrame(function () {
        pop.classList.add('pop');
        setTimeout(function () {
          if (pop.parentNode) pop.parentNode.removeChild(pop);
        }, 900);
      });
    },

    // Level-clear screen.
    showSector: function (name, subtitle, hint) {
      setText(els.sectorName, name);
      setText(els.sectorSubtitle, subtitle);
      setText(els.sectorHint, hint);
      UI.show('sector');
    },

    // Red vignette flash (CSS .hurt class, 300ms).
    hurt: function () {
      if (!els.hurt) return;
      els.hurt.classList.remove('hurt');
      void els.hurt.offsetWidth; // restart transition on rapid hits
      els.hurt.classList.add('hurt');
      clearTimeout(UI._hurtTimer);
      UI._hurtTimer = setTimeout(function () {
        els.hurt.classList.remove('hurt');
      }, 300);
    },

    // Persistent red vignette when hp == 1.
    lowHp: function (on) {
      if (els.lowhp) els.lowhp.classList.toggle('on', !!on);
    }
  };

  UI.ready = true; // main.js checks this
  window.UI = UI;
})();
