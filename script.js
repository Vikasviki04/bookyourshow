const accountModal = document.querySelector("#account-modal");
const bookingModal = document.querySelector("#booking-modal");
const cityModal = document.querySelector("#city-modal");
const movieGrid = document.querySelector("#movie-grid");
const movieEmpty = document.querySelector("#movie-empty");
const catalogMessage = document.querySelector("#catalog-message");
const recentShowList = document.querySelector("#recent-show-list");
const recentShowsMessage = document.querySelector("#recent-shows-message");
const toast = document.querySelector("#toast");
const accountForms = [...document.querySelectorAll(".account-form")];
const localAccountsKey = "bookmyshow-local-accounts-v1";
const localAccountSessionKey = "bookmyshow-local-account-id-v1";
const demoBookingsKey = "bookmyshow-demo-bookings-v1";
const demoFavoritesKey = "bookmyshow-demo-favorites-v1";
const demoNewsletterKey = "bookmyshow-demo-newsletter-v1";
const cityStorageKey = "bookmyshow-city";
const arts = ["horizon", "dil", "kaala", "escape", "vettai", "namma", "midnight", "orbit"];
const demoCities = [
  { name: "Ahmedabad", latitude: 23.0225, longitude: 72.5714 },
  { name: "Bengaluru", latitude: 12.9716, longitude: 77.5946 },
  { name: "Chandigarh", latitude: 30.7333, longitude: 76.7794 },
  { name: "Chennai", latitude: 13.0827, longitude: 80.2707 },
  { name: "Delhi", latitude: 28.6139, longitude: 77.2090 },
  { name: "Hyderabad", latitude: 17.3850, longitude: 78.4867 },
  { name: "Indore", latitude: 22.7196, longitude: 75.8577 },
  { name: "Jaipur", latitude: 26.9124, longitude: 75.7873 },
  { name: "Kochi", latitude: 9.9312, longitude: 76.2673 },
  { name: "Kolkata", latitude: 22.5726, longitude: 88.3639 },
  { name: "Lucknow", latitude: 26.8467, longitude: 80.9462 },
  { name: "Mumbai", latitude: 19.0760, longitude: 72.8777 },
  { name: "Pune", latitude: 18.5204, longitude: 73.8567 },
];
const demoMovies = [
  {
    id: "demo-ramayana",
    title: "Ramayana",
    language: "Hindi",
    rating: "Rating TBA",
    genre: "Adventure / Drama",
    rating_score: null,
    description: "A sweeping mythological adventure inspired by the Indian epic.",
    release_date: "2026-11-06",
    art: "horizon",
    source: "demo",
  },
  {
    id: "demo-dhurandhar-revenge",
    title: "Dhurandhar: The Revenge",
    language: "Hindi",
    rating: "Rating TBA",
    genre: "Action / Thriller",
    rating_score: null,
    description: "An undercover operative faces a new mission in this action thriller.",
    release_date: "2026-03-19",
    art: "midnight",
    source: "demo",
  },
  {
    id: "demo-border-2",
    title: "Border 2",
    language: "Hindi",
    rating: "Rating TBA",
    genre: "Action / Drama",
    rating_score: null,
    description: "A new generation confronts the demands of duty and service.",
    release_date: "2026-01-23",
    art: "vettai",
    source: "demo",
  },
  {
    id: "demo-toxic",
    title: "Toxic: A Fairy Tale for Grown-ups",
    language: "Kannada",
    rating: "Rating TBA",
    genre: "Action / Crime / Thriller",
    rating_score: null,
    description: "A period crime thriller set in a world shaped by power and ambition.",
    release_date: "2026-08-26",
    art: "kaala",
    source: "demo",
  },
];
const demoShowSlots = [
  { time: "12:00", format: "2D", basePrice: 180 },
  { time: "15:30", format: "2D", basePrice: 220 },
  { time: "19:00", format: "IMAX", basePrice: 280 },
  { time: "21:30", format: "2D", basePrice: 220 },
];
const decorativeArt = {
  horizon: ["horizon-planet", "horizon-ring"],
  dil: ["dil-sun", "dil-silhouette"],
  kaala: ["kaala-moon", "kaala-water"],
  escape: ["escape-sun", "escape-cloud cloud-a", "escape-cloud cloud-b"],
  vettai: ["vettai-flare", "vettai-shadow"],
  namma: ["namma-sky", "namma-building"],
  midnight: ["midnight-moon", "midnight-city"],
  orbit: ["orbit-planet", "orbit-lines"],
};

let currentUser = null;
let seatPoller = null;
let toastTimer;
let activeMovie = null;
let seatsRequestGeneration = 0;
let showsRequestGeneration = 0;
let activeDate = indiaDateString(new Date());
let selectedLanguage = "all";
let selectedCity = readSavedCity();
let cities = [];
let selectedShow = null;
let selectedSeats = new Set();
let seatPrices = new Map();
let favoriteIds = new Set();
let movies = [];
let pendingDemoBooking = false;
let movieSearchTimer;
let moviesRequestGeneration = 0;
let recentShowsRequestGeneration = 0;

document.querySelector("#current-year").textContent = String(new Date().getFullYear());

function readSavedCity() {
  try {
    return localStorage.getItem(cityStorageKey) || "Bengaluru";
  } catch {
    return "Bengaluru";
  }
}

function readLocalAccounts() {
  let saved;
  try {
    saved = localStorage.getItem(localAccountsKey);
  } catch {
    throw new Error("Browser storage is unavailable. Enable local storage to create or sign in to a demo account.");
  }
  if (!saved) return [];

  let accounts;
  try {
    accounts = JSON.parse(saved);
  } catch {
    throw new Error("Saved demo accounts could not be read. Clear this site's browser storage and try again.");
  }
  if (!Array.isArray(accounts) || accounts.some((account) => (
    !account || typeof account.id !== "string" || typeof account.email !== "string"
      || typeof account.password_salt !== "string" || !/^[0-9a-f]{32}$/.test(account.password_salt)
      || typeof account.password_hash !== "string" || !/^[0-9a-f]{64}$/.test(account.password_hash)
  ))) {
    throw new Error("Saved demo accounts are invalid. Clear this site's browser storage and try again.");
  }
  return accounts;
}

function writeLocalAccounts(accounts) {
  try {
    localStorage.setItem(localAccountsKey, JSON.stringify(accounts));
  } catch {
    throw new Error("Could not save this demo account in browser storage.");
  }
}

