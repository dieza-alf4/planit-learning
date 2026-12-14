(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PlanItApi = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TOKEN_KEY = 'planit_api_token';
  var USER_KEY = 'planit_api_user';
  var BASE_URL_KEY = 'planit_api_url';
  var DEFAULT_BASE_URL = (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin !== 'null')
    ? (window.location.origin + '/api')
    : 'http://localhost:8000/api';

  function getBaseUrl() {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(BASE_URL_KEY) || DEFAULT_BASE_URL;
      }
    } catch (e) { /* ignore */ }
    return DEFAULT_BASE_URL;
  }

  function getToken() {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(TOKEN_KEY) || '';
      }
    } catch (e) { /* ignore */ }
    return '';
  }

  function getUser() {
    if (typeof window !== 'undefined' && window.__PLANIT_USER__) {
      return window.__PLANIT_USER__;
    }
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(USER_KEY);
        return raw ? JSON.parse(raw) : null;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function setAuth(token, user) {
    try {
      if (typeof localStorage !== 'undefined') {
        if (token) localStorage.setItem(TOKEN_KEY, token);
        if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      }
    } catch (e) { /* ignore */ }
  }

  function clearAuth() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      }
    } catch (e) { /* ignore */ }
  }

  function isAuthenticated() {
    if (typeof window !== 'undefined' && window.__PLANIT_USER__) {
      return true;
    }
    return Boolean(getToken());
  }

  function getCsrfToken() {
    if (typeof document !== 'undefined') {
      var meta = document.querySelector('meta[name="csrf-token"]');
      return meta ? meta.getAttribute('content') : '';
    }
    return '';
  }

  function extractErrorMessage(data, fallback) {
    if (!data) return fallback;
    if (data.errors && typeof data.errors === 'object') {
      var keys = Object.keys(data.errors);
      if (keys.length && Array.isArray(data.errors[keys[0]]) && data.errors[keys[0]].length) {
        return data.errors[keys[0]][0];
      }
    }
    return data.message || fallback;
  }

  function request(path, options) {
    var opts = options || {};
    var headers = Object.assign({
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    }, opts.headers || {});

    var token = getToken();
    if (token) {
      headers['Authorization'] = 'Bearer ' + token;
    }
    var csrf = getCsrfToken();
    if (csrf) {
      headers['X-CSRF-TOKEN'] = csrf;
    }

    var fetchOpts = {
      method: opts.method || 'GET',
      headers: headers,
      credentials: 'same-origin'
    };

    if (opts.body !== undefined) {
      fetchOpts.body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
    }

    return fetch(getBaseUrl() + path, fetchOpts).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          if (res.status === 401) {
            clearAuth();
          }
          var err = new Error(extractErrorMessage(data, 'Permintaan gagal (' + res.status + ').'));
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  function login(email, password) {
    return request('/login', {
      method: 'POST',
      body: { email: email, password: password }
    }).then(function (res) {
      setAuth(res.token, res.user);
      return res;
    });
  }

  function register(name, email, password, passwordConfirmation) {
    return request('/register', {
      method: 'POST',
      body: {
        name: name,
        email: email,
        password: password,
        password_confirmation: passwordConfirmation
      }
    }).then(function (res) {
      setAuth(res.token, res.user);
      return res;
    });
  }

  function logout() {
    return request('/logout', { method: 'POST' }).catch(function () {
      return {};
    }).then(function (res) {
      clearAuth();
      return res;
    });
  }

  function fetchState() {
    return request('/state').then(function (res) {
      return res.data;
    });
  }

  function createTask(payload) {
    return request('/tasks', { method: 'POST', body: payload }).then(function (res) {
      return res.data;
    });
  }

  function updateTask(id, payload) {
    return request('/tasks/' + encodeURIComponent(id), { method: 'PUT', body: payload }).then(function (res) {
      return res.data;
    });
  }

  function toggleTask(id, completedWeek) {
    return request('/tasks/' + encodeURIComponent(id) + '/toggle', {
      method: 'PATCH',
      body: { completedWeek: completedWeek || 4 }
    }).then(function (res) {
      return res.data;
    });
  }

  function deleteTask(id) {
    return request('/tasks/' + encodeURIComponent(id), { method: 'DELETE' });
  }

  function createCourse(payload) {
    return request('/courses', { method: 'POST', body: payload }).then(function (res) {
      return res.data;
    });
  }

  function updateCourse(id, payload) {
    return request('/courses/' + encodeURIComponent(id), { method: 'PUT', body: payload }).then(function (res) {
      return res.data;
    });
  }

  function deleteCourse(id) {
    return request('/courses/' + encodeURIComponent(id), { method: 'DELETE' });
  }

  function updateAvailability(payload) {
    return request('/availability', { method: 'PUT', body: payload }).then(function (res) {
      return res.data;
    });
  }

  function updateReminders(payload) {
    return request('/reminders', { method: 'PUT', body: payload }).then(function (res) {
      return res.data;
    });
  }

  function resetDemo() {
    return request('/reset-demo', { method: 'POST' }).then(function (res) {
      return res.data;
    });
  }

  return {
    getBaseUrl: getBaseUrl,
    getToken: getToken,
    getUser: getUser,
    setAuth: setAuth,
    clearAuth: clearAuth,
    isAuthenticated: isAuthenticated,
    login: login,
    register: register,
    logout: logout,
    fetchState: fetchState,
    createTask: createTask,
    updateTask: updateTask,
    toggleTask: toggleTask,
    deleteTask: deleteTask,
    createCourse: createCourse,
    updateCourse: updateCourse,
    deleteCourse: deleteCourse,
    updateAvailability: updateAvailability,
    updateReminders: updateReminders,
    resetDemo: resetDemo
  };
}));
