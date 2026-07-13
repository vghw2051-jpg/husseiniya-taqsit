// js/login.js

(function () {
  if (Api.isLoggedIn()) {
    location.href = 'app.html';
    return;
  }

  const form = document.getElementById('loginForm');
  const errorBox = document.getElementById('loginError');
  const btn = document.getElementById('loginBtn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.classList.remove('show');

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    btn.disabled = true;
    btn.textContent = 'جاري تسجيل الدخول...';

    try {
      const data = await Api.post('/api/auth/login', { username, password });
      Api.setSession(data.token, data.username);
      location.href = 'app.html';
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.add('show');
      btn.disabled = false;
      btn.textContent = 'تسجيل الدخول';
    }
  });
})();