function localAccountUser(account) {
  return {
    id: account.id,
    email: account.email,
    first_name: account.first_name,
    last_name: account.last_name,
  };
}

function readDemoFavorites(userId) {
  let saved;
  try {
    saved = localStorage.getItem(demoFavoritesKey);
  } catch {
    throw new Error("Browser storage is unavailable for saved movies.");
  }
  if (!saved) return new Set();
  let favorites;
  try {
    favorites = JSON.parse(saved);
  } catch {
    throw new Error("Saved movie data could not be read. Clear this site's browser storage and try again.");
  }
  if (!favorites || typeof favorites !== "object" || Array.isArray(favorites)
      || Object.values(favorites).some((ids) => !Array.isArray(ids) || ids.some((id) => typeof id !== "string"))) {
    throw new Error("Saved movie data is invalid. Clear this site's browser storage and try again.");
  }
  return new Set(favorites[userId] || []);
}

function writeDemoFavorites(userId, ids) {
  let favorites = {};
  try {
    const saved = localStorage.getItem(demoFavoritesKey);
    if (saved) favorites = JSON.parse(saved);
  } catch {
    throw new Error("Could not read saved movie data from browser storage.");
  }
  if (!favorites || typeof favorites !== "object" || Array.isArray(favorites)) {
    throw new Error("Saved movie data is invalid. Clear this site's browser storage and try again.");
  }
  favorites[userId] = [...ids];
  try {
    localStorage.setItem(demoFavoritesKey, JSON.stringify(favorites));
  } catch {
    throw new Error("Could not save your movie list in browser storage.");
  }
}

function bytesToHex(bytes) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function deriveLocalPasswordHash(password, salt) {
  if (!window.crypto?.subtle) {
    throw new Error("Secure password hashing is unavailable. Open this site through XAMPP at http://localhost.");
  }
  const key = await window.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await window.crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt,
    iterations: 210000,
    hash: "SHA-256",
  }, key, 256);
  return new Uint8Array(bits);
}

async function createLocalAccount(values) {
  const email = String(values.get("email")).trim().toLowerCase();
  const firstName = String(values.get("firstName")).trim();
  const lastName = String(values.get("lastName")).trim();
  const phone = String(values.get("phone")).trim();
  const password = String(values.get("password"));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }
  if (firstName.length < 2 || lastName.length < 2) {
    throw new Error("Enter first and last names with at least two characters each.");
  }
  if (!/^[6-9][0-9]{9}$/.test(phone)) {
    throw new Error("Enter a valid 10-digit Indian mobile number.");
  }
  if (password.length < 8) {
    throw new Error("Choose a password with at least 8 characters.");
  }
  const accounts = readLocalAccounts();
  if (accounts.some((account) => account.email === email)) {
    throw new Error("An account with this email already exists in this browser. Sign in instead.");
  }

  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const passwordHash = await deriveLocalPasswordHash(password, salt);
  const account = {
    id: window.crypto.randomUUID(),
    first_name: firstName,
    last_name: lastName,
    email,
    phone,
    password_salt: bytesToHex(salt),
    password_hash: bytesToHex(passwordHash),
  };
  writeLocalAccounts([...accounts, account]);
  try {
    localStorage.setItem(localAccountSessionKey, account.id);
  } catch {
    throw new Error("Account was created, but browser storage could not keep you signed in. Sign in again after enabling storage.");
  }
  return localAccountUser(account);
}

async function signInLocalAccount(emailInput, password) {
  const email = emailInput.trim().toLowerCase();
  const account = readLocalAccounts().find((item) => item.email === email);
  if (!account) throw new Error("Email or password is incorrect.");
  const salt = new Uint8Array(account.password_salt.match(/.{2}/g).map((part) => Number.parseInt(part, 16)));
  const candidate = await deriveLocalPasswordHash(password, salt);
  const stored = account.password_hash.match(/.{2}/g).map((part) => Number.parseInt(part, 16));
  const matches = candidate.length === stored.length
    && candidate.reduce((difference, byte, index) => difference | (byte ^ stored[index]), 0) === 0;
  if (!matches) throw new Error("Email or password is incorrect.");
  try {
    localStorage.setItem(localAccountSessionKey, account.id);
  } catch {
    throw new Error("Browser storage is unavailable. Enable local storage to sign in.");
  }
  return localAccountUser(account);
}

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function openDialog(dialog) {
  dialog.classList.add("is-open");
  dialog.setAttribute("aria-hidden", "false");
  document.body.classList.add("dialog-open");
  dialog.querySelector(".dialog-close").focus();
}

function closeDialog(dialog) {
  dialog.classList.remove("is-open");
  dialog.setAttribute("aria-hidden", "true");
  if (dialog === accountModal && pendingDemoBooking) pendingDemoBooking = false;
  if (!document.querySelector(".overlay.is-open")) document.body.classList.remove("dialog-open");
  if (dialog === bookingModal) stopSeatUpdates();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 4200);
}

function showAccountMode(mode) {
  const register = mode === "register";
  document.querySelector("#account-title").textContent = "Welcome to the show.";
  document.querySelector(".account-intro p").textContent =
    "Create an account or sign in to this browser-only demo. Your account is stored on this device and is not secure or shared across devices.";
  document.querySelector(".account-intro").hidden = false;
  document.querySelector(".account-tabs").hidden = false;
  document.querySelector("#account-success").hidden = true;
  document.querySelector("#profile-list").hidden = true;
  document.querySelector(".account-profile-actions").hidden = true;
  document.querySelector("#signin-tab").classList.toggle("active", !register);
  document.querySelector("#register-tab").classList.toggle("active", register);
  document.querySelector("#signin-tab").setAttribute("aria-selected", String(!register));
  document.querySelector("#register-tab").setAttribute("aria-selected", String(register));
  accountForms.forEach((form) => {
    form.hidden = form.id !== `${mode}-form`;
    form.reset();
    const message = form.querySelector(".form-message");
    if (message) message.textContent = "";
  });
}

function showAccountSuccess(title, message, isProfile = false) {
  document.querySelector(".account-intro").hidden = true;
  document.querySelector(".account-tabs").hidden = true;
  accountForms.forEach((form) => { form.hidden = true; });
  document.querySelector("#account-success").hidden = false;
  document.querySelector("#success-title").textContent = title;
  document.querySelector("#success-copy").textContent = message;
  document.querySelector(".account-profile-actions").hidden = !isProfile;
  document.querySelector("#view-bookings").hidden = !isProfile;
  document.querySelector("#view-favorites").hidden = !isProfile;
  document.querySelector("#profile-list").hidden = true;
}

