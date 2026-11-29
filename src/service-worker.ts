/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

// The app shell offline: the data is already in IndexedDB, the code comes from this cache
import { build, files, version } from '$service-worker';

const sw = self as unknown as ServiceWorkerGlobalScope;

const CACHE_PREFIX = 'lyubo-';
const CACHE = `${CACHE_PREFIX}${version}`;
// The only page. Saved at install only: a copy from a visit could be a newer deployment's page,
// whose files this version's cache does not have
const SHELL = '/';
// Vite's output (with PGlite's wasm and data, about 15 MB) and `static`, cache first
const ASSETS = new Set([...build, ...files]);

sw.addEventListener('install', (event) => {
	event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([...ASSETS, SHELL])));
});

// The new version takes over once every tab of the old one is closed: an open tab keeps the
// files it was built with
sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys
						.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE)
						.map((key) => caches.delete(key))
				)
			)
	);
});

const respondFromCache = async (request: Request): Promise<Response> => {
	const cache = await caches.open(CACHE);

	return (await cache.match(request)) ?? fetch(request);
};

// The page from the network while there is one, so a new deployment shows; the saved copy offline
const respondToNavigation = async (request: Request): Promise<Response> => {
	try {
		return await fetch(request);
	} catch (err) {
		const cache = await caches.open(CACHE);
		const cached = await cache.match(request, { ignoreSearch: true });

		if (cached) {
			return cached;
		}

		throw err;
	}
};

// Everything else (the sync endpoints, Neon, Vite in dev) goes to the network untouched
sw.addEventListener('fetch', (event) => {
	const { request } = event;
	const url = new URL(request.url);

	if (request.method !== 'GET' || url.origin !== sw.location.origin) {
		return;
	}

	if (ASSETS.has(url.pathname)) {
		event.respondWith(respondFromCache(request));
	} else if (request.mode === 'navigate') {
		event.respondWith(respondToNavigation(request));
	}
});
