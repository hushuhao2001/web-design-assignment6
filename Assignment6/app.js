const API_BASE = "https://swapi.py4e.com/api/starships/";
const els = {
  results: document.getElementById("results"),
  tpl: document.getElementById("ship-tpl"),
  status: document.getElementById("status"),
  empty: document.getElementById("empty"),
  prev: document.getElementById("prev-btn"),
  next: document.getElementById("next-btn"),
  form: document.getElementById("search-form"),
  clear: document.getElementById("clear-btn"),
  query: document.getElementById("query"),
  modal: document.getElementById("modal"),
  modalContent: document.getElementById("modal-content"),
  modalClose: document.getElementById("modal-close")
};
let state = { next: null, prev: null, endpoint: API_BASE };
function fetchWithTimeout(resource, options = {}) {
  const { timeout = 10000 } = options;
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  return fetch(resource, { ...options, signal: controller.signal }).finally(() => clearTimeout(id));
}
function debounce(fn, delay = 400) {
  let t = null;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
}
function setLoading(isLoading) {
  const container = document.querySelector("main");
  container.classList.toggle("loading", isLoading);
  els.prev.disabled = isLoading || !state.prev;
  els.next.disabled = isLoading || !state.next;
}
function renderList(items = []) {
  const frag = document.createDocumentFragment();
  items.forEach((ship) => {
    const node = els.tpl.content.cloneNode(true);
    const li = node.querySelector(".ship");
    li.addEventListener("click", () => openDetails(ship.url));
    li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDetails(ship.url); } });
    node.querySelector(".ship__name").textContent = ship.name;
    node.querySelector('[data-field="model"]').textContent = ship.model;
    node.querySelector('[data-field="manufacturer"]').textContent = ship.manufacturer;
    node.querySelector('[data-field="cost_in_credits"]').textContent = ship.cost_in_credits;
    node.querySelector('[data-field="crew"]').textContent = ship.crew;
    node.querySelector('[data-field="passengers"]').textContent = ship.passengers;
    node.querySelector('[data-field="hyperdrive_rating"]').textContent = ship.hyperdrive_rating;
    frag.appendChild(node);
  });
  els.results.appendChild(frag);
}
function updatePager() {
  els.prev.disabled = !state.prev;
  els.next.disabled = !state.next;
}
async function fetchShips(url = API_BASE) {
  try {
    setLoading(true);
    els.status.textContent = "Loading...";
    els.empty.hidden = true;
    els.results.innerHTML = "";
    const res = await fetchWithTimeout(url, { timeout: 10000 });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.next = data.next;
    state.prev = data.previous;
    if (!data.results || data.results.length === 0) {
      updatePager();
      els.status.textContent = "Loaded 0 starships";
      els.empty.hidden = false;
      return;
    }
    renderList(data.results);
    updatePager();
    els.status.textContent = `Loaded ${data.results.length} starships`;
  } catch (err) {
    const isAbort = err.name === "AbortError";
    els.status.textContent = isAbort ? "Network timeout. Please try again." : `Error: ${err.message}`;
    els.empty.hidden = false;
    els.empty.textContent = "Failed to fetch data.";
  } finally {
    setLoading(false);
  }
}
async function fetchJSON(u) {
  const r = await fetchWithTimeout(u, { timeout: 10000 });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
function openModal() {
  els.modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}
function closeModal() {
  els.modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  els.modalContent.innerHTML = "";
}
async function openDetails(url) {
  openModal();
  els.modalContent.innerHTML = "<p>Loading...</p>";
  try {
    const ship = await fetchJSON(url);
    const films = await Promise.all((ship.films || []).slice(0, 5).map(fetchJSON));
    const pilots = await Promise.all((ship.pilots || []).slice(0, 8).map(fetchJSON));
    const filmsList = films.map(f => `<li>${f.title}</li>`).join("") || "<li>None</li>";
    const pilotsList = pilots.map(p => `<li>${p.name}</li>`).join("") || "<li>None</li>";
    const html = `
      <h3 id="modal-title">${ship.name}</h3>
      <dl class="detail-grid">
        <div><dt>Model</dt><dd>${ship.model}</dd></div>
        <div><dt>Class</dt><dd>${ship.starship_class}</dd></div>
        <div><dt>Manufacturer</dt><dd>${ship.manufacturer}</dd></div>
        <div><dt>Cost</dt><dd>${ship.cost_in_credits}</dd></div>
        <div><dt>Crew</dt><dd>${ship.crew}</dd></div>
        <div><dt>Passengers</dt><dd>${ship.passengers}</dd></div>
        <div><dt>Hyperdrive</dt><dd>${ship.hyperdrive_rating}</dd></div>
        <div><dt>MGLT</dt><dd>${ship.MGLT}</dd></div>
        <div><dt>Length</dt><dd>${ship.length}</dd></div>
        <div><dt>Cargo</dt><dd>${ship.cargo_capacity}</dd></div>
        <div><dt>Consumables</dt><dd>${ship.consumables}</dd></div>
      </dl>
      <h4>Films</h4>
      <ul class="detail-list">${filmsList}</ul>
      <h4>Pilots</h4>
      <ul class="detail-list">${pilotsList}</ul>
    `;
    els.modalContent.innerHTML = html;
  } catch (e) {
    els.modalContent.innerHTML = `<p>Error: ${e.message}</p>`;
  }
}
const debouncedFetch = debounce((url) => fetchShips(url), 300);
els.prev.addEventListener("click", () => {
  if (!state.prev) return;
  state.endpoint = state.prev;
  fetchShips(state.prev);
});
els.next.addEventListener("click", () => {
  if (!state.next) return;
  state.endpoint = state.next;
  fetchShips(state.next);
});
els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = els.query.value.trim();
  if (q && q.length < 2) {
    els.status.textContent = "Please enter at least 2 characters.";
    els.empty.hidden = true;
    return;
  }
  const url = q ? `${API_BASE}?search=${encodeURIComponent(q)}` : API_BASE;
  state.endpoint = url;
  debouncedFetch(url);
});
els.clear.addEventListener("click", () => {
  els.query.value = "";
  state.endpoint = API_BASE;
  fetchShips(API_BASE);
});
els.modalClose.addEventListener("click", closeModal);
els.modal.addEventListener("click", (e) => { if (e.target === els.modal) closeModal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && els.modal.getAttribute("aria-hidden") === "false") closeModal(); });
fetchShips(API_BASE);
