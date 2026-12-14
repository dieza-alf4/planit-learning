<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="csrf-token" content="{{ csrf_token() }}" />
  <title>PlanIt: Perencana dan Pemantau Belajar Berbasis Prioritas Otomatis untuk Mahasiswa</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0,0" rel="stylesheet" />
  <link rel="stylesheet" href="{{ asset('css/styles.css') }}" />
</head>
<body>
  <div class="app-shell">
    <!-- Mobile Top Bar -->
    <header class="mobile-header">
      <button type="button" class="icon-btn" id="mobileMenuBtn" aria-label="Buka menu navigasi">
        <span class="material-symbols-rounded">menu</span>
      </button>
      <div class="mobile-brand">
        <span class="brand-logo-sm" aria-hidden="true">
          <svg viewBox="0 0 36 36" width="28" height="28" fill="none">
            <circle cx="18" cy="18" r="13" fill="#2B3378" />
            <ellipse cx="18" cy="18" rx="17" ry="6.5" transform="rotate(-22 18 18)" stroke="#F26B43" stroke-width="2.2" />
            <path d="M12.5 18.2L16.2 21.8L23.8 14.2" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
        <span>PlanIt</span>
      </div>
      <button type="button" class="btn btn-primary btn-sm" id="mobileAddTaskBtn">
        <span class="material-symbols-rounded">add</span>
        Tugas
      </button>
    </header>

    <div class="sidebar-backdrop" id="sidebarBackdrop"></div>

    <!-- Fixed Left Sidebar -->
    <aside class="sidebar" id="sidebar" aria-label="Navigasi Utama">
      <div class="sidebar-top">
        <div class="sidebar-brand">
          <div class="brand-logo" aria-hidden="true">
            <svg viewBox="0 0 40 40" width="38" height="38" fill="none">
              <circle cx="20" cy="20" r="14" fill="#2B3378" />
              <ellipse cx="20" cy="20" rx="18.5" ry="7" transform="rotate(-22 20 20)" stroke="#F26B43" stroke-width="2.3" />
              <path d="M13.5 20.2L17.8 24.4L26.5 15.8" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
          <div class="brand-text">
            <span class="brand-title">PlanIt</span>
            <span class="brand-subtitle">Perencana &amp; Pemantau Belajar</span>
          </div>
        </div>

        <nav class="sidebar-nav">
          <button type="button" class="nav-item active" data-route="beranda">
            <span class="material-symbols-rounded">home</span>
            <span>Beranda</span>
          </button>
          <button type="button" class="nav-item" data-route="tugas">
            <span class="material-symbols-rounded">assignment</span>
            <span>Tugas</span>
          </button>
          <button type="button" class="nav-item" data-route="jadwal">
            <span class="material-symbols-rounded">calendar_month</span>
            <span>Jadwal</span>
          </button>
          <button type="button" class="nav-item" data-route="progres">
            <span class="material-symbols-rounded">monitoring</span>
            <span>Progres</span>
          </button>
          <button type="button" class="nav-item" data-route="matkul">
            <span class="material-symbols-rounded">menu_book</span>
            <span>Mata Kuliah</span>
          </button>
        </nav>
      </div>

      <div class="sidebar-footer">
        <div class="student-badge" id="studentBadge" role="button" tabindex="0" title="Kelola akun &amp; data demo">
          <div class="student-avatar" id="studentAvatar">{{ strtoupper(substr($user->name, 0, 1)) }}</div>
          <div class="student-meta">
            <span class="student-name" id="studentName">{{ $user->name }}</span>
            <span class="student-term" id="studentTerm">{{ $user->email }}</span>
          </div>
        </div>
        <button type="button" class="nav-item nav-logout" id="logoutBtn">
          <span class="material-symbols-rounded">logout</span>
          <span>Keluar</span>
        </button>
        <form id="logoutForm" method="POST" action="{{ route('logout') }}" hidden>
          @csrf
        </form>
      </div>
    </aside>

    <!-- Main Content Viewport -->
    <main class="main-content" id="mainContent" tabindex="-1"></main>
  </div>

  <!-- Modal Container -->
  <div class="modal-overlay" id="modalOverlay" hidden>
    <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <div class="modal-header">
        <h3 id="modalTitle" class="modal-title">Detail</h3>
        <button type="button" class="icon-btn" id="modalCloseBtn" aria-label="Tutup dialog">
          <span class="material-symbols-rounded">close</span>
        </button>
      </div>
      <div class="modal-body" id="modalBody"></div>
    </div>
  </div>

  <!-- Toast Notification -->
  <div class="toast-container" id="toastContainer" aria-live="polite"></div>

  <script>
    window.__PLANIT_USER__ = @json($planitUser);
  </script>
  <script src="{{ asset('js/priority.js') }}"></script>
  <script src="{{ asset('js/scheduler.js') }}"></script>
  <script src="{{ asset('js/store.js') }}"></script>
  <script src="{{ asset('js/api.js') }}"></script>
  <script src="{{ asset('js/charts.js') }}"></script>
  <script src="{{ asset('js/app.js') }}"></script>
</body>
</html>
