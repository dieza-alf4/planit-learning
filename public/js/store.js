(function (root, factory) {
  var priorityMod = (typeof module === 'object' && module.exports)
    ? require('./priority.js')
    : root.PlanItPriority;
  var schedulerMod = (typeof module === 'object' && module.exports)
    ? require('./scheduler.js')
    : root.PlanItScheduler;

  if (typeof module === 'object' && module.exports) {
    module.exports = factory(priorityMod, schedulerMod);
  } else {
    root.PlanItStore = factory(priorityMod, schedulerMod);
  }
}(typeof self !== 'undefined' ? self : this, function (Priority, Scheduler) {
  'use strict';

  var STORAGE_KEY = 'planit_app_state_v1';

  function formatDateOffset(offsetDays, baseDate) {
    var d = Priority.toLocalMidnight(baseDate || new Date());
    d.setDate(d.getDate() + offsetDays);
    var yyyy = d.getFullYear();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return yyyy + '-' + mm + '-' + dd;
  }

  function createSeedState(baseDate) {
    var courses = [
      { id: 'crs-1', name: 'Struktur Data', code: 'IF2120', sks: 3, lecturer: 'Dr. Budi Santoso', color: '#2B3378' },
      { id: 'crs-2', name: 'Jaringan', code: 'IF2230', sks: 3, lecturer: 'Ir. Rina Wijaya, M.T.', color: '#F26B43' },
      { id: 'crs-3', name: 'Etika Profesi', code: 'KU2010', sks: 2, lecturer: 'Drs. Hendra Kusuma', color: '#F5A83A' },
      { id: 'crs-4', name: 'Bahasa Inggris', code: 'KU1024', sks: 2, lecturer: 'Sarah Amanda, M.Pd.', color: '#2E7D32' }
    ];

    var tasks = [
      // 4 active tasks (matching Layar 1 examples & exact F1 scores)
      {
        id: 'tsk-1',
        title: 'Laporan Praktikum Struktur Data',
        course: 'Struktur Data',
        type: 'Laporan',
        deadline: formatDateOffset(2, baseDate),
        weight: 20,
        difficulty: 2,
        estimatedHours: 4,
        completed: false,
        completedWeek: null
      },
      {
        id: 'tsk-2',
        title: 'UTS Dasar-Dasar Jaringan',
        course: 'Jaringan',
        type: 'UTS',
        deadline: formatDateOffset(10, baseDate),
        weight: 30,
        difficulty: 3,
        estimatedHours: 13,
        completed: false,
        completedWeek: null
      },
      {
        id: 'tsk-3',
        title: 'Makalah Etika Profesi',
        course: 'Etika Profesi',
        type: 'Tugas',
        deadline: formatDateOffset(6, baseDate),
        weight: 15,
        difficulty: 2,
        estimatedHours: 3,
        completed: false,
        completedWeek: null
      },
      {
        id: 'tsk-4',
        title: 'Kuis Bahasa Inggris',
        course: 'Bahasa Inggris',
        type: 'Kuis',
        deadline: formatDateOffset(5, baseDate),
        weight: 5,
        difficulty: 1,
        estimatedHours: 2,
        completed: false,
        completedWeek: null
      },
      // 1 overdue task (Terlambat: 1)
      {
        id: 'tsk-5',
        title: 'Resume Arsitektur TCP/IP',
        course: 'Jaringan',
        type: 'Tugas',
        deadline: formatDateOffset(-2, baseDate),
        weight: 10,
        difficulty: 2,
        estimatedHours: 2,
        completed: false,
        completedWeek: null
      },
      // 3 completed tasks (Selesai: 3 -> Total 8 tugas)
      {
        id: 'tsk-6',
        title: 'Latihan Linked List & Stack',
        course: 'Struktur Data',
        type: 'Tugas',
        deadline: formatDateOffset(-14, baseDate),
        weight: 10,
        difficulty: 2,
        estimatedHours: 3,
        completed: true,
        completedWeek: 1
      },
      {
        id: 'tsk-7',
        title: 'Presentasi Studi Kasus Etika TI',
        course: 'Etika Profesi',
        type: 'Proyek',
        deadline: formatDateOffset(-8, baseDate),
        weight: 15,
        difficulty: 2,
        estimatedHours: 3,
        completed: true,
        completedWeek: 2
      },
      {
        id: 'tsk-8',
        title: 'Reading Comprehension Essay',
        course: 'Bahasa Inggris',
        type: 'Tugas',
        deadline: formatDateOffset(-3, baseDate),
        weight: 10,
        difficulty: 1,
        estimatedHours: 2,
        completed: true,
        completedWeek: 4
      }
    ];

    // 14 jam free capacity across Sen..Min (matching 14 jam scheduled / 70% of 20h weekly goal)
    var availability = {
      maxHoursPerDay: 4,
      weeklyGoalHours: 20,
      slots: Scheduler.DEFAULT_TIME_SLOTS.slice(),
      freeMap: {
        'sen_16-18': true,
        'sen_19-21': true,
        'sel_16-18': true,
        'sel_21-22': true,
        'rab_19-21': true,
        'kam_16-18': true,
        'jum_21-22': true,
        'sab_16-18': true
      }
    };

    var reminders = {
      h3: true,
      h1: true
    };

    return {
      courses: courses,
      tasks: tasks,
      availability: availability,
      reminders: reminders
    };
  }

  function loadState(baseDate) {
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.tasks) && Array.isArray(parsed.courses)) {
            return parsed;
          }
        }
      }
    } catch (e) {
      // Fall back to seed state if storage unavailable
    }
    return createSeedState(baseDate);
  }

  function saveState(state) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  function resetState(baseDate) {
    var fresh = createSeedState(baseDate);
    saveState(fresh);
    return fresh;
  }

  function getActiveReminders(tasks, reminderSettings, nowDate) {
    var settings = reminderSettings || { h3: true, h1: true };
    var alerts = [];

    (tasks || []).forEach(function (task) {
      if (task.completed) return;
      var days = Priority.getDaysRemaining(task.deadline, nowDate);
      if (days < 0) return;

      var matchesH1 = settings.h1 && days <= 1;
      var matchesH3Window = settings.h3 && days >= 2 && days <= 3;
      var matchesH3Scheduled = settings.h3 && days >= 4 && days <= 6 && (Number(task.weight) || 0) >= 15;

      if (matchesH1 || matchesH3Window || matchesH3Scheduled) {
        var tag = days === 0 ? 'Hari ini' : (matchesH3Scheduled ? 'H-3' : ('H-' + days));
        alerts.push({
          taskId: task.id,
          title: task.title,
          course: task.course,
          daysRemaining: days,
          isImmediate: matchesH1 || matchesH3Window,
          tag: tag,
          rule: matchesH1 ? 'H-1' : 'H-3'
        });
      }
    });

    alerts.sort(function (a, b) {
      return a.daysRemaining - b.daysRemaining;
    });

    return alerts;
  }

  /**
   * Hitung statistik ringkasan & grafik untuk Fitur F3 (Progres Belajar).
   */
  function computeProgressStats(state, nowDate) {
    var tasks = state.tasks || [];
    var schedule = Scheduler.generateWeeklySchedule(tasks, state.availability, nowDate);

    var completedCount = 0;
    var overdueCount = 0;
    var ongoingCount = 0;
    var criticalTasks = [];
    var atRiskMap = {};
    var weeklyCompleted = [0, 0, 0, 0];

    tasks.forEach(function (task) {
      var priority = Priority.calculatePriority(task, nowDate);
      if (task.completed) {
        completedCount++;
        var weekIdx = (task.completedWeek >= 1 && task.completedWeek <= 4)
          ? (task.completedWeek - 1)
          : 3;
        weeklyCompleted[weekIdx]++;
      } else if (priority.daysRemaining < 0) {
        overdueCount++;
      } else {
        ongoingCount++;
        var missing = schedule.remainingByTaskId[task.id] || 0;
        var isNearShortfall = priority.category.key === 'penting' && priority.daysRemaining <= 3 && missing > 0;
        if (priority.category.key === 'kritis' || isNearShortfall) {
          atRiskMap[task.id] = {
            task: task,
            priority: priority,
            missingHours: missing,
            allocatedHours: schedule.allocatedByTaskId[task.id] || 0
          };
        }
        if (priority.category.key === 'kritis') {
          criticalTasks.push(Object.assign({}, task, { priority: priority }));
        }
      }
    });

    var atRiskList = Object.keys(atRiskMap).map(function (id) {
      return atRiskMap[id];
    }).sort(function (a, b) {
      return b.priority.score - a.priority.score;
    });

    var totalTasks = tasks.length;
    var completionPct = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;
    var weeklyGoal = (state.availability && state.availability.weeklyGoalHours) || 20;
    var schedulePct = weeklyGoal > 0 ? Math.min(100, Math.round((schedule.totalScheduledHours / weeklyGoal) * 100)) : 0;

    return {
      totalTasks: totalTasks,
      completedCount: completedCount,
      overdueCount: overdueCount,
      ongoingCount: ongoingCount,
      atRiskCount: atRiskList.length,
      atRiskList: atRiskList,
      criticalCount: criticalTasks.length,
      criticalTasks: criticalTasks,
      completionPct: completionPct,
      weeklyGoal: weeklyGoal,
      schedulePct: schedulePct,
      weeklyCompleted: weeklyCompleted,
      schedule: schedule,
      reminders: getActiveReminders(tasks, state.reminders, nowDate)
    };
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    formatDateOffset: formatDateOffset,
    createSeedState: createSeedState,
    loadState: loadState,
    saveState: saveState,
    resetState: resetState,
    getActiveReminders: getActiveReminders,
    computeProgressStats: computeProgressStats
  };
}));
