const TMDB_API_KEY = "f5453606064203e0a6a62b0b08eb9806";
const NOW_PLAYING_URL = "https://api.themoviedb.org/3/movie/now_playing";
const GENRES_URL = "https://api.themoviedb.org/3/genre/movie/list";
const MOVIE_DETAIL_BASE = "https://api.themoviedb.org/3/movie";
const IMG_BASE = "https://image.tmdb.org/t/p/w500";
const BACKDROP_BASE = "https://image.tmdb.org/t/p/original";

const gridEl = document.getElementById("grid");
const statusEl = document.getElementById("status");
const heroBackdropEl = document.getElementById("heroBackdrop");
const heroTitleEl = document.getElementById("heroTitle");
const heroMetaEl = document.getElementById("heroMeta");
const heroOverviewEl = document.getElementById("heroOverview");
const heroOpenBtn = document.getElementById("heroOpen");
const heroScrollBtn = document.getElementById("heroScroll");

const searchInputEl = document.getElementById("searchInput");
const genreSelectEl = document.getElementById("genreSelect");
const sortSelectEl = document.getElementById("sortSelect");

const modalEl = document.getElementById("modal");
const modalCloseEl = document.getElementById("modalClose");
const modalPosterEl = document.getElementById("modalPoster");
const modalTitleEl = document.getElementById("modalTitle");
const modalSubEl = document.getElementById("modalSub");
const modalBadgesEl = document.getElementById("modalBadges");
const modalOverviewEl = document.getElementById("modalOverview");
const modalFactsEl = document.getElementById("modalFacts");

function setStatus(message) {
  statusEl.textContent = message ?? "";
}

function formatReleaseDate(releaseDate) {
  if (!releaseDate) return "";
  // TMDB returns YYYY-MM-DD
  const d = new Date(releaseDate);
  if (Number.isNaN(d.getTime())) return releaseDate;
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" });
}

