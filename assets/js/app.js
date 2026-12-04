(function () {
  "use strict";

  var SYMBOLS = {
    seven: { name: "Seven", glyph: "7", weight: 10 },
    cherry: { name: "Cherry", glyph: "\u{1F352}", weight: 30 },
    bar: { name: "Bar", glyph: "BAR", weight: 25 },
    lemon: { name: "Lemon", glyph: "\u{1F34B}", weight: 20 },
    bell: { name: "Bell", glyph: "\u{1F514}", weight: 15 }
  };

  var SYMBOL_KEYS = Object.keys(SYMBOLS);
  var TOTAL_WEIGHT = SYMBOL_KEYS.reduce(function (sum, key) {
    return sum + SYMBOLS[key].weight;
  }, 0);

  var PAYOUTS = {
    "seven|seven|seven": { multiplier: 50, label: "three 7s" },
    "cherry|cherry|cherry": { multiplier: 10, label: "three cherries" },
    "bar|bar|bar": { multiplier: 5, label: "three bars" }
  };

  var INITIAL_CREDITS = 1000;
  var numberFormat = new Intl.NumberFormat("en-US");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var form = document.getElementById("spin-form");
  var spinButton = document.getElementById("spin-button");
  var resetButton = document.getElementById("reset-button");
  var creditsOutput = document.getElementById("credits");
  var lastWinOutput = document.getElementById("last-win");
  var spinsOutput = document.getElementById("spins");
  var result = document.getElementById("result");
  var reels = Array.prototype.slice.call(document.querySelectorAll(".reel"));

  var credits = INITIAL_CREDITS;
  var spins = 0;
  var lastWin = 0;
  var spinning = false;

  function randomSymbolKey() {
    var roll = Math.random() * TOTAL_WEIGHT;
    var running = 0;
    for (var i = 0; i < SYMBOL_KEYS.length; i += 1) {
      running += SYMBOLS[SYMBOL_KEYS[i]].weight;
      if (roll < running) {
        return SYMBOL_KEYS[i];
      }
    }
    return SYMBOL_KEYS[SYMBOL_KEYS.length - 1];
  }

  function setReel(index, key) {
    var reel = reels[index];
    var symbol = reel.querySelector(".symbol");
    var name = reel.querySelector(".symbol-name");
    symbol.textContent = SYMBOLS[key].glyph;
    name.textContent = SYMBOLS[key].name;
    reel.dataset.symbol = key;
  }

  function renderStats() {
    creditsOutput.textContent = numberFormat.format(credits);
    lastWinOutput.textContent = numberFormat.format(lastWin);
    spinsOutput.textContent = numberFormat.format(spins);
  }

  function announce(message, isWin) {
    result.textContent = message;
    result.classList.toggle("is-win", Boolean(isWin));
  }

  function evaluate(keys, bet) {
    var signature = keys.join("|");
    if (PAYOUTS[signature]) {
      return {
        amount: PAYOUTS[signature].multiplier * bet,
        label: PAYOUTS[signature].label
      };
    }
    var cherryCount = keys.filter(function (key) {
      return key === "cherry";
    }).length;
    if (cherryCount === 2) {
      return { amount: 2 * bet, label: "two cherries" };
    }
    return { amount: 0, label: "no winning combination" };
  }

  function animateReel(index, finalKey, startDelay) {
    return new Promise(function (resolve) {
      var reel = reels[index];
      var symbol = reel.querySelector(".symbol");
      var duration = reduceMotion ? 0 : 620 + index * 160 + startDelay;

      if (duration > 0 && typeof symbol.animate === "function") {
        symbol.animate(
          [
            { transform: "translateY(-28%)", opacity: 0.45 },
            { transform: "translateY(0)", opacity: 1 }
          ],
          {
            duration: duration,
            easing: "cubic-bezier(0.2, 0.8, 0.2, 1)"
          }
        );
      }

      if (duration === 0) {
        setReel(index, finalKey);
        resolve();
        return;
      }

      var start = performance.now();
      var timer = window.setInterval(function () {
        var elapsed = performance.now() - start;
        if (elapsed >= duration) {
          window.clearInterval(timer);
          setReel(index, finalKey);
          resolve();
        } else {
          setReel(index, randomSymbolKey());
        }
      }, 80);
    });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (spinning) {
      return;
    }

    var bet = Number(form.elements.bet.value);
    if (!Number.isFinite(bet) || bet <= 0) {
      announce("Choose a bet before spinning.");
      return;
    }
    if (credits < bet) {
      announce("Not enough credits for that bet. Reset credits to keep playing.");
      return;
    }

    spinning = true;
    spinButton.disabled = true;
    credits -= bet;
    spins += 1;
    lastWin = 0;
    renderStats();
    announce("Reels spinning...");

    var finalKeys = [randomSymbolKey(), randomSymbolKey(), randomSymbolKey()];

    Promise.all([
      animateReel(0, finalKeys[0], 0),
      animateReel(1, finalKeys[1], 120),
      animateReel(2, finalKeys[2], 240)
    ]).then(function () {
      var outcome = evaluate(finalKeys, bet);
      credits += outcome.amount;
      lastWin = outcome.amount;
      renderStats();

      var symbolNames = finalKeys.map(function (key) {
        return SYMBOLS[key].name;
      });
      var prefix = "Spin " + numberFormat.format(spins) + ": " + symbolNames.join(", ") + ". ";
      var message = outcome.amount > 0
        ? prefix + "You matched " + outcome.label + " and won " + numberFormat.format(outcome.amount) + " credits."
        : prefix + "No win this spin.";
      message += " Balance: " + numberFormat.format(credits) + " credits.";

      announce(message, outcome.amount > 0);
      spinning = false;
      spinButton.disabled = false;
    });
  });

  resetButton.addEventListener("click", function () {
    if (spinning) {
      return;
    }
    credits = INITIAL_CREDITS;
    spins = 0;
    lastWin = 0;
    setReel(0, "seven");
    setReel(1, "cherry");
    setReel(2, "bar");
    renderStats();
    announce("Credits reset to " + numberFormat.format(INITIAL_CREDITS) + ". Place a bet and press Spin.");
  });

  renderStats();
})();
