// js/api.js
// طبقة اتصال موحّدة مع الـ API

const Api = (function () {
  const TOKEN_KEY = 'hus_taqsit_token';
  const USER_KEY = 'hus_taqsit_user';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }
  function setSession(token, username) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, username || '');
  }
  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
  function getUsername() {
    return localStorage.getItem(USER_KEY) || '';
  }
  function isLoggedIn() {
    return !!getToken();
  }

  async function request(method, url, body) {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;

    let res;
    try {
      res = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      throw new Error('تعذّر الاتصال بالخادم. تأكد من تشغيل الخادم.');
    }

    if (res.status === 401) {
      clearSession();
      if (!location.pathname.endsWith('index.html') && location.pathname !== '/') {
        location.href = 'index.html';
      }
      throw new Error('انتهت الجلسة، الرجاء تسجيل الدخول مجدداً');
    }

    let data = null;
    const text = await res.text();
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }

    if (!res.ok) {
      throw new Error((data && data.error) || 'حدث خطأ غير متوقع');
    }
    return data;
  }

  return {
    getToken, setSession, clearSession, getUsername, isLoggedIn,
    get: (url) => request('GET', url),
    post: (url, body) => request('POST', url, body),
    put: (url, body) => request('PUT', url, body),
    del: (url) => request('DELETE', url),
  };
})();
