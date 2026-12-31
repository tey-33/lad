try { var t = (JSON.parse(localStorage.getItem("lad.local")) || {}).theme; if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; } catch (e) {}
