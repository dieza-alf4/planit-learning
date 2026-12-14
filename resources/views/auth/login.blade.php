<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Masuk — PlanIt</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="{{ asset('css/styles.css') }}" />
  <style>
    .auth-page {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: linear-gradient(135deg, #F5F9FC 0%, #EAEEFA 100%);
    }
    .auth-card {
      width: 100%;
      max-width: 440px;
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 20px;
      box-shadow: 0 14px 36px rgba(30, 37, 80, 0.08);
      padding: 32px;
    }
    .auth-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 24px;
    }
    .auth-brand-title {
      font-size: 22px;
      font-weight: 700;
      color: var(--navy);
      line-height: 1.1;
    }
    .auth-brand-sub {
      font-size: 12.5px;
      color: var(--text-muted);
    }
    .auth-title {
      margin: 0 0 6px;
      font-size: 20px;
      font-weight: 700;
      color: var(--text-main);
    }
    .auth-subtitle {
      margin: 0 0 22px;
      font-size: 13.5px;
      color: var(--text-muted);
    }
    .auth-alert {
      background: var(--red-bg);
      color: var(--red);
      border-radius: 10px;
      padding: 10px 14px;
      font-size: 13px;
      margin-bottom: 16px;
    }
    .auth-field {
      margin-bottom: 16px;
    }
    .auth-field label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      color: var(--text-main);
      margin-bottom: 6px;
    }
    .auth-field input {
      width: 100%;
      padding: 11px 14px;
      border: 1px solid var(--border);
      border-radius: 10px;
      font-family: inherit;
      font-size: 14px;
      color: var(--text-main);
      background: #fff;
    }
    .auth-field input:focus {
      outline: none;
      border-color: var(--navy);
      box-shadow: 0 0 0 3px rgba(43, 51, 120, 0.1);
    }
    .auth-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 20px;
      font-size: 13px;
      color: var(--text-muted);
    }
    .auth-remember {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
    }
    .auth-actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .auth-btn {
      width: 100%;
      justify-content: center;
      padding: 12px 16px;
      border-radius: 10px;
      font-weight: 600;
      font-size: 14px;
      cursor: pointer;
      border: none;
      font-family: inherit;
    }
    .auth-btn-primary {
      background: var(--navy);
      color: #fff;
    }
    .auth-btn-primary:hover {
      background: var(--navy-hover);
    }
    .auth-btn-demo {
      background: var(--navy-soft);
      color: var(--navy);
    }
    .auth-footer {
      margin-top: 22px;
      text-align: center;
      font-size: 13.5px;
      color: var(--text-muted);
    }
    .auth-footer a {
      color: var(--navy);
      font-weight: 600;
      text-decoration: none;
    }
    .auth-footer a:hover {
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <main class="auth-page">
    <section class="auth-card">
      <div class="auth-brand">
        <svg viewBox="0 0 40 40" width="40" height="40" fill="none" aria-hidden="true">
          <circle cx="20" cy="20" r="14" fill="#2B3378" />
          <ellipse cx="20" cy="20" rx="18.5" ry="7" transform="rotate(-22 20 20)" stroke="#F26B43" stroke-width="2.3" />
          <path d="M13.5 20.2L17.8 24.4L26.5 15.8" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <div>
          <div class="auth-brand-title">PlanIt</div>
          <div class="auth-brand-sub">Perencana &amp; Pemantau Belajar</div>
        </div>
      </div>

      <h1 class="auth-title">Selamat datang kembali</h1>
      <p class="auth-subtitle">Masuk untuk mengelola prioritas tugas dan jadwal belajar mingguan Anda.</p>

      @if ($errors->any())
        <div class="auth-alert">
          {{ $errors->first() }}
        </div>
      @endif

      <form method="POST" action="{{ route('login.attempt') }}">
        @csrf
        <div class="auth-field">
          <label for="email">Email</label>
          <input type="email" id="email" name="email" value="{{ old('email') }}" required autofocus placeholder="mahasiswa@planit.ac.id" />
        </div>

        <div class="auth-field">
          <label for="password">Kata Sandi</label>
          <input type="password" id="password" name="password" required placeholder="Masukkan kata sandi" />
        </div>

        <div class="auth-row">
          <label class="auth-remember">
            <input type="checkbox" name="remember" value="1" {{ old('remember') ? 'checked' : '' }} />
            <span>Ingat saya</span>
          </label>
        </div>

        <div class="auth-actions">
          <button type="submit" class="auth-btn auth-btn-primary">Masuk</button>
          <button type="button" class="auth-btn auth-btn-demo" id="fillDemoBtn">Isi Akun Demo</button>
        </div>
      </form>

      <div class="auth-footer">
        Belum punya akun? <a href="{{ route('register') }}">Daftar sekarang</a>
      </div>
    </section>
  </main>

  <script>
    document.getElementById('fillDemoBtn').addEventListener('click', function () {
      document.getElementById('email').value = 'mahasiswa@planit.ac.id';
      document.getElementById('password').value = 'password123';
    });
  </script>
</body>
</html>
