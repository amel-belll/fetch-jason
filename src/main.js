import { getNode, getNodes, cloneTemplate, forEach, on } from './utils/dom.js';
import { loadJson, loadJsonUrls } from './utils/fetch.js';

// Miroir du prof (swapi.dev est souvent lent ou indisponible)
const FILMS_URL = 'https://chabloz.eu/sw/films';

// Pour chaque film : son identifiant → la liste des URLs de ses planètes
// ex. { 1: ['https://…/planets/1/', …], 2: [ … ] }
const planetUrlsByMovie = {};

// ------------------------------------------------------------
// Loader : on compte les chargements en cours
// ------------------------------------------------------------
const loader = getNode('#fetch-loader');
let loadingCount = 0;

function startLoading() {
  loadingCount++;
  loader.hidden = false;           // on affiche le loader
}

function stopLoading() {
  loadingCount--;
  if (loadingCount === 0) {
    loader.hidden = true;          // on le cache seulement quand TOUT est fini
  }
}

// ------------------------------------------------------------
// 1. SW movies : charger et afficher les films
// ------------------------------------------------------------
async function showMovies() {
  startLoading();
  const data = await loadJson(FILMS_URL);   // on attend la réponse de l'API
  stopLoading();

  // 1.1 On ne garde que la partie "results"
  const movies = data.results;

  // 1.2 Tri par numéro d'épisode (épisode 1 en premier)
  const sortedMovies = movies.toSorted((a, b) => a.episode_id - b.episode_id);

  // 1.3 Un DOM par film, à partir du template
  const moviesDom = sortedMovies.map((movie) => {
    const movieDom = cloneTemplate('#movie-template');   // l'<article class="movie">

    getNode('.movie-episode', movieDom).textContent = movie.episode_id;
    getNode('.movie-name', movieDom).textContent = movie.title;

    // identifiant du film sur l'élément racine → data-movie-id="4"
    movieDom.dataset.movieId = movie.episode_id;

    // on garde les URLs des planètes pour plus tard
    planetUrlsByMovie[movie.episode_id] = movie.planets;

    return movieDom;
  });

  // 1.4 On injecte tous les films dans #movies
  getNode('#movies').replaceChildren(...moviesDom);

  // Les boutons existent maintenant : on peut écouter leurs clics
  on('.btn-planets', 'click', showPlanets);
}

// ------------------------------------------------------------
// 2. SW planets : afficher les planètes d'un film
// ------------------------------------------------------------
async function showPlanets(button) {
  // On retrouve l'<article> du film qui contient ce bouton
  const movieDom = button.closest('.movie');
  const movieId = movieDom.dataset.movieId;          // "4" (un texte)
  const planetsList = getNode('.planets', movieDom);

  // Optimisation : planètes déjà chargées → on les montre / cache seulement
  if (planetsList.children.length > 0) {
    planetsList.hidden = !planetsList.hidden;
    return;
  }

  // 2.1 On désactive le bouton pendant le chargement
  button.disabled = true;
  startLoading();

  // 2.2 On charge toutes les planètes du film en parallèle
  const planets = await loadJsonUrls(planetUrlsByMovie[movieId]);

  stopLoading();

  // 2.3 Tri par ordre alphabétique des noms
  const sortedPlanets = planets.toSorted((a, b) => a.name.localeCompare(b.name));

  // 2.4 Un DOM par planète, à partir du template
  const planetsDom = sortedPlanets.map((planet) => {
    const planetDom = cloneTemplate('#planet-template');   // le <li class="planet">
    getNode('.planet-name', planetDom).textContent = planet.name;
    getNode('.planet-climate', planetDom).textContent = planet.climate;
    getNode('.planet-diameter', planetDom).textContent = planet.diameter;
    return planetDom;
  });

  // 2.5 On les injecte dans la liste .planets de CE film
  planetsList.replaceChildren(...planetsDom);
  planetsList.hidden = false;

  // 2.6 On réactive le bouton
  button.disabled = false;
}

// ------------------------------------------------------------
// 3. Thème clair / sombre, mémorisé dans le localStorage
// ------------------------------------------------------------
const body = getNode('body');

const savedTheme = localStorage.getItem('theme');
if (savedTheme) {
  body.dataset.theme = savedTheme;
}

on('#theme-toggle', 'click', () => {
  body.dataset.theme = body.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', body.dataset.theme);
});

// ------------------------------------------------------------
// Démarrage
// ------------------------------------------------------------
// Le loader est visible dès l'ouverture : on compte ce premier chargement
loadingCount = 1;
await showMovies();
stopLoading();   // fin du chargement initial → le loader disparaît