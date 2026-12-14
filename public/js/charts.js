(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PlanItCharts = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function renderWeeklyBarChart(container, data) {
    if (!container) return;
    var labels = ['Pekan 1', 'Pekan 2', 'Pekan 3', 'Pekan 4'];
    var values = data && data.length === 4 ? data : [0, 0, 0, 0];
    var maxVal = Math.max(4, Math.max.apply(null, values));

    var width = 320;
    var height = 210;
    var padTop = 22;
    var padBottom = 34;
    var padLeft = 32;
    var padRight = 14;
    var chartW = width - padLeft - padRight;
    var chartH = height - padTop - padBottom;
    var barSlot = chartW / labels.length;
    var barW = Math.min(38, barSlot * 0.52);

    var svg = [];
    svg.push('<svg viewBox="0 0 ' + width + ' ' + height + '" class="planit-svg-chart" role="img" aria-label="Grafik batang tugas selesai per pekan">');

    // Horizontal grid lines
    var gridSteps = 4;
    for (var g = 0; g <= gridSteps; g++) {
      var val = Math.round((maxVal / gridSteps) * g);
      var y = padTop + chartH - (chartH * (g / gridSteps));
      svg.push('<line x1="' + padLeft + '" y1="' + y.toFixed(1) + '" x2="' + (width - padRight) + '" y2="' + y.toFixed(1) + '" stroke="#E3E8F0" stroke-dasharray="3 3" stroke-width="1" />');
      svg.push('<text x="' + (padLeft - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" fill="#5B6285" font-size="11" font-family="Poppins, sans-serif">' + val + '</text>');
    }

    // Bars
    for (var i = 0; i < labels.length; i++) {
      var v = values[i];
      var bh = maxVal > 0 ? (v / maxVal) * chartH : 0;
      var bx = padLeft + i * barSlot + (barSlot - barW) / 2;
      var by = padTop + chartH - bh;
      var fill = (i === labels.length - 1) ? '#F26B43' : '#2B3378';

      svg.push('<g class="chart-bar-group">');
      if (bh > 0) {
        svg.push('<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(4, bh).toFixed(1) + '" rx="6" ry="6" fill="' + fill + '">');
        svg.push('<title>' + labels[i] + ': ' + v + ' tugas selesai</title>');
        svg.push('</rect>');
      } else {
        svg.push('<rect x="' + bx.toFixed(1) + '" y="' + (padTop + chartH - 3).toFixed(1) + '" width="' + barW.toFixed(1) + '" height="3" rx="1.5" fill="#E3E8F0"><title>' + labels[i] + ': 0 tugas selesai</title></rect>');
      }
      svg.push('<text x="' + (bx + barW / 2).toFixed(1) + '" y="' + (by - 6).toFixed(1) + '" text-anchor="middle" fill="#1E2550" font-size="11" font-weight="600" font-family="Poppins, sans-serif">' + v + '</text>');
      svg.push('<text x="' + (bx + barW / 2).toFixed(1) + '" y="' + (height - 10) + '" text-anchor="middle" fill="#5B6285" font-size="11" font-family="Poppins, sans-serif">' + labels[i] + '</text>');
      svg.push('</g>');
    }

    svg.push('</svg>');
    container.innerHTML = svg.join('');
  }

  function renderStatusDoughnutChart(container, counts) {
    if (!container) return;
    var selesai = counts.completedCount || 0;
    var berjalan = counts.ongoingCount || 0;
    var terlambat = counts.overdueCount || 0;
    var total = selesai + berjalan + terlambat;

    var segments = [
      { label: 'Selesai', value: selesai, color: '#2E7D32' },
      { label: 'Berjalan', value: berjalan, color: '#2B3378' },
      { label: 'Terlambat', value: terlambat, color: '#D32F2F' }
    ];

    var size = 186;
    var cx = size / 2;
    var cy = size / 2;
    var radius = 68;
    var strokeWidth = 22;
    var circumference = 2 * Math.PI * radius;

    var svg = [];
    svg.push('<div class="doughnut-layout">');
    svg.push('<div class="doughnut-svg-wrap">');
    svg.push('<svg viewBox="0 0 ' + size + ' ' + size + '" class="planit-doughnut-svg" role="img" aria-label="Status tugas: ' + total + ' total tugas">');
    svg.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + radius + '" fill="none" stroke="#EEF2F6" stroke-width="' + strokeWidth + '" />');

    if (total > 0) {
      var offset = 0;
      for (var i = 0; i < segments.length; i++) {
        var seg = segments[i];
        if (seg.value <= 0) continue;
        var fraction = seg.value / total;
        var dashLen = fraction * circumference;
        var gap = segments.filter(function (s) { return s.value > 0; }).length > 1 ? 2.5 : 0;
        var visibleDash = Math.max(0, dashLen - gap);
        var dashOffset = -offset;

        svg.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + radius + '" fill="none" stroke="' + seg.color + '" stroke-width="' + strokeWidth + '" stroke-dasharray="' + visibleDash.toFixed(2) + ' ' + circumference.toFixed(2) + '" stroke-dashoffset="' + dashOffset.toFixed(2) + '" stroke-linecap="butt" transform="rotate(-90 ' + cx + ' ' + cy + ')">');
        svg.push('<title>' + seg.label + ': ' + seg.value + ' tugas</title>');
        svg.push('</circle>');

        offset += dashLen;
      }
    }

    svg.push('<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" fill="#1E2550" font-size="22" font-weight="700" font-family="Poppins, sans-serif">' + total + '</text>');
    svg.push('<text x="' + cx + '" y="' + (cy + 16) + '" text-anchor="middle" fill="#5B6285" font-size="11.5" font-weight="500" font-family="Poppins, sans-serif">Total tugas</text>');
    svg.push('</svg>');
    svg.push('</div>');

    svg.push('<div class="doughnut-legend">');
    for (var j = 0; j < segments.length; j++) {
      var item = segments[j];
      svg.push(
        '<div class="legend-item">' +
          '<span class="legend-dot" style="background:' + item.color + '"></span>' +
          '<span class="legend-label">' + item.label + '</span>' +
          '<strong class="legend-value">' + item.value + '</strong>' +
        '</div>'
      );
    }
    svg.push('</div>');
    svg.push('</div>');

    container.innerHTML = svg.join('');
  }

  return {
    renderWeeklyBarChart: renderWeeklyBarChart,
    renderStatusDoughnutChart: renderStatusDoughnutChart
  };
}));
