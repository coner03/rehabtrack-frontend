// El portal servido localmente utiliza exclusivamente el backend de desarrollo.
const rehabtrackLocal = window.location.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
window.REHABTRACK_API_URL = rehabtrackLocal
    ? "http://127.0.0.1:3000/api"
    : "https://backendrehabtrack.onrender.com/api";
window.REHABTRACK_DASHBOARD_ENDPOINT = "";
window.REHABTRACK_ASSIGNED_ROUTINES_ENDPOINT = "rutinas";
window.REHABTRACK_ACTIVE_ROUTINES_BY_PROFESSIONAL_ENDPOINT =
    "rutinas/profesional";
