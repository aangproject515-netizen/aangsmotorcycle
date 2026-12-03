const ApiService = {
  // URL Web App Google Apps Script (sama persis dengan ApiService.kt)
  GAS_URL: "https://script.google.com/macros/s/AKfycbxoHkLPtVKgu6FOVUnCZMD9zI8c0DIyVrq4xyfEO_D-d94lb-1p2FWHpdpvf-gaHjqnnQ/exec",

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