function setCurrentUser(user) {
  currentUser = user;
  const accountButton = document.querySelector("#open-account");
  accountButton.textContent = user ? "My account" : "Sign in";
  accountButton.setAttribute("aria-label", user ? `My account, ${user.first_name || user.email}` : "Sign in");
  document.querySelector("#footer-register").textContent = user ? "My account" : "Create an account";
  favoriteIds = user ? readDemoFavorites(user.id) : new Set();
  renderMovies();
}

async function loadCurrentUser() {
  let accountId;
  try {
    accountId = localStorage.getItem(localAccountSessionKey);
  } catch (error) {
    showToast("Browser storage is unavailable. Demo accounts cannot be restored.");
    return;
  }
  if (!accountId) return;
  try {
    const account = readLocalAccounts().find((item) => item.id === accountId);
    if (!account) {
      localStorage.removeItem(localAccountSessionKey);
      return;
    }
    setCurrentUser(localAccountUser(account));
  } catch (error) {
    showToast(error.message);
  }
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function languageNames() {
  return [...new Set(movies.map((movie) => movie.language).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
}

function renderLanguageFilters() {
  const row = document.querySelector(".filter-row");
  const note = row.querySelector(".filter-note");
  row.querySelectorAll(".filter-chip").forEach((button) => button.remove());
  const languages = ["all", ...languageNames()];
  languages.forEach((language) => {
    const button = createElement("button", `filter-chip${selectedLanguage === language ? " active" : ""}`);
    button.type = "button";
    button.dataset.language = language;
    button.setAttribute("aria-pressed", String(selectedLanguage === language));
    const count = language === "all" ? movies.length : movies.filter((movie) => movie.language === language).length;
    button.append(document.createTextNode(language === "all" ? "All movies " : `${language} `));
    if (language === "all") button.append(createElement("span", "", String(count)));
    button.addEventListener("click", () => {
      selectedLanguage = language;
      renderLanguageFilters();
      renderMovies();
    });
    row.insertBefore(button, note);
  });
}

function renderMovieCard(movie) {
  const card = createElement("article", "movie-card");
  const art = arts.includes(movie.art) ? movie.art : "horizon";
  card.dataset.movieId = movie.id;
  card.dataset.title = movie.title || "";
  card.dataset.language = movie.language || "";
  card.dataset.genre = movie.genre || "";
  card.dataset.art = art;

  const poster = createElement("button", `poster poster-${art}`);
  poster.type = "button";
  poster.setAttribute("aria-label", `Choose a showtime for ${movie.title}`);
  poster.append(createElement("span", "poster-tag", movie.source === "demo" ? "DEMO LISTING" : movie.source === "tmdb" ? "NOW PLAYING" : "FEATURED"));
  if (movie.poster_path) {
    const image = createElement("img", "poster-image");
    image.src = movie.poster_path;
    image.alt = `Poster for ${movie.title}`;
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => image.remove(), { once: true });
    poster.append(image);
  }
  const posterArt = createElement("span", "poster-art");
  (decorativeArt[art] || []).forEach((className) => posterArt.append(createElement("i", className)));
  const title = createElement("b", "poster-title", movie.title);
  posterArt.append(title);
  const rating = Number(movie.rating_score);
  if (Number.isFinite(rating) && rating > 0) {
    poster.append(posterArt, createElement("span", "poster-rating", `★ ${rating.toFixed(1)} · ${movie.rating || "U/A"}`));
  } else {
    poster.append(posterArt, createElement("span", "poster-rating", movie.rating || "U/A"));
  }
  card.append(poster);

  const info = createElement("div", "movie-info");
  info.append(createElement("h3", "", movie.title || "Untitled movie"));
  info.append(createElement("p", "", `${movie.language || "Language TBA"} · ${movie.genre || "Now showing"}`));
  const bottom = createElement("div", "movie-bottom");
  bottom.append(createElement("span", "", movie.source === "demo" ? `Demo dates · ${movie.release_date}` : movie.release_date ? `In cinemas · ${movie.release_date}` : "Now showing"));
  const actions = createElement("div", "movie-actions");
  const bookButton = createElement("button", "book-link");
  bookButton.type = "button";
  bookButton.append(document.createTextNode("Book tickets "), createElement("span", "", "↗"));
  const favoriteButton = createElement("button", `favorite-button${favoriteIds.has(movie.id) ? " is-favorite" : ""}`);
  favoriteButton.type = "button";
  favoriteButton.dataset.favoriteId = movie.id;
  favoriteButton.setAttribute("aria-label", favoriteIds.has(movie.id) ? `Remove ${movie.title} from saved movies` : `Save ${movie.title}`);
  favoriteButton.setAttribute("aria-pressed", String(favoriteIds.has(movie.id)));
  favoriteButton.textContent = favoriteIds.has(movie.id) ? "♥" : "♡";
  actions.append(bookButton, favoriteButton);
  bottom.append(actions);
  info.append(bottom);
  card.append(info);
  return card;
}

function renderMovies() {
  const filtered = selectedLanguage === "all"
    ? movies
    : movies.filter((movie) => movie.language === selectedLanguage);
  movieGrid.replaceChildren(...filtered.map(renderMovieCard));
  movieEmpty.hidden = filtered.length !== 0;
  document.querySelector(".filter-note span").className = "showing-dot";
  document.querySelector(".filter-note").lastChild.textContent = ` Listings · ${selectedCity}`;
}

async function loadMovies(search = "") {
  const requestGeneration = ++moviesRequestGeneration;
  movies = demoMovies.filter((movie) => {
    const query = search.trim().toLocaleLowerCase();
    const matchesSearch = !query || `${movie.title} ${movie.genre} ${movie.language}`.toLocaleLowerCase().includes(query);
    return matchesSearch;
  });
  catalogMessage.className = "catalog-message";
  catalogMessage.textContent = "Demo movie listings and showtimes. No real cinema inventory or payment is connected.";
  catalogMessage.hidden = false;
  renderLanguageFilters();
  renderMovies();
}

function relatedItem(item) {
  return Array.isArray(item) ? item[0] : item;
}

function renderRecentShows(shows) {
  recentShowList.replaceChildren();
  if (!shows.length) {
    recentShowsMessage.textContent = `No upcoming demo showtimes are listed in ${selectedCity}.`;
    return;
  }
  recentShowsMessage.hidden = true;
  shows.forEach((show) => {
    const movie = relatedItem(show.movies);
    const theater = relatedItem(show.theaters);
    if (!movie || !theater) return;
    const card = createElement("article", "recent-show-card");
    const art = createElement("span", `recent-show-art poster-${arts.includes(movie.art) ? movie.art : "horizon"}`, movie.title.slice(0, 1));
    const details = createElement("div", "recent-show-details");
    details.append(
      createElement("strong", "", movie.title),
      createElement("span", "", `${theater.name} · ${theater.city}`),
      createElement("small", "", `DEMO · ${formatShowDate(show.starts_at)} · ${formatShowTime(show.starts_at)} · ${show.format} · from ₹${show.base_price}`),
    );
    const button = createElement("button", "recent-show-book", "Choose seats");
    button.type = "button";
    button.disabled = Number(show.available_seats || 0) === 0;
    if (button.disabled) button.textContent = "Sold out";
    button.setAttribute("aria-label", `Choose seats for ${movie.title} at ${theater.name}`);
    if (!button.disabled) button.addEventListener("click", () => openBooking(movie, show));
    card.append(art, details, button);
    recentShowList.append(card);
  });
}

function readDemoBookingData() {
  let saved;
  try {
    saved = localStorage.getItem(demoBookingsKey);
  } catch {
    throw new Error("Browser storage is unavailable for demo bookings.");
  }
  if (!saved) return { bookings: [], reservedSeats: {} };

  let data;
  try {
    data = JSON.parse(saved);
  } catch {
    throw new Error("Saved demo bookings could not be read. Clear this site's browser storage and try again.");
  }
  if (!data || !Array.isArray(data.bookings) || !data.reservedSeats || typeof data.reservedSeats !== "object"
      || Array.isArray(data.reservedSeats)
      || Object.values(data.reservedSeats).some((seats) => !Array.isArray(seats)
        || seats.some((seat) => typeof seat !== "string" || !/^[A-E][1-8]$/.test(seat)))) {
    throw new Error("Saved demo booking data is invalid. Clear this site's browser storage and try again.");
  }
  return data;
}

function writeDemoBookingData(data) {
  try {
    localStorage.setItem(demoBookingsKey, JSON.stringify(data));
  } catch {
    throw new Error("Could not save your demo booking in browser storage.");
  }
}

function getDemoShows(movieId, showDate, city) {
  const movie = movies.find((item) => item.id === movieId);
  if (!movie) return [];
  const now = Date.now();
  const reservations = readDemoBookingData().reservedSeats;
  return demoShowSlots.map((slot, slotIndex) => {
    const startsAt = `${showDate}T${slot.time}:00+05:30`;
    const id = `${movieId}|${city}|${showDate}|${slotIndex}`;
    const reserved = reservations[id] || [];
    return {
      id,
      starts_at: startsAt,
      format: slot.format,
      base_price: slot.basePrice,
      movies: { id: movie.id, title: movie.title, language: movie.language, rating: movie.rating, genre: movie.genre, art: movie.art },
      theaters: { name: "Demo Cinema", city },
      available_seats: 40 - reserved.length,
    };
  }).filter((show) => new Date(show.starts_at).getTime() >= now);
}

async function loadRecentShows() {
  const requestGeneration = ++recentShowsRequestGeneration;
  try {
    const [year, month, day] = indiaDateString(new Date()).split("-").map(Number);
    const dates = Array.from({ length: 7 }, (_, offset) => indiaDateString(new Date(Date.UTC(year, month - 1, day + offset, 12))));
    const shows = dates
      .flatMap((date) => movies.flatMap((movie) => getDemoShows(movie.id, date, selectedCity)))
      .sort((left, right) => new Date(left.starts_at) - new Date(right.starts_at))
      .filter((show) => show.available_seats > 0)
      .slice(0, 6);
    if (requestGeneration === recentShowsRequestGeneration) renderRecentShows(shows);
  } catch (error) {
    if (requestGeneration === recentShowsRequestGeneration) {
      recentShowsMessage.textContent = error.message;
      recentShowsMessage.hidden = false;
    }
  }
}

async function loadCities() {
  const cityList = document.querySelector("#city-list");
  cities = demoCities;
  if (!cities.some((city) => city.name === selectedCity)) selectedCity = "Bengaluru";
  document.querySelector("#selected-city").textContent = selectedCity;
  document.querySelector("#recent-shows-city").textContent = selectedCity;
  document.querySelector(".movies-section .section-overline").textContent = `DEMO SHOWTIMES IN ${selectedCity.toUpperCase()}`;
  cityList.replaceChildren();
  cities.forEach((city) => {
    const button = createElement("button", `city-option${city.name === selectedCity ? " active" : ""}`);
    button.type = "button";
    button.dataset.city = city.name;
    button.setAttribute("aria-pressed", String(city.name === selectedCity));
    button.append(createElement("span", "", city.name));
    if (city.name === "Bengaluru") button.append(createElement("small", "", "Demo venue"));
    button.addEventListener("click", () => selectCity(city.name));
    cityList.append(button);
  });
}

function selectCity(city) {
  if (!cities.some((item) => item.name === city)) return;
  selectedCity = city;
  try {
    localStorage.setItem(cityStorageKey, city);
  } catch {
    showToast("City selected for this visit. Your browser could not save the preference.");
  }
  document.querySelector("#selected-city").textContent = city;
  document.querySelector("#recent-shows-city").textContent = city;
  document.querySelector(".movies-section .section-overline").textContent = `DEMO SHOWTIMES IN ${city.toUpperCase()}`;
  renderMovies();
  document.querySelectorAll(".city-option").forEach((button) => {
    const isSelected = button.dataset.city === city;
    button.classList.toggle("active", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });
  closeDialog(cityModal);
  loadRecentShows();
  if (bookingModal.classList.contains("is-open") && activeMovie) loadShows();
}

function distanceInKm(latitude, longitude, city) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const deltaLatitude = radians(city.latitude - latitude);
  const deltaLongitude = radians(city.longitude - longitude);
  const value = Math.sin(deltaLatitude / 2) ** 2
    + Math.cos(radians(latitude)) * Math.cos(radians(city.latitude)) * Math.sin(deltaLongitude / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function detectCurrentCity() {
  const message = document.querySelector("#location-message");
  if (!navigator.geolocation) {
    message.textContent = "This browser does not support location. Choose a city from the list.";
    return;
  }
  message.textContent = "Requesting your location…";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const nearest = cities
        .map((city) => ({ city, distance: distanceInKm(coords.latitude, coords.longitude, city) }))
        .sort((a, b) => a.distance - b.distance)[0];
      if (!nearest || nearest.distance > 100) {
        message.textContent = "Your location is outside the listed cities. Please choose a city manually.";
        return;
      }
      message.textContent = `Location matched to ${nearest.city.name}.`;
      selectCity(nearest.city.name);
    },
    (error) => {
      const messages = {
        1: "Location permission was denied. Choose a city from the list instead.",
        2: "Your location is unavailable right now. Choose a city from the list instead.",
        3: "Location lookup timed out. Please try again or choose a city manually.",
      };
      message.textContent = messages[error.code] || "Could not read your location. Choose a city from the list.";
    },
    { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 },
  );
}

async function toggleFavorite(movieId) {
  if (!currentUser) {
    showAccountMode("signin");
    openDialog(accountModal);
    showToast("Sign in to save movies to your account.");
    return;
  }
  const wasSaved = favoriteIds.has(movieId);
  try {
    const updatedFavorites = new Set(favoriteIds);
    if (wasSaved) updatedFavorites.delete(movieId);
    else updatedFavorites.add(movieId);
    writeDemoFavorites(currentUser.id, updatedFavorites);
    favoriteIds = updatedFavorites;
    renderMovies();
    showToast(wasSaved ? "Removed from your saved movies." : "Movie saved to your account.");
  } catch (error) {
    showToast(error.message);
  }
}

function localMovieDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function renderDateOptions() {
  const container = document.querySelector("#date-options");
  container.replaceChildren();
  const [year, month, day] = indiaDateString(new Date()).split("-").map(Number);
  for (let offset = 0; offset < 7; offset += 1) {
    const date = new Date(Date.UTC(year, month - 1, day + offset, 12));
    const dateString = indiaDateString(date);
    const button = createElement("button", `date-option${activeDate === dateString ? " active" : ""}`);
    button.type = "button";
    button.dataset.date = dateString;
    button.setAttribute("aria-pressed", String(activeDate === dateString));
    button.append(
      createElement("span", "", offset === 0 ? "TODAY" : new Intl.DateTimeFormat("en", { weekday: "short" }).format(date).toUpperCase()),
      createElement("b", "", new Intl.DateTimeFormat("en", { day: "2-digit" }).format(date)),
      createElement("span", "", new Intl.DateTimeFormat("en", { month: "short" }).format(date).toUpperCase()),
    );
    button.addEventListener("click", () => {
      activeDate = dateString;
      selectedShow = null;
      selectedSeats.clear();
      seatPrices.clear();
      updateSeatTotal();
      document.querySelector("#seat-selection").hidden = true;
      document.querySelector("#date-step").hidden = false;
      document.querySelector("#date-options").hidden = false;
      document.querySelector("#show-step").hidden = false;
      document.querySelector("#showtime-options").hidden = false;
      document.querySelector("#showtime-footer").hidden = false;
      document.querySelector("#continue-seats").disabled = true;
      document.querySelector("#theater-label").textContent = "Select a showtime";
      renderDateOptions();
      loadShows();
    });
    container.append(button);
  }
}

function formatShowTime(value) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(value));
}

