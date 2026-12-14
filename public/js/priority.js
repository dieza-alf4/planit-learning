(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PlanItPriority = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function roundScore(value) {
    return Math.round(value * 10) / 10;
  }

  function formatNumber(value) {
    var rounded = roundScore(Number(value) || 0);
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  }

  function toLocalMidnight(dateInput) {
    if (dateInput instanceof Date) {
      return new Date(dateInput.getFullYear(), dateInput.getMonth(), dateInput.getDate());
    }
    if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateInput)) {
      var parts = dateInput.slice(0, 10).split('-').map(Number);
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    var parsed = new Date(dateInput);
    if (isNaN(parsed.getTime())) {
      var today = new Date();
      return new Date(today.getFullYear(), today.getMonth(), today.getDate());
    }
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  }

  function getDaysRemaining(deadline, nowDate) {
    var today = toLocalMidnight(nowDate || new Date());
    var target = toLocalMidnight(deadline);
    var diffMs = target.getTime() - today.getTime();
    return Math.round(diffMs / 86400000);
  }

  function getUrgencyFactor(daysRemaining) {
    if (daysRemaining <= 1) return 3.0;
    if (daysRemaining <= 3) return 2.5;
    if (daysRemaining <= 7) return 2.0;
    if (daysRemaining <= 14) return 1.5;
    return 1.0;
  }

  function getPriorityCategory(score) {
    if (score >= 60) {
      return { key: 'kritis', label: 'Kritis', thresholdText: 'Skor ≥ 60' };
    }
    if (score >= 30) {
      return { key: 'penting', label: 'Penting', thresholdText: 'Skor 30–59' };
    }
    return { key: 'aman', label: 'Aman', thresholdText: 'Skor < 30' };
  }

  function getDifficultyLabel(difficulty) {
    var level = Number(difficulty);
    if (level === 1) return 'Mudah';
    if (level === 2) return 'Sedang';
    if (level === 3) return 'Sulit';
    return 'Sedang';
  }

  /**
   * Hitung skor prioritas tugas (Fitur F1):
   * Skor = (Bobot Nilai % × Faktor Urgensi) + (5 × Skala Kesulitan 1–3)
   */
  function calculatePriority(input, nowDate) {
    var weight = Math.max(0, Math.min(100, Number(input.weight) || 0));
    var difficulty = Math.max(1, Math.min(3, Math.round(Number(input.difficulty) || 1)));
    var daysRemaining = typeof input.daysRemaining === 'number'
      ? input.daysRemaining
      : getDaysRemaining(input.deadline, nowDate);

    var urgencyFactor = getUrgencyFactor(daysRemaining);
    var weightComponent = roundScore(weight * urgencyFactor);
    var difficultyComponent = 5 * difficulty;
    var score = roundScore(weightComponent + difficultyComponent);
    var category = getPriorityCategory(score);

    var deadlinePhrase;
    if (daysRemaining < 0) {
      deadlinePhrase = 'Tenggat terlewat ' + Math.abs(daysRemaining) + ' hari';
    } else if (daysRemaining === 0) {
      deadlinePhrase = 'Tenggat hari ini (0 hari lagi)';
    } else {
      deadlinePhrase = 'Tenggat ' + daysRemaining + ' hari lagi';
    }

    var reasons = [
      deadlinePhrase + ', faktor urgensi ' + formatNumber(urgencyFactor),
      'Bobot ' + formatNumber(weight) + '% × ' + formatNumber(urgencyFactor) + ' = ' + formatNumber(weightComponent),
      'Kesulitan ' + difficulty + ' (' + getDifficultyLabel(difficulty) + ') × 5 = ' + difficultyComponent,
      'Skor ' + formatNumber(weightComponent) + ' + ' + difficultyComponent + ' = ' + formatNumber(score) + ' (Ambang ' + category.label + ': ' + category.thresholdText + ')'
    ];

    return {
      weight: weight,
      difficulty: difficulty,
      difficultyLabel: getDifficultyLabel(difficulty),
      daysRemaining: daysRemaining,
      urgencyFactor: urgencyFactor,
      weightComponent: weightComponent,
      difficultyComponent: difficultyComponent,
      score: score,
      scoreText: formatNumber(score),
      category: category,
      reasons: reasons
    };
  }

  function sortTasksByPriority(tasks, nowDate) {
    return tasks.slice().sort(function (a, b) {
      var pa = a.priority || calculatePriority(a, nowDate);
      var pb = b.priority || calculatePriority(b, nowDate);
      if (pb.score !== pa.score) return pb.score - pa.score;
      if (pa.daysRemaining !== pb.daysRemaining) return pa.daysRemaining - pb.daysRemaining;
      return (b.weight || 0) - (a.weight || 0);
    });
  }

  function computeTaskRank(candidateInput, existingActiveTasks, nowDate) {
    var candidatePriority = calculatePriority(candidateInput, nowDate);
    var rank = 1;
    for (var i = 0; i < existingActiveTasks.length; i++) {
      var task = existingActiveTasks[i];
      if (candidateInput.id && task.id === candidateInput.id) continue;
      var tp = calculatePriority(task, nowDate);
      if (tp.score > candidatePriority.score) {
        rank++;
      } else if (tp.score === candidatePriority.score && tp.daysRemaining < candidatePriority.daysRemaining) {
        rank++;
      }
    }
    return {
      rank: rank,
      totalActive: existingActiveTasks.length + (candidateInput.id ? 0 : 1),
      priority: candidatePriority
    };
  }

  return {
    roundScore: roundScore,
    formatNumber: formatNumber,
    toLocalMidnight: toLocalMidnight,
    getDaysRemaining: getDaysRemaining,
    getUrgencyFactor: getUrgencyFactor,
    getPriorityCategory: getPriorityCategory,
    getDifficultyLabel: getDifficultyLabel,
    calculatePriority: calculatePriority,
    sortTasksByPriority: sortTasksByPriority,
    computeTaskRank: computeTaskRank
  };
}));
