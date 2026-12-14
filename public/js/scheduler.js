(function (root, factory) {
  var priorityMod = (typeof module === 'object' && module.exports)
    ? require('./priority.js')
    : root.PlanItPriority;

  if (typeof module === 'object' && module.exports) {
    module.exports = factory(priorityMod);
  } else {
    root.PlanItScheduler = factory(priorityMod);
  }
}(typeof self !== 'undefined' ? self : this, function (Priority) {
  'use strict';

  var DAYS = [
    { id: 'sen', label: 'Sen', fullName: 'Senin', offset: 0 },
    { id: 'sel', label: 'Sel', fullName: 'Selasa', offset: 1 },
    { id: 'rab', label: 'Rab', fullName: 'Rabu', offset: 2 },
    { id: 'kam', label: 'Kam', fullName: 'Kamis', offset: 3 },
    { id: 'jum', label: 'Jum', fullName: 'Jumat', offset: 4 },
    { id: 'sab', label: 'Sab', fullName: 'Sabtu', offset: 5 },
    { id: 'min', label: 'Min', fullName: 'Minggu', offset: 6 }
  ];

  var DEFAULT_TIME_SLOTS = [
    { id: '16-18', label: '16-18', duration: 2 },
    { id: '19-21', label: '19-21', duration: 2 },
    { id: '21-22', label: '21-22', duration: 1 }
  ];

  /**
   * Alokasi sesi belajar otomatis berdasarkan urutan skor prioritas F1 tertinggi (Fitur F2).
   * @param {Array} tasks - Daftar tugas
   * @param {Object} availability - { slots: [...], freeMap: { 'sen_16-18': true, ... }, maxHoursPerDay: 4 }
   * @param {Date} nowDate - Tanggal referensi
   */
  function generateWeeklySchedule(tasks, availability, nowDate) {
    var slots = (availability && availability.slots && availability.slots.length)
      ? availability.slots
      : DEFAULT_TIME_SLOTS;
    var freeMap = (availability && availability.freeMap) ? availability.freeMap : {};
    var maxHoursPerDay = (availability && Number(availability.maxHoursPerDay) > 0)
      ? Number(availability.maxHoursPerDay)
      : 4;

    var activeTasks = (tasks || []).map(function (t) {
      var priority = Priority.calculatePriority(t, nowDate);
      return Object.assign({}, t, {
        priority: priority,
        estimatedHours: Math.max(0.5, Number(t.estimatedHours) || 1)
      });
    }).filter(function (t) {
      return !t.completed && t.priority.daysRemaining >= 0;
    });

    var sortedTasks = Priority.sortTasksByPriority(activeTasks, nowDate);

    // Track remaining hours needed per task
    var remainingByTaskId = {};
    var allocatedByTaskId = {};
    var totalRequiredHours = 0;
    var criticalImportantRequiredHours = 0;

    sortedTasks.forEach(function (t) {
      remainingByTaskId[t.id] = t.estimatedHours;
      allocatedByTaskId[t.id] = 0;
      totalRequiredHours += t.estimatedHours;
      if (t.priority.category.key === 'kritis' || t.priority.category.key === 'penting') {
        criticalImportantRequiredHours += t.estimatedHours;
      }
    });

    // Calculate raw free hours and capped daily capacity
    var totalFreeSlotHours = 0;
    var effectiveCapacityHours = 0;
    var dayUsedHours = {};
    var grid = {};

    DAYS.forEach(function (day) {
      dayUsedHours[day.id] = 0;
      grid[day.id] = {};
      var dayFreeHours = 0;

      slots.forEach(function (slot) {
        var key = day.id + '_' + slot.id;
        var isFree = Boolean(freeMap[key]);
        if (isFree) {
          dayFreeHours += slot.duration;
        }
        grid[day.id][slot.id] = {
          dayId: day.id,
          slotId: slot.id,
          slotDuration: slot.duration,
          isFree: isFree,
          sessions: [],
          freeRemaining: isFree ? slot.duration : 0
        };
      });

      totalFreeSlotHours += dayFreeHours;
      effectiveCapacityHours += Math.min(dayFreeHours, maxHoursPerDay);
    });

    // Allocate highest-priority tasks first across chronological slots (Sen..Min)
    var totalScheduledHours = 0;

    sortedTasks.forEach(function (task) {
      for (var dIdx = 0; dIdx < DAYS.length; dIdx++) {
        if (remainingByTaskId[task.id] <= 0) break;
        var day = DAYS[dIdx];
        var dayCapRemaining = maxHoursPerDay - dayUsedHours[day.id];
        if (dayCapRemaining <= 0) continue;

        for (var sIdx = 0; sIdx < slots.length; sIdx++) {
          if (remainingByTaskId[task.id] <= 0) break;
          dayCapRemaining = maxHoursPerDay - dayUsedHours[day.id];
          if (dayCapRemaining <= 0) break;

          var slot = slots[sIdx];
          var cell = grid[day.id][slot.id];
          if (!cell.isFree || cell.freeRemaining <= 0) continue;

          var alloc = Math.min(remainingByTaskId[task.id], cell.freeRemaining, dayCapRemaining);
          alloc = Math.round(alloc * 10) / 10;
          if (alloc <= 0) continue;

          cell.sessions.push({
            taskId: task.id,
            title: task.title,
            course: task.course,
            hours: alloc,
            score: task.priority.score,
            category: task.priority.category,
            daysRemaining: task.priority.daysRemaining
          });

          cell.freeRemaining = Math.round((cell.freeRemaining - alloc) * 10) / 10;
          dayUsedHours[day.id] = Math.round((dayUsedHours[day.id] + alloc) * 10) / 10;
          remainingByTaskId[task.id] = Math.round((remainingByTaskId[task.id] - alloc) * 10) / 10;
          allocatedByTaskId[task.id] = Math.round((allocatedByTaskId[task.id] + alloc) * 10) / 10;
          totalScheduledHours = Math.round((totalScheduledHours + alloc) * 10) / 10;
        }
      }
    });

    // Identify shortfall / overload tasks
    var unallocatedTasks = [];
    var totalShortfallHours = 0;
    var criticalImportantShortfall = 0;

    sortedTasks.forEach(function (task) {
      var unalloc = remainingByTaskId[task.id];
      if (unalloc > 0) {
        unallocatedTasks.push({
          task: task,
          allocatedHours: allocatedByTaskId[task.id],
          missingHours: unalloc
        });
        totalShortfallHours = Math.round((totalShortfallHours + unalloc) * 10) / 10;
        if (task.priority.category.key === 'kritis' || task.priority.category.key === 'penting') {
          criticalImportantShortfall = Math.round((criticalImportantShortfall + unalloc) * 10) / 10;
        }
      }
    });

    var isOverloaded = totalRequiredHours > effectiveCapacityHours || unallocatedTasks.length > 0;
    var overloadSummary = null;

    if (isOverloaded) {
      var primaryEntry = unallocatedTasks.length > 0 ? unallocatedTasks[0] : null;
      var primaryTask = primaryEntry ? primaryEntry.task : sortedTasks[0];
      var primaryMissing = primaryEntry
        ? primaryEntry.missingHours
        : Math.round((totalRequiredHours - effectiveCapacityHours) * 10) / 10;

      overloadSummary = {
        totalRequiredHours: Math.round(totalRequiredHours * 10) / 10,
        criticalImportantRequiredHours: Math.round(criticalImportantRequiredHours * 10) / 10,
        effectiveCapacityHours: Math.round(effectiveCapacityHours * 10) / 10,
        shortfallHours: unallocatedTasks.length > 0 ? totalShortfallHours : primaryMissing,
        primaryMissingHours: primaryMissing,
        criticalImportantShortfall: criticalImportantShortfall,
        affectedTasks: unallocatedTasks,
        message: primaryTask
          ? "Beban berlebih: tugas '" + primaryTask.title + "' berisiko tidak selesai sebelum tenggat (kurang " + Priority.formatNumber(primaryMissing) + " jam)."
          : "Beban berlebih: total jam belajar melebihi kapasitas jam kosong yang tersedia."
      };
    }

    return {
      days: DAYS,
      slots: slots,
      maxHoursPerDay: maxHoursPerDay,
      grid: grid,
      dayUsedHours: dayUsedHours,
      totalFreeSlotHours: Math.round(totalFreeSlotHours * 10) / 10,
      effectiveCapacityHours: Math.round(effectiveCapacityHours * 10) / 10,
      totalRequiredHours: Math.round(totalRequiredHours * 10) / 10,
      criticalImportantRequiredHours: Math.round(criticalImportantRequiredHours * 10) / 10,
      totalScheduledHours: totalScheduledHours,
      allocatedByTaskId: allocatedByTaskId,
      remainingByTaskId: remainingByTaskId,
      unallocatedTasks: unallocatedTasks,
      isOverloaded: isOverloaded,
      overloadSummary: overloadSummary
    };
  }

  return {
    DAYS: DAYS,
    DEFAULT_TIME_SLOTS: DEFAULT_TIME_SLOTS,
    generateWeeklySchedule: generateWeeklySchedule
  };
}));
