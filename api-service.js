const ApiService = {
  // URL Web App Google Apps Script (sama persis dengan ApiService.kt)
  GAS_URL: "https://script.google.com/macros/s/AKfycbwtT4zm8E71byB0YJPvXCxzNZ7EUea8nXaWHlq79byb7R7JQAKHkV0XioWtD2aicHWQ/exec",

  buildTrackingUrl(noWo) {
    return `${this.GAS_URL}?wo=${encodeURIComponent(noWo)}`;
  },

  async get(params = {}) {
    const query = new URLSearchParams(params).toString();
    const url = query ? `${this.GAS_URL}?${query}` : this.GAS_URL;
    const res = await fetch(url, { method: "GET", redirect: "follow" });
    return await res.json();
  },

  async post(payload = {}) {
    const res = await fetch(this.GAS_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    return await res.json();
  }
};
