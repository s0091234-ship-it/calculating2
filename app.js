/**
 * MarginPro Calculator - Core Application JavaScript
 * High-performance, modular, zero-dependency logic for Margin Calculation,
 * Interactive Canvas Charting, General Calculator, Discount & Break-Even Analysis.
 */

(function () {
  'use strict';

  // ==========================================
  // 1. STATE & CONSTANTS
  // ==========================================
  const state = {
    theme: localStorage.getItem('marginpro_theme') || 'dark',
    soundEnabled: JSON.parse(localStorage.getItem('marginpro_sound') ?? 'true'),
    calcMode: 'marginFromPrices', // 'marginFromPrices' | 'priceFromMargin' | 'costFromPrice'
    history: JSON.parse(localStorage.getItem('marginpro_history') || '[]'),
    
    // General Calculator State
    generalCalc: {
      expression: '',
      currentVal: '0',
      memory: 0,
      isEvaluated: false
    }
  };

  // Web Audio Synth Context
  let audioCtx = null;

  function playClickSound() {
    if (!state.soundEnabled) return;
    try {
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.04);
    } catch (e) {
      // Ignore audio context errors
    }
  }

  // ==========================================
  // 2. HELPER UTILITIES
  // ==========================================
  function formatNumber(val) {
    if (isNaN(val) || val === null || val === undefined) return '0';
    const parts = val.toString().split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function parseFormattedNumber(str) {
    if (!str) return 0;
    const cleanStr = str.toString().replace(/,/g, '').trim();
    const num = parseFloat(cleanStr);
    return isNaN(num) ? 0 : num;
  }

  function formatCurrency(val) {
    const num = Math.round(val);
    const prefix = num < 0 ? '-₩ ' : '₩ ';
    return prefix + formatNumber(Math.abs(num));
  }

  function formatPercent(val, decimals = 1) {
    if (isNaN(val) || !isFinite(val)) return '0.0%';
    return val.toFixed(decimals) + '%';
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
        <polyline points="22 4 12 14.01 9 11.01"></polyline>
      </svg>
      <span>${message}</span>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }

  // Input thousand separator formatter
  function setupCurrencyInput(inputEl, onInputChange) {
    inputEl.addEventListener('input', (e) => {
      const rawVal = e.target.value.replace(/[^0-9]/g, '');
      if (rawVal === '') {
        e.target.value = '';
      } else {
        e.target.value = formatNumber(rawVal);
      }
      if (onInputChange) onInputChange();
    });
  }

  function setupDecimalInput(inputEl, onInputChange) {
    inputEl.addEventListener('input', (e) => {
      let rawVal = e.target.value.replace(/[^0-9.]/g, '');
      const parts = rawVal.split('.');
      if (parts.length > 2) rawVal = parts[0] + '.' + parts.slice(1).join('');
      e.target.value = rawVal;
      if (onInputChange) onInputChange();
    });
  }

  // ==========================================
  // 3. THEME & GENERAL INITIALIZATION
  // ==========================================
  function initTheme() {
    if (state.theme === 'light') {
      document.body.classList.remove('dark-theme');
      document.body.classList.add('light-theme');
      document.querySelector('.sun-icon')?.classList.add('hidden');
      document.querySelector('.moon-icon')?.classList.remove('hidden');
    } else {
      document.body.classList.remove('light-theme');
      document.body.classList.add('dark-theme');
      document.querySelector('.sun-icon')?.classList.remove('hidden');
      document.querySelector('.moon-icon')?.classList.add('hidden');
    }
  }

  document.getElementById('themeToggleBtn').addEventListener('click', () => {
    playClickSound();
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('marginpro_theme', state.theme);
    initTheme();
    calculateMargin(); // Re-render chart with new theme colors
  });

  // Sound Toggle
  const soundBtn = document.getElementById('soundToggleBtn');
  function updateSoundUI() {
    const soundOn = soundBtn.querySelector('.sound-on-icon');
    const soundOff = soundBtn.querySelector('.sound-off-icon');
    if (state.soundEnabled) {
      soundOn.classList.remove('hidden');
      soundOff.classList.add('hidden');
    } else {
      soundOn.classList.add('hidden');
      soundOff.classList.remove('hidden');
    }
  }
  soundBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    localStorage.setItem('marginpro_sound', JSON.stringify(state.soundEnabled));
    updateSoundUI();
    if (state.soundEnabled) playClickSound();
  });
  updateSoundUI();

  // Tab Navigation Switcher
  const navTabs = document.querySelectorAll('.nav-tab');
  const tabPanes = document.querySelectorAll('.tab-pane');

  navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      playClickSound();
      const targetId = tab.getAttribute('data-tab');
      navTabs.forEach(t => t.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      const activePane = document.getElementById(targetId);
      if (activePane) activePane.classList.add('active');

      if (targetId === 'marginTab') calculateMargin();
    });
  });

  // Accordion Toggle
  const accordionHeader = document.getElementById('accordionToggle');
  if (accordionHeader) {
    accordionHeader.addEventListener('click', () => {
      playClickSound();
      accordionHeader.parentElement.classList.toggle('expanded');
    });
  }

  // ==========================================
  // 4. MARGIN CALCULATOR ENGINE & CHART
  // ==========================================
  const costInput = document.getElementById('costInput');
  const sellingInput = document.getElementById('sellingInput');
  const marginInput = document.getElementById('marginInput');
  const platformSelect = document.getElementById('platformSelect');
  const feeInput = document.getElementById('feeInput');
  const vatSelect = document.getElementById('vatSelect');
  const shippingCostInput = document.getElementById('shippingCostInput');
  const modeChips = document.querySelectorAll('.mode-chip');

  // Input element listeners
  setupCurrencyInput(costInput, calculateMargin);
  setupCurrencyInput(sellingInput, calculateMargin);
  setupCurrencyInput(shippingCostInput, calculateMargin);
  setupDecimalInput(marginInput, calculateMargin);
  setupDecimalInput(feeInput, calculateMargin);

  // Clear input buttons
  document.querySelectorAll('.clear-input-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const input = e.target.parentElement.querySelector('input');
      if (input) {
        input.value = '';
        calculateMargin();
      }
    });
  });

  // Platform Fee Select Listener
  platformSelect.addEventListener('change', (e) => {
    playClickSound();
    const val = e.target.value;
    if (val !== 'custom') {
      feeInput.value = val;
    }
    calculateMargin();
  });

  vatSelect.addEventListener('change', () => {
    playClickSound();
    calculateMargin();
  });

  // Mode Switcher
  modeChips.forEach(chip => {
    chip.addEventListener('click', () => {
      playClickSound();
      modeChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.calcMode = chip.getAttribute('data-mode');
      updateModeUI();
      calculateMargin();
    });
  });

  function updateModeUI() {
    const costGroup = document.getElementById('costGroup');
    const sellingGroup = document.getElementById('sellingPriceGroup');
    const marginGroup = document.getElementById('targetMarginGroup');

    if (state.calcMode === 'marginFromPrices') {
      costGroup.style.display = 'flex';
      sellingGroup.style.display = 'flex';
      marginGroup.style.display = 'none';
    } else if (state.calcMode === 'priceFromMargin') {
      costGroup.style.display = 'flex';
      sellingGroup.style.display = 'none';
      marginGroup.style.display = 'flex';
    } else if (state.calcMode === 'costFromPrice') {
      costGroup.style.display = 'none';
      sellingGroup.style.display = 'flex';
      marginGroup.style.display = 'flex';
    }
  }

  // Quick Preset Margin Buttons
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      playClickSound();
      marginInput.value = btn.getAttribute('data-val');
      calculateMargin();
    });
  });

  // Reset Button
  document.getElementById('resetMarginBtn').addEventListener('click', () => {
    playClickSound();
    costInput.value = '';
    sellingInput.value = '';
    marginInput.value = '20';
    feeInput.value = '0';
    shippingCostInput.value = '';
    platformSelect.value = 'custom';
    vatSelect.value = 'include';
    calculateMargin();
    showToast('입력값이 초기화되었습니다.');
  });

  // Master Margin Calculation Routine
  function calculateMargin() {
    let cost = parseFormattedNumber(costInput.value);
    let sellingPrice = parseFormattedNumber(sellingInput.value);
    let targetMarginPercent = parseFormattedNumber(marginInput.value);
    const feePercent = parseFormattedNumber(feeInput.value);
    const shipping = parseFormattedNumber(shippingCostInput.value);
    const vatType = vatSelect.value;

    const feeRate = feePercent / 100;
    const marginRate = targetMarginPercent / 100;

    // Mode-specific price derivation
    if (state.calcMode === 'priceFromMargin') {
      // Selling Price calculation from Cost & Target Margin %
      // Net Profit N = P * marginRate
      // Fee = P * feeRate
      // VAT V = (vatType === 'include') ? P / 11 : 0
      // N = P - Fee - V - shipping - cost
      // P * marginRate = P * (1 - feeRate - (vatType === 'include' ? 1/11 : 0)) - (cost + shipping)
      const vatFraction = (vatType === 'include') ? (1 / 11) : 0;
      const denominator = 1 - marginRate - feeRate - vatFraction;

      if (denominator > 0) {
        sellingPrice = (cost + shipping) / denominator;
        sellingInput.value = formatNumber(Math.round(sellingPrice));
      } else {
        sellingPrice = 0;
      }
    } else if (state.calcMode === 'costFromPrice') {
      // Cost calculation from Selling Price & Target Margin %
      const vatFraction = (vatType === 'include') ? (sellingPrice / 11) : 0;
      const feeAmount = sellingPrice * feeRate;
      const profitTarget = sellingPrice * marginRate;
      cost = sellingPrice - profitTarget - feeAmount - vatFraction - shipping;
      if (cost < 0) cost = 0;
      costInput.value = formatNumber(Math.round(cost));
    }

    // Now calculate breakdown metrics based on sellingPrice and cost
    let feeAmount = sellingPrice * feeRate;
    let vatAmount = 0;

    if (vatType === 'include') {
      vatAmount = sellingPrice / 11;
    } else if (vatType === 'exclude') {
      vatAmount = sellingPrice * 0.10;
    }

    // Total Cost = Cost + Fee + VAT + Shipping
    const totalDeductions = cost + feeAmount + vatAmount + shipping;
    const netProfit = sellingPrice - totalDeductions;
    const netMarginRate = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0;
    const markupRate = cost > 0 ? (netProfit / cost) * 100 : 0;

    // Update Result UI Elements
    document.getElementById('resMarginRate').textContent = formatPercent(netMarginRate);
    document.getElementById('resProfitAmount').textContent = formatCurrency(netProfit);
    document.getElementById('resSellingPrice').textContent = formatCurrency(sellingPrice);
    document.getElementById('resMarkupRate').textContent = formatPercent(markupRate);

    // Color feedback for margin rate (Green if > 0, Red if negative)
    const marginRateEl = document.getElementById('resMarginRate');
    if (netMarginRate < 0) {
      marginRateEl.className = 'metric-value accent-orange';
    } else {
      marginRateEl.className = 'metric-value accent-green';
    }

    // Update Breakdown Text List
    const denom = sellingPrice > 0 ? sellingPrice : 1;
    document.getElementById('breakdownCost').textContent = `${formatCurrency(cost)} (${formatPercent((cost / denom) * 100)})`;
    document.getElementById('breakdownFee').textContent = `${formatCurrency(feeAmount)} (${formatPercent((feeAmount / denom) * 100)})`;
    document.getElementById('breakdownVat').textContent = `${formatCurrency(vatAmount)} (${formatPercent((vatAmount / denom) * 100)})`;
    document.getElementById('breakdownShipping').textContent = `${formatCurrency(shipping)} (${formatPercent((shipping / denom) * 100)})`;
    document.getElementById('breakdownProfit').textContent = `${formatCurrency(netProfit)} (${formatPercent(netMarginRate)})`;

    document.getElementById('chartCenterVal').textContent = formatPercent(netMarginRate, 0);

    // Render Canvas Chart
    drawMarginDonutChart({
      cost,
      fee: feeAmount,
      vat: vatAmount,
      shipping,
      profit: Math.max(0, netProfit),
      total: sellingPrice > 0 ? sellingPrice : (cost + feeAmount + vatAmount + shipping)
    });
  }

  // Canvas Donut Chart Visualizer
  function drawMarginDonutChart(data) {
    const canvas = document.getElementById('marginChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;

    const width = 220;
    const height = 220;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    const centerX = width / 2;
    const centerY = height / 2;
    const outerRadius = 85;
    const innerRadius = 60;

    const total = data.total > 0 ? data.total : 1;
    const segments = [
      { val: data.cost, color: '#3b82f6' },     // Cost (Blue)
      { val: data.fee, color: '#f59e0b' },      // Fee (Amber)
      { val: data.vat, color: '#8b5cf6' },      // VAT (Purple)
      { val: data.shipping, color: '#ec4899' }, // Shipping (Pink)
      { val: data.profit, color: '#10b981' }    // Net Profit (Emerald)
    ];

    let startAngle = -Math.PI / 2;

    segments.forEach(seg => {
      if (seg.val <= 0) return;
      const sliceAngle = (seg.val / total) * (2 * Math.PI);
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.arc(centerX, centerY, outerRadius, startAngle, endAngle);
      ctx.arc(centerX, centerY, innerRadius, endAngle, startAngle, true);
      ctx.closePath();

      ctx.fillStyle = seg.color;
      ctx.fill();

      startAngle = endAngle;
    });

    // If empty input, draw placeholder ring
    if (data.total <= 0) {
      ctx.beginPath();
      ctx.arc(centerX, centerY, outerRadius, 0, 2 * Math.PI);
      ctx.arc(centerX, centerY, innerRadius, 2 * Math.PI, 0, true);
      ctx.closePath();
      ctx.fillStyle = state.theme === 'light' ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
    }
  }

  // ==========================================
  // 5. GENERAL CALCULATOR MODULE
  // ==========================================
  const displayValEl = document.getElementById('calcDisplayVal');
  const historyExprEl = document.getElementById('calcHistoryExpr');
  const calcKeys = document.querySelectorAll('.key');

  calcKeys.forEach(key => {
    key.addEventListener('click', () => {
      playClickSound();
      const keyValue = key.getAttribute('data-key');
      handleGeneralCalcKey(keyValue);
    });
  });

  function handleGeneralCalcKey(key) {
    const gc = state.generalCalc;

    if (!isNaN(key) || key === '.') {
      if (gc.isEvaluated) {
        gc.currentVal = key === '.' ? '0.' : key;
        gc.expression = '';
        gc.isEvaluated = false;
      } else {
        if (key === '.' && gc.currentVal.includes('.')) return;
        if (gc.currentVal === '0' && key !== '.') {
          gc.currentVal = key;
        } else {
          gc.currentVal += key;
        }
      }
    } else if (['+', '-', '*', '/'].includes(key)) {
      if (gc.isEvaluated) gc.isEvaluated = false;
      gc.expression += ` ${gc.currentVal} ${key}`;
      gc.currentVal = '0';
    } else if (key === '=') {
      if (!gc.expression && !gc.currentVal) return;
      const fullExpr = `${gc.expression} ${gc.currentVal}`.trim();
      try {
        // Safe math evaluation
        const sanitized = fullExpr.replace(/×/g, '*').replace(/÷/g, '/');
        const res = Function(`"use strict"; return (${sanitized})`)();
        gc.historyExpr = fullExpr + ' =';
        gc.currentVal = String(Number.isFloat(res) ? Math.round(res * 100000) / 100000 : res);
        gc.expression = '';
        gc.isEvaluated = true;
      } catch (err) {
        gc.currentVal = 'Error';
        gc.isEvaluated = true;
      }
    } else if (key === 'clear') {
      gc.expression = '';
      gc.currentVal = '0';
      gc.isEvaluated = false;
    } else if (key === 'backspace') {
      if (gc.currentVal.length > 1) {
        gc.currentVal = gc.currentVal.slice(0, -1);
      } else {
        gc.currentVal = '0';
      }
    } else if (key === '%') {
      const val = parseFloat(gc.currentVal);
      if (!isNaN(val)) gc.currentVal = String(val / 100);
    } else if (key === 'pm') {
      const val = parseFloat(gc.currentVal);
      if (!isNaN(val)) gc.currentVal = String(-val);
    } else if (key === 'mplus') {
      gc.memory += parseFloat(gc.currentVal) || 0;
      showToast(`메모리 저장: ${formatNumber(gc.memory)}`);
    } else if (key === 'mminus') {
      gc.memory -= parseFloat(gc.currentVal) || 0;
      showToast(`메모리 차감: ${formatNumber(gc.memory)}`);
    } else if (key === 'mr') {
      gc.currentVal = String(gc.memory);
    } else if (key === 'mc') {
      gc.memory = 0;
      showToast('메모리가 초기화되었습니다.');
    }

    // Render Calc Screen
    historyExprEl.textContent = gc.expression || gc.historyExpr || '';
    displayValEl.textContent = formatNumber(gc.currentVal);
  }

  Number.isFloat = function (n) {
    return Number(n) === n && n % 1 !== 0;
  };

  // Keyboard input listener for General Calculator
  window.addEventListener('keydown', (e) => {
    const generalTabActive = document.getElementById('generalTab').classList.contains('active');
    if (!generalTabActive) return;

    if (e.key >= '0' && e.key <= '9') handleGeneralCalcKey(e.key);
    else if (e.key === '.') handleGeneralCalcKey('.');
    else if (e.key === '+') handleGeneralCalcKey('+');
    else if (e.key === '-') handleGeneralCalcKey('-');
    else if (e.key === '*') handleGeneralCalcKey('*');
    else if (e.key === '/') handleGeneralCalcKey('/');
    else if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); handleGeneralCalcKey('='); }
    else if (e.key === 'Backspace') handleGeneralCalcKey('backspace');
    else if (e.key === 'Escape') handleGeneralCalcKey('clear');
    else if (e.key === '%') handleGeneralCalcKey('%');
  });

  // ==========================================
  // 6. DISCOUNT CALCULATOR MODULE
  // ==========================================
  const discOrigInput = document.getElementById('discOriginalPrice');
  const discRateInput = document.getElementById('discRateInput');
  const discAmountInput = document.getElementById('discAmountInput');

  setupCurrencyInput(discOrigInput, calculateDiscount);
  setupDecimalInput(discRateInput, () => {
    const orig = parseFormattedNumber(discOrigInput.value);
    const rate = parseFormattedNumber(discRateInput.value);
    discAmountInput.value = formatNumber(Math.round(orig * (rate / 100)));
    calculateDiscount();
  });
  setupCurrencyInput(discAmountInput, () => {
    const orig = parseFormattedNumber(discOrigInput.value);
    const amt = parseFormattedNumber(discAmountInput.value);
    discRateInput.value = orig > 0 ? ((amt / orig) * 100).toFixed(1) : '0';
    calculateDiscount();
  });

  document.querySelectorAll('.disc-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      playClickSound();
      const val = btn.getAttribute('data-val');
      discRateInput.value = val;
      const orig = parseFormattedNumber(discOrigInput.value);
      discAmountInput.value = formatNumber(Math.round(orig * (parseFloat(val) / 100)));
      calculateDiscount();
    });
  });

  function calculateDiscount() {
    const orig = parseFormattedNumber(discOrigInput.value);
    const saved = parseFormattedNumber(discAmountInput.value);
    const finalPrice = Math.max(0, orig - saved);
    const rate = orig > 0 ? (saved / orig) * 100 : 0;

    document.getElementById('discFinalPriceVal').textContent = formatCurrency(finalPrice);
    document.getElementById('discResOrig').textContent = formatCurrency(orig);
    document.getElementById('discResSaved').textContent = formatCurrency(saved);
    document.getElementById('discResPercent').textContent = formatPercent(rate);
  }

  // ==========================================
  // 7. BREAK-EVEN POINT (BP) CALCULATOR MODULE
  // ==========================================
  const bpFixedCost = document.getElementById('bpFixedCost');
  const bpSellingPrice = document.getElementById('bpSellingPrice');
  const bpVariableCost = document.getElementById('bpVariableCost');

  setupCurrencyInput(bpFixedCost, calculateBreakEven);
  setupCurrencyInput(bpSellingPrice, calculateBreakEven);
  setupCurrencyInput(bpVariableCost, calculateBreakEven);

  function calculateBreakEven() {
    const fixed = parseFormattedNumber(bpFixedCost.value);
    const price = parseFormattedNumber(bpSellingPrice.value);
    const variable = parseFormattedNumber(bpVariableCost.value);

    const contribMargin = price - variable;
    const contribRate = price > 0 ? (contribMargin / price) * 100 : 0;

    let unitsNeeded = 0;
    let revenueNeeded = 0;

    if (contribMargin > 0) {
      unitsNeeded = Math.ceil(fixed / contribMargin);
      revenueNeeded = unitsNeeded * price;
    }

    document.getElementById('bpUnitsVal').textContent = `${formatNumber(unitsNeeded)} 개`;
    document.getElementById('bpRevenueVal').textContent = formatCurrency(revenueNeeded);
    document.getElementById('bpContribMarginVal').textContent = formatCurrency(contribMargin);
    document.getElementById('bpContribRateVal').textContent = formatPercent(contribRate);
  }

  // ==========================================
  // 8. HISTORY & COPY TO CLIPBOARD MODULE
  // ==========================================
  const historyDrawer = document.getElementById('historyDrawer');
  const historyToggleBtn = document.getElementById('historyToggleBtn');
  const closeDrawerBtn = document.getElementById('closeDrawerBtn');
  const drawerOverlay = document.getElementById('drawerOverlay');
  const historyListEl = document.getElementById('historyList');
  const saveRecordBtn = document.getElementById('saveRecordBtn');

  function openHistoryDrawer() {
    playClickSound();
    renderHistoryList();
    historyDrawer.classList.add('open');
  }

  function closeHistoryDrawer() {
    playClickSound();
    historyDrawer.classList.remove('open');
  }

  historyToggleBtn.addEventListener('click', openHistoryDrawer);
  closeDrawerBtn.addEventListener('click', closeHistoryDrawer);
  drawerOverlay.addEventListener('click', closeHistoryDrawer);

  // Save Record
  saveRecordBtn.addEventListener('click', () => {
    playClickSound();
    const cost = costInput.value || '0';
    const selling = document.getElementById('resSellingPrice').textContent;
    const margin = document.getElementById('resMarginRate').textContent;
    const profit = document.getElementById('resProfitAmount').textContent;
    const now = new Date();

    const record = {
      id: Date.now(),
      date: `${now.getMonth() + 1}/${now.getDate()} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`,
      cost: `₩ ${cost}`,
      selling,
      margin,
      profit
    };

    state.history.unshift(record);
    if (state.history.length > 50) state.history.pop();
    localStorage.setItem('marginpro_history', JSON.stringify(state.history));

    showToast('계산 결과가 성공적으로 저장되었습니다.');
  });

  function renderHistoryList() {
    if (state.history.length === 0) {
      historyListEl.innerHTML = `
        <div class="empty-state">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="12" cy="12" r="10"></circle>
            <polyline points="12 6 12 12 16 14"></polyline>
          </svg>
          <p>저장된 계산 기록이 없습니다.</p>
        </div>
      `;
      return;
    }

    historyListEl.innerHTML = state.history.map(item => `
      <div class="history-card" data-id="${item.id}">
        <span class="date">${item.date}</span>
        <span class="title">원가 ${item.cost} ➔ 판매가 ${item.selling}</span>
        <span class="details">순마진율: <strong class="accent-green">${item.margin}</strong> (${item.profit})</span>
        <button class="delete-item-btn" data-id="${item.id}" title="삭제">&times;</button>
      </div>
    `).join('');

    // Attach delete handlers
    document.querySelectorAll('.delete-item-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        playClickSound();
        const id = parseInt(btn.getAttribute('data-id'));
        state.history = state.history.filter(item => item.id !== id);
        localStorage.setItem('marginpro_history', JSON.stringify(state.history));
        renderHistoryList();
      });
    });
  }

  // Clear All History
  document.getElementById('clearHistoryBtn').addEventListener('click', () => {
    if (state.history.length === 0) return;
    playClickSound();
    state.history = [];
    localStorage.setItem('marginpro_history', JSON.stringify(state.history));
    renderHistoryList();
    showToast('모든 기록이 삭제되었습니다.');
  });

  // Export CSV
  document.getElementById('exportCsvBtn').addEventListener('click', () => {
    if (state.history.length === 0) {
      showToast('내보낼 기록이 없습니다.', 'warn');
      return;
    }
    playClickSound();
    let csvContent = 'data:text/csv;charset=utf-8,\uFEFF일시,원가,판매가,순마진율,순마진액\n';
    state.history.forEach(row => {
      csvContent += `"${row.date}","${row.cost}","${row.selling}","${row.margin}","${row.profit}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `marginpro_history_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('CSV 파일 다운로드가 시작되었습니다.');
  });

  // Copy to Clipboard buttons
  document.querySelectorAll('.copy-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      playClickSound();
      const targetId = chip.getAttribute('data-copy');
      const targetEl = document.getElementById(targetId);
      if (targetEl) {
        const textToCopy = targetEl.textContent.trim();
        navigator.clipboard.writeText(textToCopy).then(() => {
          showToast(`복사 완료: ${textToCopy}`);
        }).catch(() => {
          showToast('복사에 실패했습니다.', 'error');
        });
      }
    });
  });

  // INITIAL SETUP
  initTheme();
  updateModeUI();
  calculateMargin();
  calculateDiscount();
  calculateBreakEven();

})();