function formatShowDate(value) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function indiaDateString(value) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const part = (type) => parts.find((item) => item.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

async function loadShows(preferredShowId = null) {
  const requestGeneration = ++showsRequestGeneration;
  const options = document.querySelector("#showtime-options");
  const message = document.querySelector("#booking-message");
  options.replaceChildren();
  message.textContent = "";
  document.querySelector("#continue-seats").disabled = true;
  try {
    const shows = getDemoShows(activeMovie.id, activeDate, selectedCity);
    if (requestGeneration !== showsRequestGeneration) return;
    options.replaceChildren();
    if (shows.length === 0) {
      options.append(createElement("p", "showtime-empty", "No more demo showtimes today. Try another date."));
      return;
    }
    shows.forEach((show) => {
      const theater = show.theaters;
      const available = Number(show.available_seats || 0);
      const button = createElement("button", `showtime-option${available === 0 ? " sold-out" : ""}`);
      button.type = "button";
      button.disabled = available === 0;
      button.dataset.showId = show.id;
      button.setAttribute("aria-pressed", String(show.id === preferredShowId));
      if (show.id === preferredShowId) {
        selectedShow = show;
        button.classList.add("active");
        document.querySelector("#theater-label").textContent = `${theater?.name || "Cinema"} · ${selectedCity}`;
        document.querySelector("#continue-seats").disabled = false;
      }
      button.append(
        createElement("b", "", formatShowTime(show.starts_at)),
        createElement("span", "", `${theater.name} · ${show.format} · from ₹${show.base_price}`),
        createElement("i", "", available === 0 ? "SOLD OUT" : `${available} DEMO SEATS`),
      );
      button.addEventListener("click", () => {
        selectedShow = show;
        selectedSeats.clear();
        seatPrices.clear();
        updateSeatTotal();
        options.querySelectorAll(".showtime-option").forEach((item) => {
          const isSelected = item === button;
          item.classList.toggle("active", isSelected);
          item.setAttribute("aria-pressed", String(isSelected));
        });
        document.querySelector("#theater-label").textContent = `${theater.name} · ${selectedCity}`;
        document.querySelector("#continue-seats").disabled = false;
      });
      options.append(button);
    });
  } catch (error) {
    if (requestGeneration !== showsRequestGeneration) return;
    options.replaceChildren();
    message.textContent = error.message;
  }
}

function openBooking(movie, preferredShow = null) {
  activeMovie = movie;
  activeDate = preferredShow ? indiaDateString(preferredShow.starts_at) : indiaDateString(new Date());
  selectedShow = preferredShow;
  selectedSeats.clear();
  seatPrices.clear();
  document.querySelector("#booking-title").textContent = movie.title;
  document.querySelector("#booking-meta").textContent = `${movie.rating || "U/A"} · ${movie.genre || movie.language || "Now showing"}`;
  document.querySelector("#booking-message").textContent = "";
  document.querySelector("#seat-message").textContent = "";
  document.querySelector("#seat-selection").hidden = true;
  document.querySelector("#date-step").hidden = false;
  document.querySelector("#date-options").hidden = false;
  document.querySelector("#show-step").hidden = false;
  document.querySelector("#showtime-options").hidden = false;
  document.querySelector("#showtime-footer").hidden = false;
  document.querySelector("#continue-seats").disabled = true;
  document.querySelector("#theater-label").textContent = "Select a showtime";
  document.querySelector("#seat-total").textContent = "Select seats to continue";
  document.querySelector("#confirm-booking").disabled = true;
  document.querySelector("#booking-overline").textContent = "DEMO TICKET BOOKING";
  document.querySelector("#confirm-booking").firstChild.textContent = "Confirm demo booking ";
  renderDateOptions();
  openDialog(bookingModal);
  loadShows(preferredShow?.id || null);
}

async function loadSeats() {
  if (!selectedShow) return;
  const requestGeneration = ++seatsRequestGeneration;
  const seatMap = document.querySelector(".seat-map");
  const legend = seatMap.querySelector(".seat-legend");
  try {
    const reservations = readDemoBookingData().reservedSeats[selectedShow.id] || [];
    const seats = [];
    for (let rowIndex = 0; rowIndex < 5; rowIndex += 1) {
      const rowLabel = String.fromCharCode(65 + rowIndex);
      for (let seatNumber = 1; seatNumber <= 8; seatNumber += 1) {
        const seatLabel = `${rowLabel}${seatNumber}`;
        seats.push({
          seat_label: seatLabel,
          row_label: rowLabel,
          seat_number: seatNumber,
          price: Number(selectedShow.base_price) + rowIndex * 20,
          status: reservations.includes(seatLabel) ? "booked" : "available",
        });
      }
    }
    if (requestGeneration !== seatsRequestGeneration) return;
    const rows = new Map();
    seatPrices = new Map();
    seats.forEach((seat) => {
      if (!rows.has(seat.row_label)) rows.set(seat.row_label, []);
      rows.get(seat.row_label).push(seat);
      seatPrices.set(seat.seat_label, Number(seat.price));
    });

    for (const seat of [...selectedSeats]) {
      if (!seats.some((item) => item.seat_label === seat && item.status === "available")) {
        selectedSeats.delete(seat);
        showToast(`Seat ${seat} was just taken by another customer.`);
      }
    }

    const seatRows = [];
    for (const [rowLabel, rowSeats] of rows) {
      const row = createElement("div", "seat-row");
      row.append(createElement("span", "row-label", rowLabel));
      rowSeats.forEach((seat) => {
        const available = seat.status === "available";
        const button = createElement("button", `seat${available ? "" : " taken"}${selectedSeats.has(seat.seat_label) ? " selected" : ""}`);
        button.type = "button";
        button.dataset.seat = seat.seat_label;
        button.dataset.price = String(seat.price);
        button.disabled = !available;
        button.setAttribute("aria-label", `${seat.seat_label}, ${available ? `available for ₹${seat.price}` : seat.status}`);
        row.append(button);
      });
      seatRows.push(row);
    }
    seatMap.replaceChildren(...seatRows, legend);
    document.querySelector("#seat-price").textContent = seatPrices.size
      ? `Demo prices ₹${Math.min(...seatPrices.values())}–₹${Math.max(...seatPrices.values())} per seat`
      : "No seats in this show";
    updateSeatTotal();
  } catch (error) {
    document.querySelector("#seat-message").textContent = error.message;
  }
}

function updateSeatTotal() {
  const total = [...selectedSeats].reduce((sum, label) => sum + (seatPrices.get(label) || 0), 0);
  document.querySelector("#seat-total").textContent = selectedSeats.size
    ? `${selectedSeats.size} ${selectedSeats.size === 1 ? "seat" : "seats"} · ₹${total}`
    : "Select seats to continue";
  document.querySelector("#confirm-booking").disabled = selectedSeats.size === 0;
}

function startSeatUpdates() {
  stopSeatUpdates();
  seatPoller = window.setInterval(() => {
    if (bookingModal.classList.contains("is-open") && !document.querySelector("#seat-selection").hidden) loadSeats();
  }, 5000);
}

function stopSeatUpdates() {
  seatsRequestGeneration += 1;
  if (seatPoller) window.clearInterval(seatPoller);
  seatPoller = null;
}

async function confirmDemoBooking() {
  if (!currentUser) {
    pendingDemoBooking = true;
    showAccountMode("signin");
    openDialog(accountModal);
    document.querySelector(".account-intro p").textContent = "Sign in to confirm your demo booking. No payment will be taken.";
    return;
  }
  if (!selectedShow || selectedSeats.size === 0) return;

  const button = document.querySelector("#confirm-booking");
  button.disabled = true;
  button.firstChild.textContent = "Confirming demo booking… ";
  document.querySelector("#seat-message").textContent = "";
  try {
    const data = readDemoBookingData();
    const seats = [...selectedSeats];
    const alreadyReserved = data.reservedSeats[selectedShow.id] || [];
    if (seats.some((seat) => alreadyReserved.includes(seat))) {
      document.querySelector("#seat-message").textContent = "A selected seat is no longer available. Choose different seats.";
      await loadSeats();
      return;
    }

    const amount = seats.reduce((sum, seat) => sum + (seatPrices.get(seat) || 0), 0);
    if (!amount) throw new Error("Could not calculate the demo ticket total.");
    const bookingId = `DEMO-${window.crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const movie = movies.find((item) => item.id === activeMovie.id);
    const theater = selectedShow.theaters;
    if (!movie || !theater) throw new Error("The selected demo show is no longer available.");

    data.reservedSeats[selectedShow.id] = [...alreadyReserved, ...seats];
    data.bookings.unshift({
      id: bookingId,
      user_id: currentUser.id,
      status: "confirmed",
      total_amount: amount,
      created_at: new Date().toISOString(),
      shows: {
        starts_at: selectedShow.starts_at,
        format: selectedShow.format,
        movies: { title: movie.title },
        theaters: { name: theater.name, city: theater.city },
      },
      booking_seats: seats.map((seat) => ({ seat_label: seat, price: seatPrices.get(seat) })),
    });
    writeDemoBookingData(data);
    selectedSeats.clear();
    closeDialog(bookingModal);
    await loadRecentShows();
    showToast(`Demo booking ${bookingId} confirmed for ₹${amount}. No payment was taken.`);
  } catch (error) {
    document.querySelector("#seat-message").textContent = error.message;
  } finally {
    button.firstChild.textContent = "Confirm demo booking ";
    updateSeatTotal();
  }
}

function displayProfile() {
  document.querySelector("#profile-list").hidden = true;
  document.querySelector(".account-intro").hidden = true;
  document.querySelector(".account-tabs").hidden = true;
  accountForms.forEach((form) => { form.hidden = true; });
  document.querySelector("#account-success").hidden = false;
  document.querySelector(".account-profile-actions").hidden = false;
  document.querySelector("#view-bookings").hidden = false;
  document.querySelector("#view-favorites").hidden = false;
  document.querySelector("#success-title").textContent = `Hello, ${currentUser?.first_name || currentUser?.email || "movie fan"}!`;
  document.querySelector("#success-copy").textContent = "Your demo account and bookings are stored only in this browser.";
  openDialog(accountModal);
}

function renderProfileEntries(items, type) {
  const list = document.querySelector("#profile-list");
  list.replaceChildren();
  if (!items.length) {
    list.append(createElement("p", "profile-empty", type === "bookings" ? "No bookings yet. Choose a movie to get started." : "No saved movies yet. Tap the heart on a movie to save it."));
  } else if (type === "bookings") {
    items.forEach((booking) => {
      const card = createElement("article", "profile-card");
      const show = Array.isArray(booking.shows) ? booking.shows[0] : booking.shows;
      const movie = Array.isArray(show?.movies) ? show.movies[0] : show?.movies;
      const theater = Array.isArray(show?.theaters) ? show.theaters[0] : show?.theaters;
      const seats = (booking.booking_seats || []).map((seat) => seat.seat_label).join(", ");
      card.append(
        createElement("strong", "", movie?.title || "Movie booking"),
        createElement("span", "", `${theater?.name || "Cinema"} · ${theater?.city || ""} · ${show?.starts_at ? `${formatShowDate(show.starts_at)} · ${formatShowTime(show.starts_at)}` : "Show time unavailable"}`),
        createElement("span", "", `Seats ${seats || "—"} · ₹${booking.total_amount}`),
        createElement("small", `booking-status ${booking.status}`, booking.status.replaceAll("_", " ")),
      );
      list.append(card);
    });
  } else {
    items.forEach((entry) => {
      const movie = entry.movies;
      if (!movie) return;
      const card = createElement("article", "profile-card");
      card.append(
        createElement("strong", "", movie.title),
        createElement("span", "", `${movie.language} · ${movie.genre}`),
      );
      const remove = createElement("button", "secondary-action", "Remove saved movie");
      remove.type = "button";
      remove.addEventListener("click", async () => {
        await toggleFavorite(movie.id);
        loadAccountFavorites();
      });
      card.append(remove);
      list.append(card);
    });
  }
  list.hidden = false;
}

async function loadAccountBookings() {
  try {
    const bookings = readDemoBookingData().bookings.filter((booking) => booking.user_id === currentUser?.id);
    renderProfileEntries(bookings, "bookings");
  } catch (error) {
    document.querySelector("#profile-list").replaceChildren(createElement("p", "profile-empty", error.message));
    document.querySelector("#profile-list").hidden = false;
  }
}

async function loadAccountFavorites() {
  try {
    const favorites = [...readDemoFavorites(currentUser.id)]
      .map((id) => demoMovies.find((movie) => movie.id === id))
      .filter(Boolean)
      .map((movie) => ({ movies: movie }));
    renderProfileEntries(favorites, "favorites");
  } catch (error) {
    document.querySelector("#profile-list").replaceChildren(createElement("p", "profile-empty", error.message));
    document.querySelector("#profile-list").hidden = false;
  }
}

document.querySelector("#open-account").addEventListener("click", () => {
  if (currentUser) {
    displayProfile();
    return;
  }
  showAccountMode("signin");
  openDialog(accountModal);
});
document.querySelector("#footer-register").addEventListener("click", () => {
  if (currentUser) displayProfile();
  else {
    showAccountMode("register");
    openDialog(accountModal);
  }
});
document.querySelector("#signin-tab").addEventListener("click", () => showAccountMode("signin"));
document.querySelector("#register-tab").addEventListener("click", () => showAccountMode("register"));
document.querySelector("#success-close").addEventListener("click", () => closeDialog(accountModal));
document.querySelector("#view-bookings").addEventListener("click", loadAccountBookings);
document.querySelector("#view-favorites").addEventListener("click", loadAccountFavorites);
document.querySelector("#sign-out").addEventListener("click", async () => {
  try {
    localStorage.removeItem(localAccountSessionKey);
  } catch (error) {
    showToast("Browser storage is unavailable, so you could not be signed out on this browser.");
    return;
  }
  try {
    setCurrentUser(null);
    closeDialog(accountModal);
    showToast("You have been signed out on this browser.");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#signin-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const message = form.querySelector(".form-message");
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  message.textContent = "";
  try {
    const values = new FormData(form);
    const user = await signInLocalAccount(String(values.get("email")), String(values.get("password")));
    setCurrentUser(user);
    const shouldContinueBooking = pendingDemoBooking;
    pendingDemoBooking = false;
    closeDialog(accountModal);
    if (shouldContinueBooking) {
      await confirmDemoBooking();
    } else {
      showToast(`Welcome back${user.first_name ? `, ${user.first_name}` : ""}!`);
    }
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

document.querySelector("#register-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const values = new FormData(form);
  const message = form.querySelector(".form-message");
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  message.textContent = "";
  try {
    const user = await createLocalAccount(values);
    setCurrentUser(user);
    if (pendingDemoBooking) {
      pendingDemoBooking = false;
      closeDialog(accountModal);
      await confirmDemoBooking();
    } else {
      showAccountSuccess(`Welcome, ${user.first_name}!`, "Your demo account is saved in this browser.", true);
    }
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

document.querySelector("#forgot-password").addEventListener("click", async () => {
  const formMessage = document.querySelector("#signin-form .form-message");
  formMessage.textContent = "Password recovery is not available in this browser-only demo.";
});

document.querySelectorAll(".dialog-close").forEach((button) => {
  button.addEventListener("click", () => closeDialog(button.closest(".overlay")));
});
document.querySelectorAll(".overlay").forEach((overlay) => {
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeDialog(overlay);
  });
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") document.querySelectorAll(".overlay.is-open").forEach(closeDialog);
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    document.querySelector("#site-search").focus();
  }
});

function handleMovieCardClick(event) {
  const favorite = event.target.closest(".favorite-button");
  const card = event.target.closest(".movie-card");
  if (!card) return;
  if (favorite) {
    toggleFavorite(favorite.dataset.favoriteId);
    return;
  }
  if (event.target.closest(".poster, .book-link")) {
    const movie = movies.find((item) => item.id === card.dataset.movieId);
    if (movie) openBooking(movie);
  }
}

movieGrid.addEventListener("click", handleMovieCardClick);

document.querySelector("#site-search").addEventListener("input", () => {
  window.clearTimeout(movieSearchTimer);
  movieSearchTimer = window.setTimeout(() => loadMovies(document.querySelector("#site-search").value), 250);
});
document.querySelector("#continue-seats").addEventListener("click", async () => {
  if (!selectedShow) return;
  document.querySelector("#date-step").hidden = true;
  document.querySelector("#date-options").hidden = true;
  document.querySelector("#show-step").hidden = true;
  document.querySelector("#showtime-options").hidden = true;
  document.querySelector("#showtime-footer").hidden = true;
  document.querySelector("#seat-selection").hidden = false;
  selectedSeats.clear();
  await loadSeats();
  startSeatUpdates();
});
document.querySelector(".seat-map").addEventListener("click", (event) => {
  const seat = event.target.closest(".seat");
  if (!seat || seat.disabled) return;
  const label = seat.dataset.seat;
  if (selectedSeats.has(label)) selectedSeats.delete(label);
  else if (selectedSeats.size >= 6) {
    showToast("You can select up to 6 seats.");
    return;
  } else selectedSeats.add(label);
  seat.classList.toggle("selected", selectedSeats.has(label));
  seat.setAttribute("aria-pressed", String(selectedSeats.has(label)));
  updateSeatTotal();
});
document.querySelector("#confirm-booking").addEventListener("click", confirmDemoBooking);

document.querySelector(".slide-dot").closest(".slide-dots").addEventListener("click", (event) => {
  const dot = event.target.closest(".slide-dot");
  if (!dot) return;
  setSlide([...document.querySelectorAll(".slide-dot")].indexOf(dot));
});
function setSlide(index) {
  document.querySelectorAll(".hero-slide").forEach((slide, slideIndex) => slide.classList.toggle("active", index === slideIndex));
  document.querySelectorAll(".slide-dot").forEach((dot, dotIndex) => {
    const isActive = index === dotIndex;
    dot.classList.toggle("active", isActive);
    dot.setAttribute("aria-pressed", String(isActive));
  });
}
document.querySelector(".slide-prev").addEventListener("click", () => {
  setSlide(document.querySelector(".hero-slide.active").dataset.slide === "0" ? 1 : 0);
});
document.querySelector(".slide-next").addEventListener("click", () => {
  setSlide(document.querySelector(".hero-slide.active").dataset.slide === "0" ? 1 : 0);
});
window.setInterval(() => {
  if (!document.hidden) setSlide(document.querySelector(".hero-slide.active").dataset.slide === "0" ? 1 : 0);
}, 6500);

document.querySelector("#location-button").addEventListener("click", () => {
  document.querySelector("#location-message").textContent = "";
  openDialog(cityModal);
});
document.querySelector("#detect-location").addEventListener("click", detectCurrentCity);
document.querySelector("#mobile-menu").addEventListener("click", () => {
  const nav = document.querySelector(".category-nav");
  const isOpen = nav.classList.toggle("is-open");
  document.querySelector("#mobile-menu").setAttribute("aria-expanded", String(isOpen));
  document.querySelector("#mobile-menu").setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
});
document.querySelectorAll(".category-link, .category-extra a").forEach((link) => {
  link.addEventListener("click", () => {
    document.querySelector(".category-nav").classList.remove("is-open");
    document.querySelector("#mobile-menu").setAttribute("aria-expanded", "false");
    document.querySelector("#mobile-menu").setAttribute("aria-label", "Open menu");
  });
});
document.querySelectorAll(".event-card").forEach((card) => {
  card.addEventListener("click", (event) => {
    event.preventDefault();
    showToast("This event is a sample listing. Live event ticketing is not connected yet.");
  });
});
function readDemoNewsletterEmails() {
  let saved;
  try {
    saved = localStorage.getItem(demoNewsletterKey);
  } catch {
    throw new Error("Browser storage is unavailable for newsletter preferences.");
  }
  if (!saved) return [];
  try {
    const emails = JSON.parse(saved);
    if (!Array.isArray(emails) || emails.some((email) => typeof email !== "string")) {
      throw new Error("Saved newsletter preferences are invalid.");
    }
    return emails;
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error("Saved newsletter preferences could not be read.");
    throw error;
  }
}

function writeDemoNewsletterEmails(emails) {
  try {
    localStorage.setItem(demoNewsletterKey, JSON.stringify(emails));
  } catch {
    throw new Error("Could not save your newsletter preference in browser storage.");
  }
}

document.querySelector("#newsletter-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  try {
    const email = String(new FormData(form).get("email")).trim().toLowerCase();
    const emails = readDemoNewsletterEmails();
    if (!emails.includes(email)) emails.push(email);
    writeDemoNewsletterEmails(emails);
    showToast("Demo subscription saved in this browser. No emails will be sent.");
    form.reset();
  } catch (error) {
    showToast(error.message);
  }
});
document.querySelector("#unsubscribe-newsletter").addEventListener("click", () => {
  const form = document.querySelector("#newsletter-form");
  if (!form.reportValidity()) return;
  try {
    const email = String(new FormData(form).get("email")).trim().toLowerCase();
    const emails = readDemoNewsletterEmails().filter((item) => item !== email);
    writeDemoNewsletterEmails(emails);
    showToast("Demo subscription removed from this browser.");
    form.reset();
  } catch (error) {
    showToast(error.message);
  }
});

function updateSampleEventDates() {
  document.querySelectorAll("[data-event-day]").forEach((element) => {
    const now = new Date();
    const targetWeekday = Number(element.dataset.eventDay);
    const daysAhead = (targetWeekday - now.getDay() + 7) % 7 || 7;
    now.setDate(now.getDate() + daysAhead);
    const date = new Intl.DateTimeFormat("en-IN", {
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(now);
    element.textContent = `${date} · ${element.dataset.eventTime}`;
  });
}

async function initialize() {
  updateSampleEventDates();
  await loadCities();
  await loadCurrentUser();
  await Promise.all([loadMovies(), loadRecentShows()]);
}

initialize();