function clampText(text, maxLen) {
  const t = (text ?? "").trim();
  if (!t) return "";
  if (t.length <= maxLen) return t;
  return `${t.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

function formatRating(voteAverage) {
  const n = Number(voteAverage);
  if (!Number.isFinite(n)) return "—";
  return n.toFixed(1);
}

function safeYear(releaseDate) {
  if (!releaseDate) return "";
  const m = String(releaseDate).match(/^(\d{4})/);
  return m ? m[1] : "";
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function buildBadge(label, kind = "genre") {
  const b = el("span", `badge badge--${kind}`);
  const dot = el("span", "badge__dot");
  b.appendChild(dot);
  b.appendChild(document.createTextNode(label));
  return b;
}

function buildFact(k, v) {
  const wrap = el("div", "fact");
  wrap.appendChild(el("div", "fact__k", k));
  wrap.appendChild(el("div", "fact__v", v));
  return wrap;
}

function createMovieCard(movie) {
  const card = document.createElement("article");
  card.className = "card";
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  card.setAttribute("aria-label", `${movie.title ?? "영화"} 상세 보기`);
  card.dataset.movieId = String(movie.id);

  const posterWrap = document.createElement("div");
  posterWrap.className = "poster";

  if (movie.poster_path) {
    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = movie.title ?? "Poster";
    img.src = `${IMG_BASE}${movie.poster_path}`;
    posterWrap.appendChild(img);
  } else {
    const fallback = document.createElement("div");
    fallback.className = "poster__fallback";
    fallback.textContent = "NO POSTER";
    posterWrap.appendChild(fallback);
  }

  const meta = document.createElement("div");
  meta.className = "meta";

  const badgeRow = el("div", "badgeRow");
  badgeRow.appendChild(buildBadge(`★ ${formatRating(movie.vote_average)}`, "rating"));
  if (movie.__genreNames?.length) {
    for (const g of movie.__genreNames.slice(0, 2)) badgeRow.appendChild(buildBadge(g, "genre"));
  }

  const release = document.createElement("p");
  release.className = "release";
  const releaseDate = formatReleaseDate(movie.release_date);
  release.textContent = releaseDate ? `개봉: ${releaseDate}` : "개봉일 정보 없음";

  const title = document.createElement("h3");
  title.className = "title";
  title.textContent = movie.title ?? "Untitled";

  const overview = document.createElement("p");
  overview.className = "overview";
  overview.textContent = clampText(movie.overview, 120) || "소개글이 없습니다.";

  meta.appendChild(badgeRow);
  meta.appendChild(release);
  meta.appendChild(title);
  meta.appendChild(overview);
  card.appendChild(posterWrap);
  card.appendChild(meta);
  return card;
}

function buildApiUrl(base, params) {
  const url = new URL(base);
  url.searchParams.set("api_key", TMDB_API_KEY);
  url.searchParams.set("language", "ko-KR");
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, String(v));
  return url.toString();
}

async function fetchNowPlaying() {
  const res = await fetch(buildApiUrl(NOW_PLAYING_URL, { page: 1 }));
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`TMDB 요청 실패: ${res.status} ${res.statusText}${text ? ` - ${text}` : ""}`);
  }
  return res.json();
}

async function fetchGenres() {
  const res = await fetch(buildApiUrl(GENRES_URL, {}));
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data?.genres) ? data.genres : [];
}

async function fetchMovieDetail(movieId) {
  const url = buildApiUrl(`${MOVIE_DETAIL_BASE}/${movieId}`, {});
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`상세 요청 실패: ${res.status} ${res.statusText}${text ? ` - ${text}` : ""}`);
  }
  return res.json();
}

function setHero(movie) {
  const title = movie?.title ?? "현재 상영작";
  heroTitleEl.textContent = title;

  const year = safeYear(movie?.release_date);
  const rating = formatRating(movie?.vote_average);
  const g = movie?.__genreNames?.slice(0, 3).join(" · ") ?? "";
  heroMetaEl.textContent = [year, `★ ${rating}`, g].filter(Boolean).join("  •  ");

  heroOverviewEl.textContent = clampText(movie?.overview, 180) || "소개글이 없습니다.";

  const backdrop = movie?.backdrop_path ? `${BACKDROP_BASE}${movie.backdrop_path}` : "";
  heroBackdropEl.style.backgroundImage = backdrop ? `url("${backdrop}")` : "none";
  heroOpenBtn.disabled = !movie?.id;
  heroOpenBtn.dataset.movieId = movie?.id ? String(movie.id) : "";
}

function openModal() {
  modalEl.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  modalEl.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function renderModalLoading() {
  modalPosterEl.innerHTML = "";
  modalTitleEl.textContent = "불러오는 중...";
  modalSubEl.textContent = "";
  modalBadgesEl.innerHTML = "";
  modalOverviewEl.textContent = "";
  modalFactsEl.innerHTML = "";
}

function renderModal(detail) {
  modalPosterEl.innerHTML = "";
  if (detail?.poster_path) {
    const img = document.createElement("img");
    img.alt = detail?.title ?? "Poster";
    img.src = `${IMG_BASE}${detail.poster_path}`;
    modalPosterEl.appendChild(img);
  }

  modalTitleEl.textContent = detail?.title ?? "Untitled";
  modalSubEl.textContent = [
    detail?.release_date ? `개봉: ${formatReleaseDate(detail.release_date)}` : "",
    Number.isFinite(Number(detail?.runtime)) ? `러닝타임: ${detail.runtime}분` : "",
  ]
    .filter(Boolean)
    .join("  •  ");

  modalBadgesEl.innerHTML = "";
  modalBadgesEl.appendChild(buildBadge(`★ ${formatRating(detail?.vote_average)}`, "rating"));
  const genres = Array.isArray(detail?.genres) ? detail.genres : [];
  for (const g of genres.slice(0, 6)) modalBadgesEl.appendChild(buildBadge(g.name, "genre"));

  modalOverviewEl.textContent = (detail?.overview ?? "").trim() || "소개글이 없습니다.";

  modalFactsEl.innerHTML = "";
  if (detail?.original_title && detail.original_title !== detail.title) {
    modalFactsEl.appendChild(buildFact("Original title", detail.original_title));
  }
  if (detail?.status) modalFactsEl.appendChild(buildFact("Status", detail.status));
  if (detail?.homepage) modalFactsEl.appendChild(buildFact("Homepage", detail.homepage));
  if (detail?.production_countries?.length) {
    modalFactsEl.appendChild(
      buildFact(
        "Countries",
        detail.production_countries.map((c) => c.name).filter(Boolean).join(", ")
      )
    );
  }
}

function populateGenreSelect(genres) {
  const opts = (genres ?? []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name), "ko"));
  for (const g of opts) {
    const o = document.createElement("option");
    o.value = String(g.id);
    o.textContent = g.name;
    genreSelectEl.appendChild(o);
  }
}

function applyGenresToMovies(movies, genreMap) {
  for (const m of movies) {
    const ids = Array.isArray(m?.genre_ids) ? m.genre_ids : [];
    m.__genreNames = ids.map((id) => genreMap.get(id)).filter(Boolean);
  }
}

function parseDateValue(releaseDate) {
  const t = new Date(releaseDate || "").getTime();
  return Number.isNaN(t) ? 0 : t;
}

function sortMovies(movies, sortKey) {
  const arr = movies.slice();
  if (sortKey === "rating") {
    arr.sort((a, b) => (Number(b.vote_average) || 0) - (Number(a.vote_average) || 0));
  } else if (sortKey === "release") {
    arr.sort((a, b) => parseDateValue(b.release_date) - parseDateValue(a.release_date));
  } else {
    // popularity (default)
    arr.sort((a, b) => (Number(b.popularity) || 0) - (Number(a.popularity) || 0));
  }
  return arr;
}

function filterMovies(movies, query, genreId) {
  const q = (query ?? "").trim().toLowerCase();
  const g = genreId ?? "all";
  return movies.filter((m) => {
    const okQuery = !q || String(m.title ?? "").toLowerCase().includes(q);
    const okGenre = g === "all" || (Array.isArray(m.genre_ids) && m.genre_ids.includes(Number(g)));
    return okQuery && okGenre;
  });
}

function renderGrid(movies) {
  gridEl.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (const movie of movies) frag.appendChild(createMovieCard(movie));
  gridEl.appendChild(frag);
}

function debounce(fn, waitMs) {
  let t = null;
  return (...args) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn(...args), waitMs);
  };
}

async function main() {
  try {
    setStatus("불러오는 중...");
    gridEl.innerHTML = "";

    const [genreList, data] = await Promise.all([fetchGenres(), fetchNowPlaying()]);
    const results = Array.isArray(data?.results) ? data.results : [];

    if (results.length === 0) {
      setStatus("표시할 영화가 없습니다.");
      return;
    }

    const genreMap = new Map((genreList ?? []).map((g) => [g.id, g.name]));
    populateGenreSelect(genreList);
    applyGenresToMovies(results, genreMap);

    let allMovies = results.slice();
    // Featured: best rated among top popularity slice
    const featured = sortMovies(allMovies.slice(0, 12), "rating")[0] ?? allMovies[0];
    setHero(featured);

    const recompute = () => {
      const q = searchInputEl.value;
      const g = genreSelectEl.value;
      const s = sortSelectEl.value;
      const filtered = filterMovies(allMovies, q, g);
      const sorted = sortMovies(filtered, s);
      renderGrid(sorted);
      setStatus(`${sorted.length}개 영화 표시 중`);
    };

    const recomputeDebounced = debounce(recompute, 120);
    searchInputEl.addEventListener("input", recomputeDebounced);
    genreSelectEl.addEventListener("change", recompute);
    sortSelectEl.addEventListener("change", recompute);

    // Card click -> modal
    gridEl.addEventListener("click", async (e) => {
      const card = e.target?.closest?.(".card");
      if (!card) return;
      const id = card.dataset.movieId;
      if (!id) return;
      try {
        renderModalLoading();
        openModal();
        const detail = await fetchMovieDetail(id);
        renderModal(detail);
      } catch (err) {
        console.error(err);
        modalTitleEl.textContent = "불러오기에 실패했습니다.";
        modalOverviewEl.textContent = "잠시 후 다시 시도해주세요.";
      }
    });

    gridEl.addEventListener("keydown", async (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const card = e.target?.closest?.(".card");
      if (!card) return;
      e.preventDefault();
      card.click();
    });

    heroOpenBtn.addEventListener("click", async () => {
      const id = heroOpenBtn.dataset.movieId;
      if (!id) return;
      try {
        renderModalLoading();
        openModal();
        const detail = await fetchMovieDetail(id);
        renderModal(detail);
      } catch (err) {
        console.error(err);
        modalTitleEl.textContent = "불러오기에 실패했습니다.";
        modalOverviewEl.textContent = "잠시 후 다시 시도해주세요.";
      }
    });

    heroScrollBtn.addEventListener("click", () => {
      document.getElementById("grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    modalCloseEl.addEventListener("click", closeModal);
    modalEl.addEventListener("click", (e) => {
      if (e.target?.dataset?.close === "true") closeModal();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalEl.getAttribute("aria-hidden") === "false") closeModal();
    });

    recompute();
  } catch (err) {
    console.error(err);
    setStatus("불러오기에 실패했습니다. 콘솔을 확인해주세요.");
  }
}

main();
