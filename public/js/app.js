(function () {
  'use strict';

  var Priority = window.PlanItPriority;
  var Scheduler = window.PlanItScheduler;
  var Store = window.PlanItStore;
  var Api = window.PlanItApi;
  var Charts = window.PlanItCharts;

  var state = (typeof window !== 'undefined' && window.__PLANIT_USER__)
    ? {
        courses: [],
        tasks: [],
        availability: {
          maxHoursPerDay: 4,
          weeklyGoalHours: 20,
          slots: Scheduler.DEFAULT_TIME_SLOTS.slice(),
          freeMap: {}
        },
        reminders: { h3: true, h1: true }
      }
    : Store.loadState();
  var currentRoute = 'beranda';
  var editingTaskId = null;
  var lastSavedDraft = null;
  var taskFilters = {
    query: '',
    status: 'semua',
    category: 'semua',
    course: 'semua'
  };

  var mainContent = document.getElementById('mainContent');
  var sidebar = document.getElementById('sidebar');
  var sidebarBackdrop = document.getElementById('sidebarBackdrop');
  var modalOverlay = document.getElementById('modalOverlay');
  var modalTitle = document.getElementById('modalTitle');
  var modalBody = document.getElementById('modalBody');
  var toastContainer = document.getElementById('toastContainer');

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, iconName) {
    var toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML =
      '<span class="material-symbols-rounded">' + escapeHtml(iconName || 'check_circle') + '</span>' +
      '<span>' + escapeHtml(message) + '</span>';
    toastContainer.appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 3200);
  }

  function openModal(title, htmlContent) {
    modalTitle.textContent = title;
    modalBody.innerHTML = htmlContent;
    modalOverlay.hidden = false;
  }

  function closeModal() {
    modalOverlay.hidden = true;
    modalBody.innerHTML = '';
  }

  function closeMobileSidebar() {
    sidebar.classList.remove('open');
    sidebarBackdrop.classList.remove('open');
  }

  function formatDeadlineLabel(days) {
    if (days < 0) return 'terlambat ' + Math.abs(days) + ' hari';
    if (days === 0) return 'tenggat hari ini';
    return 'tenggat ' + days + ' hari';
  }

  function renderBadge(category) {
    return (
      '<span class="badge badge-' + category.key + '">' +
        '<span class="badge-dot"></span>' +
        escapeHtml(category.label) +
      '</span>'
    );
  }

  function setRoute(route, options) {
    currentRoute = route;
    if (route !== 'tambah-tugas') {
      editingTaskId = null;
      lastSavedDraft = null;
    } else if (options && options.taskId) {
      editingTaskId = options.taskId;
      lastSavedDraft = null;
    } else if (!options || !options.keepDraft) {
      editingTaskId = null;
      lastSavedDraft = null;
    }

    var navItems = document.querySelectorAll('.sidebar-nav .nav-item');
    navItems.forEach(function (btn) {
      var target = btn.getAttribute('data-route');
      var isActive = target === route || (route === 'tambah-tugas' && target === 'tugas');
      btn.classList.toggle('active', isActive);
    });

    closeMobileSidebar();
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function syncUserBadge() {
    var avatarEl = document.getElementById('studentAvatar');
    var nameEl = document.getElementById('studentName');
    var termEl = document.getElementById('studentTerm');
    if (!avatarEl || !nameEl || !termEl) return;

    if (Api && Api.isAuthenticated()) {
      var user = Api.getUser();
      var name = (user && user.name) ? user.name : 'Mahasiswa PlanIt';
      avatarEl.textContent = name.charAt(0).toUpperCase();
      nameEl.textContent = name;
      termEl.textContent = (user && user.email) ? user.email : 'Terhubung API';
    } else {
      avatarEl.textContent = 'M';
      nameEl.textContent = 'Mahasiswa Aktif';
      termEl.textContent = 'Mode Lokal';
    }
  }

  function applyServerState(serverData) {
    if (!serverData) return;
    state = {
      courses: Array.isArray(serverData.courses) ? serverData.courses : state.courses,
      tasks: Array.isArray(serverData.tasks) ? serverData.tasks : state.tasks,
      availability: serverData.availability || state.availability,
      reminders: serverData.reminders || state.reminders
    };
    Store.saveState(state);
    renderCurrentView();
  }

  function hydrateFromApi() {
    if (!Api || !Api.isAuthenticated()) return;
    Api.fetchState().then(function (data) {
      applyServerState(data);
      syncUserBadge();
    }).catch(function (err) {
      if (err && err.status === 401) {
        syncUserBadge();
        showToast('Sesi API berakhir, beralih ke mode lokal.', 'warning');
      } else {
        showToast('Server API tidak terjangkau, menggunakan data lokal.', 'cloud_off');
      }
    });
  }

  function findTaskById(taskId) {
    for (var i = 0; i < state.tasks.length; i++) {
      if (String(state.tasks[i].id) === String(taskId)) return state.tasks[i];
    }
    return null;
  }

  function toggleTaskCompletion(taskId) {
    var task = findTaskById(taskId);
    if (!task) return;
    var nextCompleted = !task.completed;
    var nextWeek = nextCompleted ? 4 : null;
    task.completed = nextCompleted;
    task.completedWeek = nextWeek;
    Store.saveState(state);
    showToast(
      task.completed
        ? 'Tugas "' + task.title + '" ditandai selesai. Jadwal diperbarui.'
        : 'Tugas "' + task.title + '" dikembalikan ke daftar aktif.',
      task.completed ? 'task_alt' : 'undo'
    );
    renderCurrentView();

    if (Api && Api.isAuthenticated()) {
      Api.toggleTask(task.id, nextWeek).then(function (updated) {
        Object.assign(task, updated);
        Store.saveState(state);
        renderCurrentView();
      }).catch(function (err) {
        showToast('Gagal sinkronisasi status tugas: ' + err.message, 'error');
      });
    }
  }

  function deleteTask(taskId) {
    var task = findTaskById(taskId);
    if (!task) return;
    openModal(
      'Hapus Tugas',
      '<p style="margin-top:0;color:var(--text-muted);font-size:14px;">Apakah Anda yakin ingin menghapus tugas <strong>' + escapeHtml(task.title) + '</strong>?</p>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;">' +
        '<button type="button" class="btn btn-secondary" id="cancelDeleteTask">Batal</button>' +
        '<button type="button" class="btn btn-accent" id="confirmDeleteTask">Hapus Tugas</button>' +
      '</div>'
    );
    document.getElementById('cancelDeleteTask').addEventListener('click', closeModal);
    document.getElementById('confirmDeleteTask').addEventListener('click', function () {
      state.tasks = state.tasks.filter(function (t) { return String(t.id) !== String(taskId); });
      Store.saveState(state);
      closeModal();
      showToast('Tugas berhasil dihapus.', 'delete');
      renderCurrentView();

      if (Api && Api.isAuthenticated()) {
        Api.deleteTask(taskId).catch(function (err) {
          showToast('Gagal menghapus tugas di server: ' + err.message, 'error');
        });
      }
    });
  }

  function openReasonModal(taskId) {
    var task = findTaskById(taskId);
    if (!task) return;
    var activeTasks = state.tasks.filter(function (t) { return !t.completed && Priority.getDaysRemaining(t.deadline) >= 0; });
    var rankInfo = Priority.computeTaskRank(task, activeTasks);
    var p = rankInfo.priority;

    var reasonsHtml = p.reasons.map(function (r, idx) {
      return (
        '<li class="reason-item">' +
          '<span class="reason-num">' + (idx + 1) + '</span>' +
          '<span>' + escapeHtml(r) + '</span>' +
        '</li>'
      );
    }).join('');

    openModal(
      'Transparansi Perhitungan Prioritas',
      '<div style="margin-bottom:14px;">' +
        '<div style="font-size:16px;font-weight:700;color:var(--text-main);margin-bottom:4px;">' + escapeHtml(task.title) + '</div>' +
        '<div style="font-size:13px;color:var(--text-muted);">' + escapeHtml(task.course) + ' · ' + escapeHtml(task.type || 'Tugas') + ' · Estimasi ' + Priority.formatNumber(task.estimatedHours) + ' jam</div>' +
      '</div>' +
      '<div class="preview-score-box">' +
        '<div>' +
          '<div style="font-size:12.5px;color:var(--text-muted);margin-bottom:4px;">Skor Prioritas Otomatis (F1)</div>' +
          '<div class="preview-score-number">' + escapeHtml(p.scoreText) + '</div>' +
        '</div>' +
        renderBadge(p.category) +
      '</div>' +
      '<ul class="reason-list">' + reasonsHtml + '</ul>' +
      '<div class="alert-banner alert-banner-info" style="margin-bottom:0;">' +
        '<div class="alert-left">' +
          '<span class="material-symbols-rounded">info</span>' +
          '<span>' + (task.completed ? 'Tugas ini sudah ditandai selesai.' : 'Tugas berada pada urutan ke-' + rankInfo.rank + ' dari ' + rankInfo.totalActive + ' tugas aktif.') + '</span>' +
        '</div>' +
      '</div>'
    );
  }

  function buildTaskCardHtml(task, showManageActions) {
    var p = Priority.calculatePriority(task);
    var deadlineText = formatDeadlineLabel(p.daysRemaining);
    var cardClass = 'task-card' + (task.completed ? ' is-completed' : '');

    return (
      '<article class="' + cardClass + '">' +
        '<div class="task-card-left">' +
          '<button type="button" class="task-check-btn ' + (task.completed ? 'checked' : '') + '" data-action="toggle-complete" data-id="' + escapeHtml(task.id) + '" aria-label="Tandai tugas selesai">' +
            (task.completed ? '<span class="material-symbols-rounded">check</span>' : '') +
          '</button>' +
          '<div class="task-main-info">' +
            '<div class="task-top-row">' +
              renderBadge(p.category) +
              (task.completed ? '<span class="badge badge-aman"><span class="badge-dot"></span>Selesai</span>' : '') +
              (!task.completed && p.daysRemaining < 0 ? '<span class="badge badge-kritis"><span class="badge-dot"></span>Terlambat</span>' : '') +
              '<span class="badge badge-neutral">' + escapeHtml(task.type || 'Tugas') + '</span>' +
            '</div>' +
            '<h3 class="task-title">' + escapeHtml(task.title) + '</h3>' +
            '<p class="task-meta">' +
              '<span>' + escapeHtml(task.course) + '</span>' +
              '<span>·</span>' +
              '<span>' + escapeHtml(deadlineText) + '</span>' +
              '<span>·</span>' +
              '<span>bobot ' + Priority.formatNumber(task.weight) + '%</span>' +
              '<span>·</span>' +
              '<span>skor <strong>' + escapeHtml(p.scoreText) + '</strong></span>' +
            '</p>' +
          '</div>' +
        '</div>' +
        '<div class="task-card-actions">' +
          '<button type="button" class="btn-link" data-action="reason" data-id="' + escapeHtml(task.id) + '">' +
            'Alasan' +
            '<span class="material-symbols-rounded" style="font-size:17px;">chevron_right</span>' +
          '</button>' +
          (showManageActions
            ? '<button type="button" class="icon-btn" data-action="edit-task" data-id="' + escapeHtml(task.id) + '" title="Edit tugas"><span class="material-symbols-rounded">edit</span></button>' +
              '<button type="button" class="icon-btn danger" data-action="delete-task" data-id="' + escapeHtml(task.id) + '" title="Hapus tugas"><span class="material-symbols-rounded">delete</span></button>'
            : '') +
        '</div>' +
      '</article>'
    );
  }

  /* =========================================================
   * LAYAR 1: BERANDA - PRIORITAS PEKAN INI
   * ========================================================= */
  function renderBerandaView() {
    var stats = Store.computeProgressStats(state);
    var upcomingActive = Priority.sortTasksByPriority(
      state.tasks.filter(function (t) {
        return !t.completed && Priority.getDaysRemaining(t.deadline) >= 0;
      })
    );

    var bannerHtml = stats.criticalCount > 0
      ? '<div class="alert-banner alert-banner-danger">' +
          '<div class="alert-left">' +
            '<span class="material-symbols-rounded">warning</span>' +
            '<span><strong>Peringatan:</strong> ' + stats.criticalCount + ' tugas berstatus Kritis</span>' +
          '</div>' +
          '<button type="button" class="btn btn-sm btn-secondary" id="goToScheduleBannerBtn">Lihat Jadwal</button>' +
        '</div>'
      : '<div class="alert-banner alert-banner-success">' +
          '<div class="alert-left">' +
            '<span class="material-symbols-rounded">verified</span>' +
            '<span><strong>Terkendali:</strong> Tidak ada tugas berstatus Kritis saat ini.</span>' +
          '</div>' +
        '</div>';

    var tasksHtml = upcomingActive.length > 0
      ? upcomingActive.map(function (t) { return buildTaskCardHtml(t, false); }).join('')
      : '<div class="card empty-state">' +
          '<span class="material-symbols-rounded">task_alt</span>' +
          '<p>Semua tugas pekan ini sudah selesai! Tambahkan tugas baru untuk mulai memprioritaskan.</p>' +
        '</div>';

    var immediateReminders = stats.reminders.filter(function (r) { return r.isImmediate; });
    var shownReminders = immediateReminders.length > 0 ? immediateReminders : stats.reminders.slice(0, 2);

    var remindersHtml = shownReminders.length > 0
      ? shownReminders.map(function (rem) {
          return (
            '<div class="reminder-pill-card">' +
              '<span class="material-symbols-rounded">notifications_active</span>' +
              '<div>' +
                '<div style="font-weight:600;color:var(--text-main);">Pengingat: ' + escapeHtml(rem.title) + ' (' + escapeHtml(rem.tag) + ')</div>' +
                '<div style="font-size:11.8px;color:var(--text-muted);">' + escapeHtml(rem.course) + '</div>' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<div style="font-size:12.8px;color:var(--text-muted);padding:8px 0;">Tidak ada pengingat mendesak untuk H-3 / H-1 saat ini.</div>';

    mainContent.innerHTML =
      '<div class="page-header">' +
        '<div>' +
          '<h1 class="page-title">Prioritas pekan ini</h1>' +
          '<p class="page-subtitle">Urutan tugas dihitung otomatis berdasarkan bobot nilai, tenggat, dan tingkat kesulitan.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-primary" id="btnAddTaskHome">' +
            '<span class="material-symbols-rounded">add</span>' +
            'Tambah tugas' +
          '</button>' +
        '</div>' +
      '</div>' +
      bannerHtml +
      '<div class="beranda-grid">' +
        '<section class="task-list" aria-label="Daftar tugas prioritas">' +
          tasksHtml +
        '</section>' +
        '<aside class="summary-widget" aria-label="Ringkasan Pekan Ini">' +
          '<div class="card">' +
            '<h2 class="card-title">Ringkasan pekan ini</h2>' +
            '<div style="display:flex;flex-direction:column;gap:18px;">' +
              '<div class="progress-block">' +
                '<div class="progress-label-row">' +
                  '<span>Tugas selesai: ' + stats.completedCount + ' dari ' + stats.totalTasks + '</span>' +
                  '<span>' + stats.completionPct + '%</span>' +
                '</div>' +
                '<div class="progress-track"><div class="progress-fill" style="width:' + stats.completionPct + '%"></div></div>' +
              '</div>' +
              '<div class="progress-block">' +
                '<div class="progress-label-row">' +
                  '<span>Jam belajar terjadwal: ' + Priority.formatNumber(stats.schedule.totalScheduledHours) + ' jam</span>' +
                  '<span>' + stats.schedulePct + '%</span>' +
                '</div>' +
                '<div class="progress-track"><div class="progress-fill accent" style="width:' + stats.schedulePct + '%"></div></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="card">' +
            '<h2 class="card-title">' +
              '<span>Pengingat aktif</span>' +
              '<button type="button" class="btn-link" id="goToReminderSettings">Atur</button>' +
            '</h2>' +
            '<div class="reminder-mini-list">' + remindersHtml + '</div>' +
          '</div>' +
        '</aside>' +
      '</div>';

    document.getElementById('btnAddTaskHome').addEventListener('click', function () {
      setRoute('tambah-tugas');
    });
    var bannerBtn = document.getElementById('goToScheduleBannerBtn');
    if (bannerBtn) {
      bannerBtn.addEventListener('click', function () { setRoute('jadwal'); });
    }
    document.getElementById('goToReminderSettings').addEventListener('click', function () {
      setRoute('progres');
    });
    bindTaskListEvents(mainContent);
  }

  /* =========================================================
   * HALAMAN TUGAS (MANAJEMEN LENGKAP)
   * ========================================================= */
  function renderTugasView() {
    var allSorted = Priority.sortTasksByPriority(state.tasks);
    var filtered = allSorted.filter(function (task) {
      var p = Priority.calculatePriority(task);
      var q = taskFilters.query.trim().toLowerCase();
      if (q && task.title.toLowerCase().indexOf(q) === -1 && task.course.toLowerCase().indexOf(q) === -1) {
        return false;
      }
      if (taskFilters.status === 'aktif' && (task.completed || p.daysRemaining < 0)) return false;
      if (taskFilters.status === 'selesai' && !task.completed) return false;
      if (taskFilters.status === 'terlambat' && (task.completed || p.daysRemaining >= 0)) return false;
      if (taskFilters.category !== 'semua' && p.category.key !== taskFilters.category) return false;
      if (taskFilters.course !== 'semua' && task.course !== taskFilters.course) return false;
      return true;
    });

    var courseOptions = state.courses.map(function (c) {
      return '<option value="' + escapeHtml(c.name) + '"' + (taskFilters.course === c.name ? ' selected' : '') + '>' + escapeHtml(c.name) + '</option>';
    }).join('');

    var cardsHtml = filtered.length > 0
      ? filtered.map(function (t) { return buildTaskCardHtml(t, true); }).join('')
      : '<div class="card empty-state">' +
          '<span class="material-symbols-rounded">search_off</span>' +
          '<p>Tidak ada tugas yang sesuai dengan filter saat ini.</p>' +
        '</div>';

    mainContent.innerHTML =
      '<div class="page-header">' +
        '<div>' +
          '<h1 class="page-title">Daftar semua tugas</h1>' +
          '<p class="page-subtitle">Kelola seluruh tugas kuliah, pantau tenggat, dan lihat rincian skor prioritas.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-primary" id="btnAddTaskList">' +
            '<span class="material-symbols-rounded">add</span>' +
            'Tambah tugas' +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="filter-bar">' +
        '<input type="search" class="form-control filter-search" id="filterQuery" placeholder="Cari nama tugas atau mata kuliah..." value="' + escapeHtml(taskFilters.query) + '" />' +
        '<select class="form-control" id="filterStatus">' +
          '<option value="semua"' + (taskFilters.status === 'semua' ? ' selected' : '') + '>Semua Status</option>' +
          '<option value="aktif"' + (taskFilters.status === 'aktif' ? ' selected' : '') + '>Berjalan</option>' +
          '<option value="selesai"' + (taskFilters.status === 'selesai' ? ' selected' : '') + '>Selesai</option>' +
          '<option value="terlambat"' + (taskFilters.status === 'terlambat' ? ' selected' : '') + '>Terlambat</option>' +
        '</select>' +
        '<select class="form-control" id="filterCategory">' +
          '<option value="semua"' + (taskFilters.category === 'semua' ? ' selected' : '') + '>Semua Prioritas</option>' +
          '<option value="kritis"' + (taskFilters.category === 'kritis' ? ' selected' : '') + '>Kritis (≥ 60)</option>' +
          '<option value="penting"' + (taskFilters.category === 'penting' ? ' selected' : '') + '>Penting (30–59)</option>' +
          '<option value="aman"' + (taskFilters.category === 'aman' ? ' selected' : '') + '>Aman (&lt; 30)</option>' +
        '</select>' +
        '<select class="form-control" id="filterCourse">' +
          '<option value="semua">Semua Mata Kuliah</option>' +
          courseOptions +
        '</select>' +
      '</div>' +
      '<section class="task-list">' + cardsHtml + '</section>';

    document.getElementById('btnAddTaskList').addEventListener('click', function () {
      setRoute('tambah-tugas');
    });
    document.getElementById('filterQuery').addEventListener('input', function (e) {
      taskFilters.query = e.target.value;
      renderTugasView();
    });
    document.getElementById('filterStatus').addEventListener('change', function (e) {
      taskFilters.status = e.target.value;
      renderTugasView();
    });
    document.getElementById('filterCategory').addEventListener('change', function (e) {
      taskFilters.category = e.target.value;
      renderTugasView();
    });
    document.getElementById('filterCourse').addEventListener('change', function (e) {
      taskFilters.course = e.target.value;
      renderTugasView();
    });
    bindTaskListEvents(mainContent);
  }

  /* =========================================================
   * LAYAR 2: TAMBAH TUGAS (FORM & TRANSPARANSI HITUNG)
   * ========================================================= */
  function renderTambahTugasView() {
    var existing = editingTaskId ? findTaskById(editingTaskId) : null;
    var defaults = lastSavedDraft || existing || {
      title: '',
      course: state.courses.length ? state.courses[0].name : 'Umum',
      type: 'Tugas',
      deadline: Store.formatDateOffset(3),
      weight: 20,
      difficulty: 2,
      estimatedHours: 3
    };

    var courseOptions = state.courses.length
      ? state.courses.map(function (c) {
          return '<option value="' + escapeHtml(c.name) + '"' + (defaults.course === c.name ? ' selected' : '') + '>' + escapeHtml(c.name) + '</option>';
        }).join('')
      : '<option value="Umum" selected>Umum (Tambahkan Mata Kuliah terlebih dahulu)</option>';

    var types = ['Tugas', 'Laporan', 'UTS', 'UAS', 'Kuis', 'Proyek'];
    var typeOptions = types.map(function (tp) {
      return '<option value="' + tp + '"' + (defaults.type === tp ? ' selected' : '') + '>' + tp + '</option>';
    }).join('');

    mainContent.innerHTML =
      '<div class="page-header">' +
        '<div>' +
          '<h1 class="page-title">' + (existing ? 'Edit tugas' : 'Tambah tugas') + '</h1>' +
          '<p class="page-subtitle">Skor prioritas F1 dihitung otomatis beserta transparansi rincian rumusnya.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-secondary" id="backFromAddTask">' +
            '<span class="material-symbols-rounded">arrow_back</span>' +
            'Kembali ke Beranda' +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="add-task-grid">' +
        '<div class="card">' +
          '<h2 class="card-title">Detail tugas mahasiswa</h2>' +
          '<form id="taskForm" class="form-grid">' +
            '<div class="form-group full-span">' +
              '<label class="form-label" for="inputTitle">Nama tugas</label>' +
              '<input type="text" id="inputTitle" class="form-control" required placeholder="Contoh: Laporan Praktikum Basis Data" value="' + escapeHtml(defaults.title) + '" />' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="inputCourse">Mata Kuliah</label>' +
              '<select id="inputCourse" class="form-control">' + courseOptions + '</select>' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="inputType">Jenis</label>' +
              '<select id="inputType" class="form-control">' + typeOptions + '</select>' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="inputDeadline">Tenggat</label>' +
              '<input type="date" id="inputDeadline" class="form-control" required value="' + escapeHtml(defaults.deadline) + '" />' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="inputWeight">Bobot nilai (%)</label>' +
              '<input type="number" id="inputWeight" class="form-control" min="1" max="100" step="1" required value="' + escapeHtml(defaults.weight) + '" />' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="inputDifficulty">Kesulitan (1–3)</label>' +
              '<select id="inputDifficulty" class="form-control">' +
                '<option value="1"' + (Number(defaults.difficulty) === 1 ? ' selected' : '') + '>1 = Mudah</option>' +
                '<option value="2"' + (Number(defaults.difficulty) === 2 ? ' selected' : '') + '>2 = Sedang</option>' +
                '<option value="3"' + (Number(defaults.difficulty) === 3 ? ' selected' : '') + '>3 = Sulit</option>' +
              '</select>' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="inputHours">Estimasi durasi (jam)</label>' +
              '<input type="number" id="inputHours" class="form-control" min="0.5" max="40" step="0.5" required value="' + escapeHtml(defaults.estimatedHours) + '" />' +
            '</div>' +
            '<div class="form-group full-span" style="margin-top:6px;">' +
              '<button type="submit" class="btn btn-primary" style="width:100%;">' +
                '<span class="material-symbols-rounded">calculate</span>' +
                (existing ? 'Perbarui dan hitung ulang prioritas' : 'Simpan dan hitung prioritas') +
              '</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
        '<div class="card" id="instantCalcCard">' +
          '<h2 class="card-title">Hasil perhitungan instant</h2>' +
          '<div id="savedConfirmationSlot"></div>' +
          '<div id="instantCalcPreview"></div>' +
        '</div>' +
      '</div>';

    var form = document.getElementById('taskForm');
    var inputs = ['inputTitle', 'inputCourse', 'inputType', 'inputDeadline', 'inputWeight', 'inputDifficulty', 'inputHours'];

    function readDraftFromForm() {
      return {
        id: existing ? existing.id : null,
        title: document.getElementById('inputTitle').value.trim(),
        course: document.getElementById('inputCourse').value,
        type: document.getElementById('inputType').value,
        deadline: document.getElementById('inputDeadline').value,
        weight: Number(document.getElementById('inputWeight').value) || 0,
        difficulty: Number(document.getElementById('inputDifficulty').value) || 1,
        estimatedHours: Number(document.getElementById('inputHours').value) || 1
      };
    }

    function updateInstantPreview(isJustSaved) {
      var draft = readDraftFromForm();
      var activeTasks = state.tasks.filter(function (t) {
        return !t.completed && Priority.getDaysRemaining(t.deadline) >= 0;
      });
      var rankResult = Priority.computeTaskRank(draft, activeTasks);
      var p = rankResult.priority;

      var reasonsHtml = p.reasons.map(function (reason, index) {
        return (
          '<li class="reason-item">' +
            '<span class="reason-num">' + (index + 1) + '</span>' +
            '<span>' + escapeHtml(reason) + '</span>' +
          '</li>'
        );
      }).join('');

      document.getElementById('instantCalcPreview').innerHTML =
        '<div class="preview-score-box">' +
          '<div>' +
            '<div style="font-size:12.5px;color:var(--text-muted);margin-bottom:4px;">Skor prioritas</div>' +
            '<div class="preview-score-number">Skor prioritas: ' + escapeHtml(p.scoreText) + '</div>' +
          '</div>' +
          renderBadge(p.category) +
        '</div>' +
        '<ul class="reason-list">' + reasonsHtml + '</ul>' +
        '<div class="alert-banner alert-banner-info" style="margin-bottom:0;">' +
          '<div class="alert-left">' +
            '<span class="material-symbols-rounded">info</span>' +
            '<span>Tugas masuk urutan <strong>ke-' + rankResult.rank + '</strong> pada daftar prioritas (' + rankResult.totalActive + ' tugas aktif).</span>' +
          '</div>' +
        '</div>';

      var confSlot = document.getElementById('savedConfirmationSlot');
      if (isJustSaved) {
        confSlot.innerHTML =
          '<div class="alert-banner alert-banner-success" style="margin-bottom:16px;">' +
            '<div class="alert-left">' +
              '<span class="material-symbols-rounded">check_circle</span>' +
              '<span><strong>Tugas disimpan!</strong> Skor prioritas dan jadwal mingguan telah diperbarui.</span>' +
            '</div>' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" class="btn btn-sm btn-primary" id="btnSavedToHome">Ke Beranda</button>' +
              '<button type="button" class="btn btn-sm btn-secondary" id="btnSavedToSchedule">Jadwal</button>' +
            '</div>' +
          '</div>';
        document.getElementById('btnSavedToHome').addEventListener('click', function () { setRoute('beranda'); });
        document.getElementById('btnSavedToSchedule').addEventListener('click', function () { setRoute('jadwal'); });
      } else {
        confSlot.innerHTML = '';
      }
    }

    inputs.forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener('input', function () { updateInstantPreview(false); });
      el.addEventListener('change', function () { updateInstantPreview(false); });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var draft = readDraftFromForm();
      if (!draft.title) {
        showToast('Nama tugas wajib diisi.', 'error');
        return;
      }

      if (existing) {
        existing.title = draft.title;
        existing.course = draft.course;
        existing.type = draft.type;
        existing.deadline = draft.deadline;
        existing.weight = draft.weight;
        existing.difficulty = draft.difficulty;
        existing.estimatedHours = draft.estimatedHours;
        lastSavedDraft = Object.assign({}, existing);
        showToast('Tugas berhasil diperbarui dan prioritas dihitung ulang.', 'check_circle');

        if (Api && Api.isAuthenticated()) {
          Api.updateTask(existing.id, draft).then(function (updated) {
            Object.assign(existing, updated);
            Store.saveState(state);
            updateInstantPreview(true);
          }).catch(function (err) {
            showToast('Gagal menyimpan perubahan ke server: ' + err.message, 'error');
          });
        }
      } else {
        var newTask = {
          id: 'tsk-' + Date.now(),
          title: draft.title,
          course: draft.course,
          type: draft.type,
          deadline: draft.deadline,
          weight: draft.weight,
          difficulty: draft.difficulty,
          estimatedHours: draft.estimatedHours,
          completed: false,
          completedWeek: null
        };
        state.tasks.push(newTask);
        editingTaskId = newTask.id;
        lastSavedDraft = Object.assign({}, newTask);
        showToast('Tugas baru disimpan! Skor prioritas dihitung otomatis.', 'check_circle');

        if (Api && Api.isAuthenticated()) {
          Api.createTask(draft).then(function (created) {
            Object.assign(newTask, created);
            editingTaskId = created.id;
            lastSavedDraft = Object.assign({}, newTask);
            Store.saveState(state);
            updateInstantPreview(true);
          }).catch(function (err) {
            showToast('Gagal menyimpan tugas baru ke server: ' + err.message, 'error');
          });
        }
      }

      Store.saveState(state);
      updateInstantPreview(true);
    });

    document.getElementById('backFromAddTask').addEventListener('click', function () {
      setRoute('beranda');
    });

    updateInstantPreview(false);
  }

  /* =========================================================
   * LAYAR 3: JADWAL BELAJAR MINGGU INI
   * ========================================================= */
  function toggleSlotAvailability(dayId, slotId) {
    var key = dayId + '_' + slotId;
    state.availability.freeMap[key] = !state.availability.freeMap[key];
    Store.saveState(state);
    renderJadwalView();

    if (Api && Api.isAuthenticated()) {
      Api.updateAvailability(state.availability).catch(function (err) {
        showToast('Gagal menyimpan slot ke server: ' + err.message, 'error');
      });
    }
  }

  function openAvailabilityModal() {
    var slots = state.availability.slots || Scheduler.DEFAULT_TIME_SLOTS;
    var days = Scheduler.DAYS;

    function buildMatrixRows() {
      return slots.map(function (slot) {
        var cells = days.map(function (day) {
          var key = day.id + '_' + slot.id;
          var active = Boolean(state.availability.freeMap[key]);
          return (
            '<td>' +
              '<button type="button" class="matrix-toggle ' + (active ? 'active' : '') + '" data-day="' + day.id + '" data-slot="' + slot.id + '" aria-pressed="' + active + '">' +
                '<span class="material-symbols-rounded" style="font-size:18px;">' + (active ? 'check' : 'close') + '</span>' +
              '</button>' +
            '</td>'
          );
        }).join('');
        return '<tr><td><strong>' + escapeHtml(slot.label) + '</strong><br><span style="font-size:11px;color:var(--text-muted);">' + slot.duration + ' jam</span></td>' + cells + '</tr>';
      }).join('');
    }

    var dayHeaders = days.map(function (d) { return '<th>' + d.label + '</th>'; }).join('');

    openModal(
      'Atur Jam Kosong Mingguan',
      '<p style="margin-top:0;font-size:13px;color:var(--text-muted);">Pilih slot waktu kosong yang tersedia untuk belajar. Sistem akan membagi sesi otomatis mulai dari tugas dengan skor prioritas F1 tertinggi.</p>' +
      '<div class="form-grid" style="margin-bottom:14px;">' +
        '<div class="form-group">' +
          '<label class="form-label" for="inputMaxDaily">Batas belajar per hari (jam)</label>' +
          '<input type="number" id="inputMaxDaily" class="form-control" min="1" max="12" step="1" value="' + escapeHtml(state.availability.maxHoursPerDay || 4) + '" />' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="inputWeeklyGoal">Target belajar mingguan (jam)</label>' +
          '<input type="number" id="inputWeeklyGoal" class="form-control" min="4" max="60" step="1" value="' + escapeHtml(state.availability.weeklyGoalHours || 20) + '" />' +
        '</div>' +
      '</div>' +
      '<div style="overflow-x:auto;">' +
        '<table class="availability-matrix">' +
          '<thead><tr><th>Waktu</th>' + dayHeaders + '</tr></thead>' +
          '<tbody id="availabilityMatrixBody">' + buildMatrixRows() + '</tbody>' +
        '</table>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px;">' +
        '<button type="button" class="btn btn-sm btn-secondary" id="btnAddMorningSlot">' +
          '<span class="material-symbols-rounded">add</span>' +
          'Tambah / Hapus Slot Siang (13-15)' +
        '</button>' +
        '<button type="button" class="btn btn-primary" id="btnSaveAvailability">Terapkan Jadwal</button>' +
      '</div>'
    );

    function bindMatrixButtons() {
      var btns = modalBody.querySelectorAll('.matrix-toggle');
      btns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var key = btn.getAttribute('data-day') + '_' + btn.getAttribute('data-slot');
          state.availability.freeMap[key] = !state.availability.freeMap[key];
          var active = Boolean(state.availability.freeMap[key]);
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
          btn.querySelector('.material-symbols-rounded').textContent = active ? 'check' : 'close';
        });
      });
    }

    bindMatrixButtons();

    document.getElementById('btnAddMorningSlot').addEventListener('click', function () {
      var idx = state.availability.slots.findIndex(function (s) { return s.id === '13-15'; });
      if (idx === -1) {
        state.availability.slots.unshift({ id: '13-15', label: '13-15', duration: 2 });
      } else {
        state.availability.slots.splice(idx, 1);
      }
      slots = state.availability.slots;
      document.getElementById('availabilityMatrixBody').innerHTML = buildMatrixRows();
      bindMatrixButtons();
    });

    document.getElementById('btnSaveAvailability').addEventListener('click', function () {
      var maxDaily = Number(document.getElementById('inputMaxDaily').value) || 4;
      var weeklyGoal = Number(document.getElementById('inputWeeklyGoal').value) || 20;
      state.availability.maxHoursPerDay = Math.max(1, Math.min(12, maxDaily));
      state.availability.weeklyGoalHours = Math.max(4, Math.min(60, weeklyGoal));
      Store.saveState(state);
      closeModal();
      showToast('Jam kosong berhasil disimpan dan jadwal dihitung ulang.', 'event_available');
      renderJadwalView();

      if (Api && Api.isAuthenticated()) {
        Api.updateAvailability(state.availability).catch(function (err) {
          showToast('Gagal sinkronisasi jam kosong ke server: ' + err.message, 'error');
        });
      }
    });
  }

  function renderJadwalView() {
    var schedule = Scheduler.generateWeeklySchedule(state.tasks, state.availability);

    var alertHtml = schedule.isOverloaded
      ? '<div class="alert-banner alert-banner-danger">' +
          '<div class="alert-left">' +
            '<span class="material-symbols-rounded">warning</span>' +
            '<span>' + escapeHtml(schedule.overloadSummary.message) + '</span>' +
          '</div>' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btnAddSlotFromAlert">Tambah Jam Kosong</button>' +
        '</div>'
      : '<div class="alert-banner alert-banner-success">' +
          '<div class="alert-left">' +
            '<span class="material-symbols-rounded">event_available</span>' +
            '<span><strong>Kapasitas mencukupi:</strong> Seluruh ' + Priority.formatNumber(schedule.totalRequiredHours) + ' jam kebutuhan tugas berhasil dialokasikan pada ' + Priority.formatNumber(schedule.effectiveCapacityHours) + ' jam kosong efektif.</span>' +
          '</div>' +
        '</div>';

    var dayHeaders = schedule.days.map(function (d) {
      return (
        '<th>' + d.label +
        '<div style="font-size:11px;font-weight:400;color:var(--text-muted);">' + Priority.formatNumber(schedule.dayUsedHours[d.id]) + ' jam</div>' +
        '</th>'
      );
    }).join('');

    var rowsHtml = schedule.slots.map(function (slot) {
      var cellsHtml = schedule.days.map(function (day) {
        var cell = schedule.grid[day.id][slot.id];
        if (!cell.isFree) {
          return (
            '<td>' +
              '<div class="slot-unavailable" data-toggle-slot="1" data-day="' + day.id + '" data-slot="' + slot.id + '" title="Klik untuk jadikan Jam Kosong">' +
                'Tidak tersedia' +
              '</div>' +
            '</td>'
          );
        }

        var sessionsHtml = cell.sessions.map(function (sess) {
          return (
            '<div class="session-block ' + sess.category.key + '">' +
              '<span class="session-title">' + escapeHtml(sess.title) + '</span>' +
              '<div class="session-meta">' +
                '<span>' + Priority.formatNumber(sess.hours) + ' jam</span>' +
                '<span>Skor ' + Priority.formatNumber(sess.score) + '</span>' +
              '</div>' +
            '</div>'
          );
        }).join('');

        var freeBoxHtml = cell.freeRemaining > 0
          ? '<div class="slot-free-box" data-toggle-slot="1" data-day="' + day.id + '" data-slot="' + slot.id + '" title="Klik untuk ubah status Jam Kosong">' +
              'Jam kosong (' + Priority.formatNumber(cell.freeRemaining) + 'j)' +
            '</div>'
          : '';

        return '<td><div class="slot-cell-stack">' + sessionsHtml + freeBoxHtml + '</div></td>';
      }).join('');

      return (
        '<tr>' +
          '<td class="time-slot-cell">' +
            '<span class="time-slot-range">' + escapeHtml(slot.label) + '</span>' +
            '<span class="time-slot-hours">' + slot.duration + ' jam</span>' +
          '</td>' +
          cellsHtml +
        '</tr>'
      );
    }).join('');

    mainContent.innerHTML =
      '<div class="page-header">' +
        '<div>' +
          '<h1 class="page-title">Jadwal belajar minggu ini</h1>' +
          '<p class="page-subtitle">Alokasi sesi belajar otomatis pada jam kosong yang tersedia (' + Priority.formatNumber(schedule.totalScheduledHours) + ' dari ' + Priority.formatNumber(schedule.totalRequiredHours) + ' jam kebutuhan terjadwal).</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-primary" id="btnManageAvailability">' +
            '<span class="material-symbols-rounded">edit_calendar</span>' +
            'Atur jam kosong' +
          '</button>' +
        '</div>' +
      '</div>' +
      alertHtml +
      '<div class="schedule-legend">' +
        '<span class="schedule-legend-item"><span class="legend-swatch kritis"></span> Kritis (≥ 60)</span>' +
        '<span class="schedule-legend-item"><span class="legend-swatch penting"></span> Penting (30–59)</span>' +
        '<span class="schedule-legend-item"><span class="legend-swatch aman"></span> Aman (&lt; 30)</span>' +
        '<span class="schedule-legend-item"><span class="legend-swatch free"></span> Jam kosong</span>' +
      '</div>' +
      '<div class="schedule-table-wrap">' +
        '<table class="timetable">' +
          '<thead><tr><th>Waktu</th>' + dayHeaders + '</tr></thead>' +
          '<tbody>' + rowsHtml + '</tbody>' +
        '</table>' +
      '</div>' +
      '<div class="schedule-footer-note">' +
        '<span class="material-symbols-rounded">info</span>' +
        '<span>Batas belajar per hari: <strong>' + schedule.maxHoursPerDay + ' jam</strong>. Sesi disusun dari skor prioritas tertinggi; jadwal dihitung ulang bila tugas baru ditambah atau ditandai selesai. (Klik sel kosong untuk mengaktifkan/menonaktifkan jam kosong.)</span>' +
      '</div>';

    document.getElementById('btnManageAvailability').addEventListener('click', openAvailabilityModal);
    var alertSlotBtn = document.getElementById('btnAddSlotFromAlert');
    if (alertSlotBtn) {
      alertSlotBtn.addEventListener('click', openAvailabilityModal);
    }

    mainContent.querySelectorAll('[data-toggle-slot="1"]').forEach(function (el) {
      el.addEventListener('click', function () {
        toggleSlotAvailability(el.getAttribute('data-day'), el.getAttribute('data-slot'));
      });
    });
  }

  /* =========================================================
   * LAYAR 4: PROGRES BELAJAR & PENGINGAT
   * ========================================================= */
  function renderProgresView() {
    var stats = Store.computeProgressStats(state);

    var atRiskHtml = stats.atRiskList.length > 0
      ? stats.atRiskList.map(function (item) {
          var shortfallText = item.missingHours > 0
            ? 'Kurang alokasi ' + Priority.formatNumber(item.missingHours) + ' jam'
            : 'Prioritas Kritis (' + formatDeadlineLabel(item.priority.daysRemaining) + ')';
          return (
            '<div class="risk-item">' +
              '<div class="risk-item-top">' +
                '<span>' + escapeHtml(item.task.title) + '</span>' +
                renderBadge(item.priority.category) +
              '</div>' +
              '<div class="risk-item-sub">' + escapeHtml(item.task.course) + ' · ' + escapeHtml(shortfallText) + ' · Skor ' + escapeHtml(item.priority.scoreText) + '</div>' +
            '</div>'
          );
        }).join('')
      : '<div class="empty-state" style="padding:18px 8px;">' +
          '<span class="material-symbols-rounded">verified</span>' +
          '<div>Tidak ada tugas yang berisiko terlambat.</div>' +
        '</div>';

    var activeRemindersHtml = stats.reminders.length > 0
      ? stats.reminders.map(function (rem) {
          return (
            '<div class="reminder-pill-card">' +
              '<span class="material-symbols-rounded">notifications_active</span>' +
              '<div style="flex:1;">' +
                '<div style="font-weight:600;color:var(--text-main);">' + escapeHtml(rem.title) + ' (' + escapeHtml(rem.tag) + ')</div>' +
                '<div style="font-size:11.8px;color:var(--text-muted);">' + escapeHtml(rem.course) + ' · Aturan aktif: ' + escapeHtml(rem.rule) + '</div>' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<div class="empty-state" style="padding:16px 8px;">Tidak ada notifikasi aktif sesuai pengaturan pengingat saat ini.</div>';

    mainContent.innerHTML =
      '<div class="page-header">' +
        '<div>' +
          '<h1 class="page-title">Progres belajar</h1>' +
          '<p class="page-subtitle">Pantau penyelesaian tugas, status risiko keterlambatan, dan atur pengingat tenggat.</p>' +
        '</div>' +
      '</div>' +
      '<div class="metrics-row">' +
        '<div class="metric-card">' +
          '<div>' +
            '<div class="metric-label">Selesai</div>' +
            '<div class="metric-value">Selesai: ' + stats.completedCount + '</div>' +
            '<div class="metric-desc">Tugas tuntas tepat waktu</div>' +
          '</div>' +
          '<div class="metric-icon green"><span class="material-symbols-rounded">check_circle</span></div>' +
        '</div>' +
        '<div class="metric-card">' +
          '<div>' +
            '<div class="metric-label">Terlambat</div>' +
            '<div class="metric-value">Terlambat: ' + stats.overdueCount + '</div>' +
            '<div class="metric-desc">Melewati tenggat</div>' +
          '</div>' +
          '<div class="metric-icon red"><span class="material-symbols-rounded">schedule</span></div>' +
        '</div>' +
        '<div class="metric-card">' +
          '<div>' +
            '<div class="metric-label">Berisiko terlambat</div>' +
            '<div class="metric-value">Berisiko terlambat: ' + stats.atRiskCount + '</div>' +
            '<div class="metric-desc">Butuh sesi belajar tambahan</div>' +
          '</div>' +
          '<div class="metric-icon amber"><span class="material-symbols-rounded">warning</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="dashboard-middle-row">' +
        '<div class="card">' +
          '<h2 class="card-title">Tugas selesai per pekan</h2>' +
          '<div id="weeklyBarChart"></div>' +
        '</div>' +
        '<div class="card">' +
          '<h2 class="card-title">Status tugas</h2>' +
          '<div id="statusDoughnutChart"></div>' +
        '</div>' +
        '<div class="card">' +
          '<h2 class="card-title">' +
            '<span>Tugas berisiko terlambat</span>' +
            '<button type="button" class="btn-link" id="btnRiskToSchedule">Atur jadwal</button>' +
          '</h2>' +
          '<div class="risk-list">' + atRiskHtml + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<h2 class="card-title">Pengaturan Pengingat</h2>' +
        '<div class="reminder-settings-grid">' +
          '<div class="toggle-list">' +
            '<div class="toggle-row">' +
              '<div>' +
                '<div class="toggle-title">Pengingat H-3</div>' +
                '<div class="toggle-desc">Tampilkan notifikasi 2–3 hari sebelum tenggat tugas</div>' +
              '</div>' +
              '<label class="switch">' +
                '<input type="checkbox" id="toggleH3"' + (state.reminders.h3 ? ' checked' : '') + ' />' +
                '<span class="switch-slider"></span>' +
              '</label>' +
            '</div>' +
            '<div class="toggle-row">' +
              '<div>' +
                '<div class="toggle-title">Pengingat H-1</div>' +
                '<div class="toggle-desc">Tampilkan notifikasi mendesak ≤ 1 hari sebelum tenggat</div>' +
              '</div>' +
              '<label class="switch">' +
                '<input type="checkbox" id="toggleH1"' + (state.reminders.h1 ? ' checked' : '') + ' />' +
                '<span class="switch-slider"></span>' +
              '</label>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<div style="font-size:13px;font-weight:600;color:var(--text-main);margin-bottom:10px;">Notifikasi Aktif</div>' +
            '<div class="reminder-mini-list">' + activeRemindersHtml + '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    Charts.renderWeeklyBarChart(document.getElementById('weeklyBarChart'), stats.weeklyCompleted);
    Charts.renderStatusDoughnutChart(document.getElementById('statusDoughnutChart'), stats);

    document.getElementById('btnRiskToSchedule').addEventListener('click', function () {
      setRoute('jadwal');
    });

    document.getElementById('toggleH3').addEventListener('change', function (e) {
      state.reminders.h3 = e.target.checked;
      Store.saveState(state);
      showToast('Pengingat H-3 ' + (e.target.checked ? 'diaktifkan' : 'dinonaktifkan') + '.', 'notifications');
      renderProgresView();
      if (Api && Api.isAuthenticated()) {
        Api.updateReminders(state.reminders).catch(function (err) {
          showToast('Gagal menyimpan pengingat: ' + err.message, 'error');
        });
      }
    });

    document.getElementById('toggleH1').addEventListener('change', function (e) {
      state.reminders.h1 = e.target.checked;
      Store.saveState(state);
      showToast('Pengingat H-1 ' + (e.target.checked ? 'diaktifkan' : 'dinonaktifkan') + '.', 'notifications');
      renderProgresView();
      if (Api && Api.isAuthenticated()) {
        Api.updateReminders(state.reminders).catch(function (err) {
          showToast('Gagal menyimpan pengingat: ' + err.message, 'error');
        });
      }
    });
  }

  /* =========================================================
   * HALAMAN MATA KULIAH
   * ========================================================= */
  function openCourseModal(courseId) {
    var existing = null;
    if (courseId) {
      for (var i = 0; i < state.courses.length; i++) {
        if (String(state.courses[i].id) === String(courseId)) { existing = state.courses[i]; break; }
      }
    }
    var val = existing || { name: '', code: '', sks: 3, lecturer: '', color: '#2B3378' };

    openModal(
      existing ? 'Edit Mata Kuliah' : 'Tambah Mata Kuliah',
      '<form id="courseForm" class="form-grid">' +
        '<div class="form-group full-span">' +
          '<label class="form-label" for="courseName">Nama Mata Kuliah</label>' +
          '<input type="text" id="courseName" class="form-control" required value="' + escapeHtml(val.name) + '" placeholder="Contoh: Algoritma & Pemrograman" />' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="courseCode">Kode MK</label>' +
          '<input type="text" id="courseCode" class="form-control" required value="' + escapeHtml(val.code) + '" placeholder="IF2110" />' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="courseSks">Jumlah SKS</label>' +
          '<input type="number" id="courseSks" class="form-control" min="1" max="6" required value="' + escapeHtml(val.sks) + '" />' +
        '</div>' +
        '<div class="form-group full-span">' +
          '<label class="form-label" for="courseLecturer">Dosen Pengampu</label>' +
          '<input type="text" id="courseLecturer" class="form-control" value="' + escapeHtml(val.lecturer) + '" placeholder="Nama dosen" />' +
        '</div>' +
        '<div class="form-group full-span" style="display:flex;flex-direction:row;justify-content:flex-end;gap:10px;margin-top:6px;">' +
          '<button type="button" class="btn btn-secondary" id="cancelCourseModal">Batal</button>' +
          '<button type="submit" class="btn btn-primary">Simpan Mata Kuliah</button>' +
        '</div>' +
      '</form>'
    );

    document.getElementById('cancelCourseModal').addEventListener('click', closeModal);
    document.getElementById('courseForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = document.getElementById('courseName').value.trim();
      var code = document.getElementById('courseCode').value.trim();
      var sks = Number(document.getElementById('courseSks').value) || 3;
      var lecturer = document.getElementById('courseLecturer').value.trim();
      if (!name) return;

      if (existing) {
        var oldName = existing.name;
        existing.name = name;
        existing.code = code;
        existing.sks = sks;
        existing.lecturer = lecturer;
        state.tasks.forEach(function (t) {
          if (t.course === oldName) t.course = name;
        });
        showToast('Mata kuliah diperbarui.', 'check_circle');

        if (Api && Api.isAuthenticated()) {
          Api.updateCourse(existing.id, {
            name: name,
            code: code,
            sks: sks,
            lecturer: lecturer
          }).then(function (updated) {
            Object.assign(existing, updated);
            Store.saveState(state);
            renderMatkulView();
          }).catch(function (err) {
            showToast('Gagal memperbarui mata kuliah di server: ' + err.message, 'error');
          });
        }
      } else {
        var palette = ['#2B3378', '#F26B43', '#F5A83A', '#2E7D32'];
        var newCourse = {
          id: 'crs-' + Date.now(),
          name: name,
          code: code,
          sks: sks,
          lecturer: lecturer || 'Dosen Pengampu',
          color: palette[state.courses.length % palette.length]
        };
        state.courses.push(newCourse);
        showToast('Mata kuliah "' + name + '" ditambahkan.', 'menu_book');

        if (Api && Api.isAuthenticated()) {
          Api.createCourse({
            name: newCourse.name,
            code: newCourse.code,
            sks: newCourse.sks,
            lecturer: newCourse.lecturer,
            color: newCourse.color
          }).then(function (created) {
            Object.assign(newCourse, created);
            Store.saveState(state);
            renderMatkulView();
          }).catch(function (err) {
            showToast('Gagal menyimpan mata kuliah ke server: ' + err.message, 'error');
          });
        }
      }

      Store.saveState(state);
      closeModal();
      renderMatkulView();
    });
  }

  function renderMatkulView() {
    var cardsHtml = state.courses.map(function (course) {
      var courseTasks = state.tasks.filter(function (t) { return t.course === course.name; });
      var activeCount = courseTasks.filter(function (t) { return !t.completed; }).length;
      var totalHours = courseTasks.filter(function (t) { return !t.completed; }).reduce(function (acc, t) {
        return acc + (Number(t.estimatedHours) || 0);
      }, 0);

      return (
        '<article class="card course-card" style="border-top-color:' + escapeHtml(course.color || '#2B3378') + ';">' +
          '<div class="course-header">' +
            '<div>' +
              '<span class="course-code">' + escapeHtml(course.code) + ' · ' + course.sks + ' SKS</span>' +
              '<h3 style="margin:8px 0 2px;font-size:16px;font-weight:700;color:var(--text-main);">' + escapeHtml(course.name) + '</h3>' +
              '<div style="font-size:12.5px;color:var(--text-muted);">' + escapeHtml(course.lecturer) + '</div>' +
            '</div>' +
            '<div style="display:flex;gap:4px;">' +
              '<button type="button" class="icon-btn" data-edit-course="' + escapeHtml(course.id) + '" title="Edit mata kuliah"><span class="material-symbols-rounded">edit</span></button>' +
              '<button type="button" class="icon-btn danger" data-delete-course="' + escapeHtml(course.id) + '" title="Hapus mata kuliah"><span class="material-symbols-rounded">delete</span></button>' +
            '</div>' +
          '</div>' +
          '<div class="course-stats">' +
            '<div><span>Tugas aktif</span><strong>' + activeCount + '</strong></div>' +
            '<div><span>Estimasi belajar</span><strong>' + Priority.formatNumber(totalHours) + ' jam</strong></div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    mainContent.innerHTML =
      '<div class="page-header">' +
        '<div>' +
          '<h1 class="page-title">Mata kuliah</h1>' +
          '<p class="page-subtitle">Daftar mata kuliah semester aktif beserta ringkasan beban tugas dan estimasi jam belajar.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-primary" id="btnAddCourse">' +
            '<span class="material-symbols-rounded">add</span>' +
            'Tambah mata kuliah' +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="course-grid">' + cardsHtml + '</div>';

    document.getElementById('btnAddCourse').addEventListener('click', function () {
      openCourseModal(null);
    });

    mainContent.querySelectorAll('[data-edit-course]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openCourseModal(btn.getAttribute('data-edit-course'));
      });
    });

    mainContent.querySelectorAll('[data-delete-course]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cid = btn.getAttribute('data-delete-course');
        if (state.courses.length <= 1) {
          showToast('Minimal harus ada 1 mata kuliah.', 'warning');
          return;
        }
        state.courses = state.courses.filter(function (c) { return String(c.id) !== String(cid); });
        Store.saveState(state);
        showToast('Mata kuliah dihapus.', 'delete');
        renderMatkulView();

        if (Api && Api.isAuthenticated()) {
          Api.deleteCourse(cid).catch(function (err) {
            showToast('Gagal menghapus mata kuliah di server: ' + err.message, 'error');
          });
        }
      });
    });
  }

  function bindTaskListEvents(container) {
    container.querySelectorAll('[data-action="toggle-complete"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toggleTaskCompletion(btn.getAttribute('data-id'));
      });
    });
    container.querySelectorAll('[data-action="reason"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openReasonModal(btn.getAttribute('data-id'));
      });
    });
    container.querySelectorAll('[data-action="edit-task"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setRoute('tambah-tugas', { taskId: btn.getAttribute('data-id') });
      });
    });
    container.querySelectorAll('[data-action="delete-task"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        deleteTask(btn.getAttribute('data-id'));
      });
    });
  }

  function renderCurrentView() {
    if (currentRoute === 'beranda') return renderBerandaView();
    if (currentRoute === 'tugas') return renderTugasView();
    if (currentRoute === 'tambah-tugas') return renderTambahTugasView();
    if (currentRoute === 'jadwal') return renderJadwalView();
    if (currentRoute === 'progres') return renderProgresView();
    if (currentRoute === 'matkul') return renderMatkulView();
    return renderBerandaView();
  }

  // Global navigation & modal bindings
  document.querySelectorAll('.sidebar-nav .nav-item').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setRoute(btn.getAttribute('data-route'));
    });
  });

  document.getElementById('mobileMenuBtn').addEventListener('click', function () {
    sidebar.classList.add('open');
    sidebarBackdrop.classList.add('open');
  });

  document.getElementById('mobileAddTaskBtn').addEventListener('click', function () {
    setRoute('tambah-tugas');
  });

  sidebarBackdrop.addEventListener('click', closeMobileSidebar);
  document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', function (e) {
    if (e.target === modalOverlay) closeModal();
  });

  function openAccountModal() {
    var authed = Api && Api.isAuthenticated();
    var user = authed ? Api.getUser() : null;

    if (authed) {
      openModal(
        'Akun & Sinkronisasi API',
        '<p style="margin-top:0;font-size:13.8px;color:var(--text-muted);">' +
          'Terhubung ke backend Laravel sebagai <strong>' + escapeHtml((user && user.name) || 'Mahasiswa') + '</strong> ' +
          '(' + escapeHtml((user && user.email) || '') + ').' +
        '</p>' +
        '<div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-top:18px;">' +
          '<button type="button" class="btn btn-secondary" id="btnCancelLogout">Tutup</button>' +
          '<button type="button" class="btn btn-secondary" id="btnResetDemoData">Reset Data Demo</button>' +
          '<button type="button" class="btn btn-accent" id="btnApiLogout">Keluar</button>' +
        '</div>'
      );
      document.getElementById('btnCancelLogout').addEventListener('click', closeModal);
      document.getElementById('btnResetDemoData').addEventListener('click', function () {
        Api.resetDemo().then(function (data) {
          applyServerState(data);
          closeModal();
          showToast('Data demo di server berhasil direset ke kondisi awal.', 'refresh');
          setRoute('beranda');
        }).catch(function (err) {
          showToast('Gagal reset data demo: ' + err.message, 'error');
        });
      });
      document.getElementById('btnApiLogout').addEventListener('click', function () {
        var logoutForm = document.getElementById('logoutForm');
        if (logoutForm) {
          logoutForm.submit();
          return;
        }
        Api.logout().then(function () {
          syncUserBadge();
          state = Store.loadState();
          closeModal();
          showToast('Berhasil keluar. Beralih ke mode lokal.', 'logout');
          renderCurrentView();
        });
      });
      return;
    }

    openModal(
      'Masuk atau Daftar Akun PlanIt',
      '<p style="margin-top:0;font-size:13.5px;color:var(--text-muted);">Hubungkan ke server Laravel (' + escapeHtml(Api ? Api.getBaseUrl() : '') + ') untuk menyimpan data ke database, atau tetap gunakan mode lokal.</p>' +
      '<div style="display:flex;gap:8px;margin-bottom:14px;">' +
        '<button type="button" class="btn btn-primary btn-sm" id="tabLoginBtn">Masuk</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="tabRegisterBtn">Daftar Baru</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="btnFillDemo" style="margin-left:auto;">Isi Akun Demo</button>' +
      '</div>' +
      '<form id="authForm" class="form-grid">' +
        '<div class="form-group full-span" id="authNameGroup" hidden>' +
          '<label class="form-label" for="authName">Nama Lengkap</label>' +
          '<input type="text" id="authName" class="form-control" placeholder="Nama mahasiswa" />' +
        '</div>' +
        '<div class="form-group full-span">' +
          '<label class="form-label" for="authEmail">Email</label>' +
          '<input type="email" id="authEmail" class="form-control" required placeholder="mahasiswa@planit.ac.id" />' +
        '</div>' +
        '<div class="form-group full-span">' +
          '<label class="form-label" for="authPassword">Kata Sandi</label>' +
          '<input type="password" id="authPassword" class="form-control" required placeholder="Minimal 8 karakter" />' +
        '</div>' +
        '<div class="form-group full-span" id="authPasswordConfirmGroup" hidden>' +
          '<label class="form-label" for="authPasswordConfirm">Konfirmasi Kata Sandi</label>' +
          '<input type="password" id="authPasswordConfirm" class="form-control" placeholder="Ulangi kata sandi" />' +
        '</div>' +
        '<div class="form-group full-span" style="display:flex;flex-direction:row;justify-content:flex-end;gap:10px;margin-top:6px;">' +
          '<button type="button" class="btn btn-secondary" id="btnResetDemoData">Reset Demo Lokal</button>' +
          '<button type="submit" class="btn btn-primary" id="btnAuthSubmit">Masuk &amp; Sinkronkan</button>' +
        '</div>' +
      '</form>'
    );

    var isRegisterMode = false;
    var tabLogin = document.getElementById('tabLoginBtn');
    var tabRegister = document.getElementById('tabRegisterBtn');
    var nameGroup = document.getElementById('authNameGroup');
    var confirmGroup = document.getElementById('authPasswordConfirmGroup');
    var submitBtn = document.getElementById('btnAuthSubmit');

    function setAuthMode(registerMode) {
      isRegisterMode = registerMode;
      nameGroup.hidden = !registerMode;
      confirmGroup.hidden = !registerMode;
      tabLogin.className = 'btn btn-sm ' + (registerMode ? 'btn-secondary' : 'btn-primary');
      tabRegister.className = 'btn btn-sm ' + (registerMode ? 'btn-primary' : 'btn-secondary');
      submitBtn.textContent = registerMode ? 'Daftar & Sinkronkan' : 'Masuk & Sinkronkan';
    }

    tabLogin.addEventListener('click', function () { setAuthMode(false); });
    tabRegister.addEventListener('click', function () { setAuthMode(true); });

    document.getElementById('btnFillDemo').addEventListener('click', function () {
      setAuthMode(false);
      document.getElementById('authEmail').value = 'mahasiswa@planit.ac.id';
      document.getElementById('authPassword').value = 'password123';
    });

    document.getElementById('btnResetDemoData').addEventListener('click', function () {
      state = Store.resetState();
      closeModal();
      showToast('Data demo lokal PlanIt berhasil direset.', 'refresh');
      setRoute('beranda');
    });

    document.getElementById('authForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var email = document.getElementById('authEmail').value.trim();
      var password = document.getElementById('authPassword').value;
      var name = document.getElementById('authName').value.trim();
      var confirm = document.getElementById('authPasswordConfirm').value;

      var promise = isRegisterMode
        ? Api.register(name || 'Mahasiswa PlanIt', email, password, confirm)
        : Api.login(email, password);

      submitBtn.disabled = true;
      promise.then(function () {
        return Api.fetchState();
      }).then(function (data) {
        applyServerState(data);
        syncUserBadge();
        closeModal();
        showToast('Berhasil terhubung ke backend Laravel!', 'cloud_done');
      }).catch(function (err) {
        showToast(err.message || 'Autentikasi gagal.', 'error');
      }).finally(function () {
        submitBtn.disabled = false;
      });
    });
  }

  document.getElementById('logoutBtn').addEventListener('click', openAccountModal);
  var studentBadgeEl = document.getElementById('studentBadge');
  if (studentBadgeEl) {
    studentBadgeEl.addEventListener('click', openAccountModal);
    studentBadgeEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openAccountModal();
      }
    });
  }

  syncUserBadge();
  renderCurrentView();
  hydrateFromApi();
})();
