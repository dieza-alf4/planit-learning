<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Daftar — PlanIt</title>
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
      margin-bottom: 15px;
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
      background: var(--navy);
      color: #fff;
      margin-top: 6px;
    }
    .auth-btn:hover {
      background: var(--navy-hover);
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

      <h1 class="auth-title">Buat akun PlanIt</h1>
      <p class="auth-subtitle">Mulai atur prioritas tugas kuliah dan jadwal belajar Anda secara otomatis.</p>

      @if ($errors->any())
        <div class="auth-alert">
          {{ $errors->first() }}
        </div>
      @endif

      <form method="POST" action="{{ route('register.store') }}">
        @csrf
        <div class="auth-field">
          <label for="name">Nama Lengkap</label>
          <input type="text" id="name" name="name" value="{{ old('name') }}" required autofocus placeholder="Contoh: Budi Santoso" />
        </div>

        <div class="auth-field">
          <label for="email">Email</label>
          <input type="email" id="email" name="email" value="{{ old('email') }}" required placeholder="budi@mahasiswa.ac.id" />
        </div>

        <div class="auth-field">
          <label for="password">Kata Sandi</label>
          <input type="password" id="password" name="password" required placeholder="Minimal 8 karakter" />
        </div>

        <div class="auth-field">
          <label for="password_confirmation">Konfirmasi Kata Sandi</label>
          <input type="password" id="password_confirmation" name="password_confirmation" required placeholder="Ulangi kata sandi" />
        </div>

        <button type="submit" class="auth-btn">Daftar &amp; Mulai</button>
      </form>

      <div class="auth-footer">
        Sudah punya akun? <a href="{{ route('login') }}">Masuk di sini</a>
      </div>
    </section>
  </main>
</body>
</html>
